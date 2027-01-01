// Keep this change (next-try promote), Restore (rollback) and the History
// snapshot route change the recipe itself, and only for people who may edit it.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@libsql/client";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type * as schemaTypes from "@/db/schema";
import { NextRequest } from "next/server";

vi.mock("@/db", async () => {
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("@/db/schema");
  const { tempDbUrl } = await import("@/test/full-schema-db");
  const client = createClient({ url: tempDbUrl("history-routes") });
  return { db: drizzle(client, { schema }), __client: client };
});
const session = vi.hoisted(() => ({ user: null as { id: number; name: string; email: string } | null }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn(async () => session.user) }));
vi.mock("@/lib/usage-events", () => ({ trackUsageEvent: vi.fn(async () => undefined), requestPath: () => "/test" }));

import { applyFullSchema, wipeAllTables } from "@/test/full-schema-db";
import { ingredients, instructions, recipeNextTries, recipeVersions, recipes, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { readRecipeSnapshot } from "@/lib/recipe-history";
import { POST as snapshotPOST } from "./snapshot/route";
import { POST as promoteNextTry } from "../next-try/promote/route";
import { POST as restore } from "../versions/[versionId]/rollback/route";

let client: Client;
let db: LibSQLDatabase<typeof schemaTypes>;
let owner: { id: number; name: string; email: string };
let stranger: { id: number; name: string; email: string };
let recipeId: number;

const ctx = (extra: Record<string, string> = {}) =>
  ({ params: Promise.resolve({ id: String(recipeId), versionId: "", attemptId: "", ...extra }) }) as { params: Promise<{ id: string; versionId: string; attemptId: string }> };
const post = (body: unknown = {}) =>
  new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });

beforeAll(async () => {
  const mod = (await import("@/db")) as unknown as { __client: Client; db: LibSQLDatabase<typeof schemaTypes> };
  client = mod.__client;
  db = mod.db;
  await applyFullSchema(client);
}, 60_000);

beforeEach(async () => {
  await wipeAllTables(client);
  const [a] = await db.insert(users).values({ name: "Owner", email: "owner@example.com", passwordHash: "x" }).returning();
  const [b] = await db.insert(users).values({ name: "Stranger", email: "stranger@example.com", passwordHash: "x" }).returning();
  owner = { id: a.id, name: a.name, email: a.email };
  stranger = { id: b.id, name: b.name, email: b.email };
  const [recipe] = await db.insert(recipes).values({ userId: owner.id, title: "Kaya" }).returning();
  recipeId = recipe.id;
  await db.insert(ingredients).values([{ recipeId, name: "Coconut milk", quantity: 400, unit: "ml", sortOrder: 0 }]);
  await db.insert(instructions).values([{ recipeId, stepNumber: 1, content: "Stir over low heat." }]);
  session.user = owner;
});

describe("history routes", () => {
  it("Keep this change rewrites the recipe from the next try", async () => {
    await db.insert(recipeNextTries).values({
      recipeId,
      userId: owner.id,
      status: "active",
      ingredients: JSON.stringify([{ name: "Coconut milk", quantity: 300, unit: "ml" }, { name: "Pandan", quantity: 3 }]),
      instructions: JSON.stringify([]),
      notes: "Less coconut, add pandan",
    });
    const res = await promoteNextTry(post(), ctx());
    expect(res.status).toBe(201);
    const live = await readRecipeSnapshot(recipeId);
    expect(live.ingredients.map((i) => `${i.quantity} ${i.name}`)).toEqual(["300 Coconut milk", "3 Pandan"]);
    expect(live.instructions.map((i) => i.content)).toEqual(["Stir over low heat."]);
    const [nt] = await db.select().from(recipeNextTries).where(eq(recipeNextTries.recipeId, recipeId));
    expect(nt.status).toBe("promoted");
  });

  it("Restore brings an older recipe back", async () => {
    const snap = await snapshotPOST(post(), ctx());
    const { activeVersionId: originalId } = await snap.json();
    await db.update(ingredients).set({ quantity: 250 }).where(eq(ingredients.recipeId, recipeId));
    const edited = await (await snapshotPOST(post(), ctx())).json();
    expect(edited.created).toBe(true);

    const res = await restore(post(), ctx({ versionId: String(originalId) }));
    expect(res.status).toBe(200);
    expect((await readRecipeSnapshot(recipeId)).ingredients[0].quantity).toBe(400);
    const entries = await db.select().from(recipeVersions).where(eq(recipeVersions.recipeId, recipeId));
    expect(entries).toHaveLength(3);
  });

  it("refuses people who cannot edit the recipe", async () => {
    session.user = stranger;
    expect((await snapshotPOST(post(), ctx())).status).toBe(404);
    expect((await promoteNextTry(post(), ctx())).status).toBe(404);
    expect((await readRecipeSnapshot(recipeId)).ingredients[0].quantity).toBe(400);
  });
});
