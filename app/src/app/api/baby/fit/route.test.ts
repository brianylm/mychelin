import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@libsql/client";

const session = vi.hoisted(() => ({ userId: 1 as number | null, babyEnabled: true }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => session.userId === null ? null : { id: session.userId } }));
vi.mock("@/lib/feature-flags", () => ({
  get BABY_FOODS_ENABLED() { return session.babyEnabled; },
  HOUSEHOLDS_ENABLED: true,
}));
vi.mock("@/db/ensure-schema", () => ({ ensureBabyFoodsTables: vi.fn(), ensureHouseholdTables: vi.fn() }));
vi.mock("@/db", async () => {
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("@/db/schema");
  const client = createClient({ url: "file::memory:" });
  return { db: drizzle(client, { schema }), __client: client };
});

import { GET } from "./route";

let client: Client;

beforeAll(async () => {
  client = ((await import("@/db")) as unknown as { __client: Client }).__client;
  await client.executeMultiple(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    CREATE TABLE households (id INTEGER PRIMARY KEY, name TEXT NOT NULL, join_code TEXT NOT NULL,
      created_by INTEGER NOT NULL, deleted_at TEXT, created_at TEXT NOT NULL);
    CREATE TABLE household_members (id INTEGER PRIMARY KEY, household_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL, role TEXT NOT NULL, joined_at TEXT NOT NULL);
    CREATE TABLE recipes (id INTEGER PRIMARY KEY, user_id INTEGER, book_id INTEGER, title TEXT NOT NULL);
    CREATE TABLE book_members (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role TEXT NOT NULL);
    CREATE TABLE ingredients (id INTEGER PRIMARY KEY, recipe_id INTEGER NOT NULL, name TEXT NOT NULL, notes TEXT, sort_order INTEGER DEFAULT 0);
    CREATE TABLE instructions (id INTEGER PRIMARY KEY, recipe_id INTEGER NOT NULL, step_number INTEGER NOT NULL, content TEXT NOT NULL);
  `);
  await client.executeMultiple(readFileSync("drizzle/0036_baby_foods.sql", "utf8"));
});

beforeEach(async () => {
  session.userId = 1;
  session.babyEnabled = true;
  await client.executeMultiple(`
    DELETE FROM baby_foods; DELETE FROM baby_profiles; DELETE FROM household_members; DELETE FROM households;
    DELETE FROM recipes; DELETE FROM book_members; DELETE FROM ingredients; DELETE FROM instructions; DELETE FROM users;
    INSERT INTO users(id) VALUES (1), (2), (3);
    INSERT INTO baby_profiles(id, user_id, household_id, birth_month, enabled, created_at, updated_at)
      VALUES (5, 1, NULL, '2030-01', 1, '2030-01-01', '2030-01-01');
    INSERT INTO baby_foods(baby_profile_id, name, food_group, serve_note, status, note, allergen, source, sort_order, created_at, updated_at) VALUES
      (5, 'Salt', 'other', '', 'hold_back', '', 0, 'custom', 0, '2030-01-01', '2030-01-01'),
      (5, 'Test bean X', 'other', '', 'never', '', 0, 'custom', 1, '2030-01-01', '2030-01-01');
    INSERT INTO recipes(id, user_id, book_id, title) VALUES
      (100, 1, NULL, 'Own fork'), (101, 1, NULL, 'Own never'), (102, 2, 7, 'Shared book'), (103, 3, NULL, 'Stranger');
    INSERT INTO book_members(book_id, user_id, role) VALUES (7, 1, 'viewer');
    INSERT INTO ingredients(recipe_id, name, sort_order) VALUES
      (100, 'Test meat A', 0), (100, 'Salt', 1), (101, 'Test bean X', 0), (102, 'Pumpkin', 0), (103, 'Test bean X', 0);
    INSERT INTO instructions(recipe_id, step_number, content) VALUES
      (100, 2, 'Add salt'), (100, 1, 'Boil test meat A'), (101, 1, 'Fry'), (102, 1, 'Steam pumpkin'), (103, 1, 'Fry');
  `);
});
afterAll(() => client.close());

describe("GET /api/baby/fit", () => {
  it("classifies only the recipes the user can see", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.enabled).toBe(true);
    expect(Object.keys(body.fits).sort()).toEqual(["100", "101", "102"]);
    expect(body.fits[100]).toMatchObject({ verdict: "fork", mode: "same_pot", forkBeforeStep: null });
    expect(body.fits[101].verdict).toBe("not_suitable");
    expect(body.fits[102].verdict).toBe("fits");
  });

  it("returns no fits while the profile is turned off", async () => {
    await client.execute("UPDATE baby_profiles SET enabled = 0");
    expect(await (await GET()).json()).toEqual({ enabled: false, fits: {} });
  });

  it("returns 404 without a profile, 401 without a session, and 404 when the feature is off", async () => {
    session.userId = 3;
    expect((await GET()).status).toBe(404);
    session.userId = null;
    expect((await GET()).status).toBe(401);
    session.babyEnabled = false;
    expect((await GET()).status).toBe(404);
  });
});
