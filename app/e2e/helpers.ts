import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import type { Page } from "@playwright/test";
import { libsqlFetchOption } from "../src/db/resilient-fetch";

// Shared helpers for E2E specs: synthetic users, API-level fixtures,
// and cleanup against the e2e Turso database (set by playwright.config.ts).

export function loadDevEnv(): void {
  // Explicit test credentials need no dotenv fallback (verify never reads prod env).
  if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) return;
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (!match) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = raw.trim().replace(/^["']|["']$/g, "");
    }
  }
}

function turso() {
  loadDevEnv();
  if (/\/\/mychelin-brianylm\./.test(process.env.TURSO_DATABASE_URL ?? "")) {
    throw new Error("Refusing to seed or clean up test data in the production database.");
  }
  return createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
    ...libsqlFetchOption(),
  });
}

export interface TestUser {
  email: string;
  password: string;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@example.com`;
}

// Creates a synthetic user directly in the dev DB and injects a minted
// auth cookie into the browser context. Bypasses the signup/login API
// entirely — both are IP rate-limited, and tests must not depend on the
// rate-limit bucket's state. The cookie matches createToken() in
// src/lib/auth.ts (HS256, { id, name, email }, mychelin_token).
export async function signup(
  page: Page,
  email: string,
  password: string,
  name = "E2E Test",
  options: { onboarded?: boolean } = {}
): Promise<void> {
  const bcrypt = await import("bcryptjs");
  const db = turso();
  // Fake users sign in by cookie, so production-strength hashing only burns CPU here.
  const passwordHash = await bcrypt.hash(password, 4);
  await db.execute({
    sql: "INSERT OR IGNORE INTO users (name, email, password_hash, auth_provider, email_verified, created_at) VALUES (?, ?, ?, 'password', 1, ?)",
    args: [name, email, passwordHash, new Date().toISOString()],
  });
  // Synthetic users skip onboarding — the app would otherwise show the
  // OnboardingFlow instead of the library.
  if (options.onboarded !== false) {
    await db.execute({
      sql: "UPDATE users SET onboarding_completed = 1 WHERE email = ?",
      args: [email],
    });
  }
  const user = (
    await db.execute({ sql: "SELECT id FROM users WHERE email = ?", args: [email] })
  ).rows[0];
  if (!user) throw new Error("failed to seed synthetic user");

  const { SignJWT } = await import("jose");
  const token = await new SignJWT({ id: Number(user.id), name, email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("3600s")
    .sign(new TextEncoder().encode("playwright-test-secret"));

  await page.context().addCookies([
    { name: "mychelin_token", value: token, url: "http://localhost:3100" },
  ]);
}

export interface RecipeFixture {
  id: number;
  title: string;
}

export async function createRecipe(
  page: Page,
  overrides: Partial<{
    title: string;
    yield: string;
    ingredients: Array<{ name: string; quantity?: number; unit?: string }>;
    instructions: Array<{ content: string; tip?: string }>;
  }> = {}
): Promise<RecipeFixture> {
  const title = overrides.title ?? `E2E recipe ${Date.now()}`;
  const res = await page.request.post("/api/recipes", {
    data: {
      title,
      status: "active",
      yield: overrides.yield ?? "4 servings",
      ingredients: overrides.ingredients ?? [
        { name: "garlic", quantity: 3, unit: "clove" },
        { name: "rice", quantity: 200, unit: "g" },
      ],
      instructions: overrides.instructions ?? [
        { content: "Fry garlic until fragrant" },
        { content: "Add rice and toss for 2 min" },
      ],
    },
  });
  if (!res.ok()) {
    throw new Error(`createRecipe failed: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return { id: body.id, title };
}

async function ignoreMissingTable(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("no such table")) throw error;
  }
}

// The household join limit (10 per user and 30 per IP per hour) is real
// product behaviour, but CI shares one staging database across runs, so
// counters from earlier runs in the same hour would throttle these specs.
// Clear only those counters before each test. turso() refuses to touch the
// production database.
export async function resetHouseholdJoinLimits(): Promise<void> {
  await ignoreMissingTable(() =>
    turso().execute({
      sql: "DELETE FROM auth_rate_limits WHERE key LIKE 'household_join_%'",
      args: [],
    })
  );
}

// Best-effort cleanup: deletes the synthetic user (cascades recipes,
// plans, attempts, photos rows — blob storage is not touched).
export async function cleanupUsers(prefix: string): Promise<void> {
  const db = turso();
  const emailPattern = `${prefix}-%@example.com`;
  await ignoreMissingTable(() =>
    db.execute({
      sql: `
        DELETE FROM prepared_reservations
        WHERE meal_group_id IN (
          SELECT id FROM meal_groups
          WHERE user_id IN (SELECT id FROM users WHERE email LIKE ?)
        )
        OR lot_id IN (
          SELECT l.id FROM prepared_lots l
          JOIN prepared_batches b ON b.id = l.batch_id
          WHERE b.user_id IN (SELECT id FROM users WHERE email LIKE ?)
        )
      `,
      args: [emailPattern, emailPattern],
    })
  );
  await db.execute({
    sql: "DELETE FROM users WHERE email LIKE ?",
    args: [emailPattern],
  });
}

// Direct DB handle for fixture time-travel (e.g. aging a household's
// deleted_at past the 30-day window) and assertions. DEV database only.
export function devDb() {
  return turso();
}

// Best-effort cleanup for synthetic households. Child rows are deleted
// explicitly — SQLite FK cascade enforcement is connection-dependent,
// so cleanup does not rely on it. Meal-pilot rows go first in FK-safe
// order (reservations → groups → lots → batches), then the remaining
// household child tables. Run BEFORE cleanupUsers (member rows reference
// users).
export async function cleanupHouseholds(namePrefix: string): Promise<void> {
  const db = turso();
  const { rows } = await db.execute({
    sql: "SELECT id FROM households WHERE name LIKE ?",
    args: [`${namePrefix}%`],
  });
  for (const row of rows) {
    const id = Number(row.id);
    await ignoreMissingTable(() =>
      db.execute({
        sql: `
          DELETE FROM prepared_reservations
          WHERE meal_group_id IN (SELECT id FROM meal_groups WHERE household_id = ?)
          OR lot_id IN (
            SELECT l.id FROM prepared_lots l
            JOIN prepared_batches b ON b.id = l.batch_id
            WHERE b.household_id = ?
          )
        `,
        args: [id, id],
      })
    );
    await ignoreMissingTable(() =>
      db.execute({
        sql: "DELETE FROM meal_groups WHERE household_id = ?",
        args: [id],
      })
    );
    await ignoreMissingTable(() =>
      db.execute({
        sql: "DELETE FROM prepared_lots WHERE batch_id IN (SELECT id FROM prepared_batches WHERE household_id = ?)",
        args: [id],
      })
    );
    await ignoreMissingTable(() =>
      db.execute({
        sql: "DELETE FROM prepared_batches WHERE household_id = ?",
        args: [id],
      })
    );
    for (const table of [
      "shopping_list_items",
      "inventory",
      "meal_plans",
      "household_member_blocks",
      "household_activity_log",
      "household_members",
    ]) {
      await db.execute({
        sql: `DELETE FROM ${table} WHERE household_id = ?`,
        args: [id],
      });
    }
    await db.execute({ sql: "DELETE FROM households WHERE id = ?", args: [id] });
  }
}

// Household settings live under Profile (header avatar → Household row)
// since the 4-tab nav (Library, Plan, Shopping, Inventory).
export async function openHousehold(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Open profile for / }).first().click();
  await page.getByRole("button", { name: /^Household/ }).first().click();
}
