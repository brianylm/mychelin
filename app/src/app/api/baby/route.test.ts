import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { Client } from "@libsql/client";
import { and, eq } from "drizzle-orm";

const session = vi.hoisted(() => ({ userId: 1 as number | null, babyEnabled: true, householdsEnabled: true }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => session.userId === null ? null : { id: session.userId } }));
vi.mock("@/lib/feature-flags", () => ({
  get BABY_FOODS_ENABLED() { return session.babyEnabled; },
  get HOUSEHOLDS_ENABLED() { return session.householdsEnabled; },
}));
vi.mock("@/db/ensure-schema", () => ({ ensureBabyFoodsTables: vi.fn(), ensureHouseholdTables: vi.fn() }));
vi.mock("@/db", async () => {
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("@/db/schema");
  const client = createClient({ url: "file::memory:" });
  return { db: drizzle(client, { schema }), __client: client };
});

import { db } from "@/db";
import { babyFoods, babyProfiles, householdMembers } from "@/db/schema";
import * as profileRoute from "./route";
import * as foodsRoute from "./foods/route";
import * as itemRoute from "./foods/[id]/route";
import { POST as restore } from "./foods/restore-starter/route";
import { BABY_STARTER_FOODS } from "@/lib/baby-starter-foods";
import { resolveBabyProfile } from "@/lib/baby-access";

let client: Client;
const birthMonth = () => new Date().toISOString().slice(0, 7);
function request(body: unknown, method = "POST") {
  return new NextRequest("http://localhost/api/baby", {
    method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
}
const context = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });
const optIn = () => profileRoute.POST(request({ birthMonth: birthMonth() }));

beforeAll(async () => {
  client = ((await import("@/db")) as unknown as { __client: Client }).__client;
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    CREATE TABLE households (id INTEGER PRIMARY KEY, name TEXT NOT NULL, join_code TEXT NOT NULL,
      created_by INTEGER NOT NULL, deleted_at TEXT, created_at TEXT NOT NULL);
    CREATE TABLE household_members (id INTEGER PRIMARY KEY, household_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL, role TEXT NOT NULL, joined_at TEXT NOT NULL);
  `);
  const migration = readFileSync("drizzle/0036_baby_foods.sql", "utf8");
  await client.executeMultiple(migration);
  await client.executeMultiple(migration);
});

beforeEach(async () => {
  session.userId = 1;
  session.babyEnabled = true;
  session.householdsEnabled = true;
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    DROP TRIGGER IF EXISTS reject_test_food;
    DELETE FROM baby_foods; DELETE FROM baby_profiles;
    DELETE FROM household_members; DELETE FROM households; DELETE FROM users;
    INSERT INTO users(id) VALUES (1), (2), (3);
    INSERT INTO households VALUES (10, 'Test household', 'TESTAA', 1, NULL, '2030-01-01');
    INSERT INTO household_members VALUES
      (1, 10, 1, 'admin', '2030-01-01'), (2, 10, 2, 'member', '2030-01-02');
  `);
});
afterAll(() => client.close());

describe("baby profile and food API", () => {
  it("starts empty, atomically opts in to 46 starters and re-enables without rewriting data", async () => {
    expect(await (await profileRoute.GET()).json()).toEqual({ profile: null, foods: [] });
    const created = await optIn();
    expect(created.status).toBe(201);
    const { profile, foods } = await created.json();
    expect(profile).toMatchObject({ userId: 1, enabled: true, birthMonth: birthMonth(), householdId: 10 });
    expect(foods).toHaveLength(46);
    expect(foods.map((food: { starterKey: string }) => food.starterKey)).toEqual(BABY_STARTER_FOODS.map((food) => food.starterKey));
    expect(await (await profileRoute.PATCH(request({ enabled: false }, "PATCH"))).json())
      .toMatchObject({ profile: { enabled: false } });
    await itemRoute.PATCH(request({ name: "test food A", status: "never" }, "PATCH"), context(foods[0].id));
    const enabled = await optIn();
    expect(enabled.status).toBe(200);
    expect((await enabled.json()).profile.enabled).toBe(true);
    const reloaded = await (await profileRoute.GET()).json();
    expect(reloaded.foods).toHaveLength(46);
    expect(reloaded.foods[0]).toMatchObject({ name: "test food A", status: "never" });
    expect(await (await foodsRoute.GET()).json()).toEqual({ foods: reloaded.foods });
  });

  it("rolls back the new profile if copying foods fails", async () => {
    await client.execute(`CREATE TRIGGER reject_test_food BEFORE INSERT ON baby_foods BEGIN SELECT RAISE(ABORT, 'test failure'); END`);
    expect((await optIn()).status).toBe(500);
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
    expect(await db.select().from(babyFoods)).toHaveLength(0);
  });

  it("keeps concurrent opt-in idempotent", async () => {
    const results = await Promise.all([optIn(), optIn()]);
    expect(results.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(await db.select().from(babyProfiles)).toHaveLength(1);
    expect(await db.select().from(babyFoods)).toHaveLength(46);
  });

  it("adds, edits and deletes custom items and does not accept ownership or source changes", async () => {
    const { profile } = await (await optIn()).json();
    const added = await foodsRoute.POST(request({ name: " test food A ", foodGroup: "iron", note: " note ",
      babyProfileId: 999, source: "starter", starterKey: "test-key" }));
    expect(added.status).toBe(201);
    const food = await added.json();
    expect(food).toMatchObject({ name: "test food A", note: "note", source: "custom", starterKey: null,
      babyProfileId: profile.id, status: "offer", allergen: false, firstTriedAt: null });
    const patch = { name: "test food B", foodGroup: "fat", serveNote: "test note", status: "never",
      note: "test note B", allergen: true, firstTriedAt: "2030-01-01" };
    expect(await (await itemRoute.PATCH(request(patch, "PATCH"), context(food.id))).json()).toMatchObject(patch);
    expect((await db.select().from(babyFoods).where(eq(babyFoods.id, food.id)))[0]).toMatchObject(patch);
    expect((await itemRoute.DELETE(request({}, "DELETE"), context(food.id))).status).toBe(200);
    expect((await itemRoute.PATCH(request({ status: "offer" }, "PATCH"), context(food.id))).status).toBe(404);
  });

  it("restores only missing identities, preserving every edited column and custom item", async () => {
    const { foods } = await (await optIn()).json();
    const changed = await (await itemRoute.PATCH(request({ name: "test food A", foodGroup: "fat",
      serveNote: "test note A", note: "test note B", status: "never", allergen: false,
      firstTriedAt: "2030-01-01" }, "PATCH"), context(foods[0].id))).json();
    await itemRoute.DELETE(request({}, "DELETE"), context(foods[1].id));
    const custom = await (await foodsRoute.POST(request({ name: "test food B", foodGroup: "other" }))).json();
    expect(custom.foodGroup).toBe("other");
    const restored = await (await restore()).json();
    expect(restored.added).toBe(1);
    expect(restored.foods).toHaveLength(47);
    expect(restored.foods.find((food: { id: number }) => food.id === changed.id)).toEqual(changed);
    expect(restored.foods.find((food: { id: number }) => food.id === custom.id)).toEqual(custom);
    expect(restored.foods.filter((food: { starterKey: string }) => food.starterKey === foods[1].starterKey)).toHaveLength(1);
    expect((await (await restore()).json()).added).toBe(0);
    await itemRoute.DELETE(request({}, "DELETE"), context(changed.id));
    const simultaneous = await Promise.all([restore(), restore()]);
    expect([(await simultaneous[0].json()).added, (await simultaneous[1].json()).added].sort()).toEqual([0, 1]);
    expect(await db.select().from(babyFoods)).toHaveLength(47);
  });

  it("shares the owner's list with a current household member for reads and all writes", async () => {
    const { profile, foods } = await (await optIn()).json();
    session.userId = 2;
    expect((await (await profileRoute.GET()).json()).profile.id).toBe(profile.id);
    expect((await optIn()).status).toBe(200);
    expect(await db.select().from(babyProfiles)).toHaveLength(1);
    expect((await profileRoute.PATCH(request({ enabled: false, birthMonth: birthMonth() }, "PATCH"))).status).toBe(200);
    expect((await itemRoute.PATCH(request({ name: "test food A" }, "PATCH"), context(foods[0].id))).status).toBe(200);
    expect((await itemRoute.DELETE(request({}, "DELETE"), context(foods[1].id))).status).toBe(200);
    expect((await (await restore()).json()).added).toBe(1);
    expect((await foodsRoute.POST(request({ name: "test food B", foodGroup: "iron" }))).status).toBe(201);
    expect((await profileRoute.DELETE()).status).toBe(200);
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
    expect(await db.select().from(babyFoods)).toHaveLength(0);
  });

  it("returns the same 404 for non-members and missing items", async () => {
    const { foods } = await (await optIn()).json();
    session.userId = 3;
    expect(await (await profileRoute.GET()).json()).toEqual({ profile: null, foods: [] });
    for (const response of [await foodsRoute.GET(), await foodsRoute.POST(request({ name: "test food A", foodGroup: "iron" })),
      await profileRoute.PATCH(request({ enabled: false }, "PATCH")), await profileRoute.DELETE(), await restore(),
      await itemRoute.PATCH(request({ name: "test food A" }, "PATCH"), context(foods[0].id)),
      await itemRoute.DELETE(request({}, "DELETE"), context(foods[0].id)),
      await itemRoute.PATCH(request({}, "PATCH"), context(99999)),
      await itemRoute.DELETE(request({}, "DELETE"), context("bad-id"))]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Not found" });
    }
  });

  it("revokes access when either member leaves or the household is soft deleted", async () => {
    const { profile } = await (await optIn()).json();
    expect((await resolveBabyProfile(2))?.id).toBe(profile.id);
    await db.delete(householdMembers).where(eq(householdMembers.userId, 1));
    expect(await resolveBabyProfile(2, profile.id)).toBeNull();
    await client.execute("INSERT INTO household_members VALUES (1, 10, 1, 'admin', '2030-01-01')");
    await db.delete(householdMembers).where(eq(householdMembers.userId, 2));
    expect(await resolveBabyProfile(2, profile.id)).toBeNull();
    await client.execute("INSERT INTO household_members VALUES (2, 10, 2, 'member', '2030-01-02')");
    await client.execute({ sql: "UPDATE households SET deleted_at = ?", args: [new Date().toISOString()] });
    expect(await resolveBabyProfile(2, profile.id)).toBeNull();
    expect((await resolveBabyProfile(1))?.id).toBe(profile.id);
  });

  it("shares profiles created before joining and preserves own-profile precedence", async () => {
    await db.delete(householdMembers).where(eq(householdMembers.userId, 1));
    const { profile } = await (await optIn()).json();
    expect(profile.householdId).toBeNull();
    await client.execute("INSERT INTO household_members VALUES (1, 10, 1, 'admin', '2030-01-01')");
    expect((await resolveBabyProfile(2))?.id).toBe(profile.id);
    await db.insert(babyProfiles).values({ userId: 2, birthMonth: birthMonth() });
    expect((await resolveBabyProfile(2))?.userId).toBe(2);
    expect((await resolveBabyProfile(2, profile.id))?.userId).toBe(1);
  });

  it("disables shared access with the household flag without disabling owner access", async () => {
    const { profile } = await (await optIn()).json();
    session.householdsEnabled = false;
    expect(await resolveBabyProfile(2, profile.id)).toBeNull();
    expect((await resolveBabyProfile(1))?.id).toBe(profile.id);
  });

  it("enforces the item cap under concurrent adds and restores all or none", async () => {
    const { profile } = await (await optIn()).json();
    await db.delete(babyFoods).where(eq(babyFoods.babyProfileId, profile.id));
    await db.insert(babyFoods).values(Array.from({ length: 299 }, (_, sortOrder) => ({
      babyProfileId: profile.id, name: `test food A ${sortOrder}`, foodGroup: "iron" as const, sortOrder,
    })));
    const attempts = await Promise.all([foodsRoute.POST(request({ name: "test food B", foodGroup: "iron" })),
      foodsRoute.POST(request({ name: "test food C", foodGroup: "iron" }))]);
    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await db.select().from(babyFoods)).toHaveLength(300);
    expect((await restore()).status).toBe(409);
    expect(await db.select().from(babyFoods)).toHaveLength(300);
    await db.delete(babyFoods).where(and(eq(babyFoods.babyProfileId, profile.id), eq(babyFoods.name, "test food A 0")));
    expect((await restore()).status).toBe(409);
    expect(await db.select().from(babyFoods)).toHaveLength(299);
  });

  it("rejects invalid profile and item requests without writing", async () => {
    for (const body of [null, [], {}, { birthMonth: "9999-01" }, { birthMonth: "2000-01" }, { birthMonth: "bad" }]) {
      expect((await profileRoute.POST(request(body))).status).toBe(400);
    }
    const { foods } = await (await optIn()).json();
    for (const body of [{ enabled: "false" }, { birthMonth: "9999-01" }, {}, null]) {
      expect((await profileRoute.PATCH(request(body, "PATCH"))).status).toBe(400);
    }
    for (const body of [{ name: " ", foodGroup: "iron" }, { name: "a".repeat(81), foodGroup: "iron" },
      { name: "test food A", foodGroup: "unknown" }, { name: "test food A", foodGroup: "iron", note: "a".repeat(301) }]) {
      expect((await foodsRoute.POST(request(body))).status).toBe(400);
    }
    for (const body of [{ allergen: "false" }, { status: "bad" }, { firstTriedAt: "2030-02-30" }, {}]) {
      expect((await itemRoute.PATCH(request(body, "PATCH"), context(foods[0].id))).status).toBe(400);
    }
    expect(await db.select().from(babyFoods)).toHaveLength(46);
  });

  it("deletes every food even when foreign keys are disabled", async () => {
    await optIn();
    await client.execute("PRAGMA foreign_keys = OFF");
    expect((await profileRoute.DELETE()).status).toBe(200);
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
    expect(await db.select().from(babyFoods)).toHaveLength(0);
    await client.execute("PRAGMA foreign_keys = ON");
  });

  it("migration enforces unique owners and cascades user and household deletion", async () => {
    await optIn();
    await expect(db.insert(babyProfiles).values({ userId: 1, birthMonth: birthMonth() })).rejects.toThrow();
    await client.execute("DELETE FROM users WHERE id = 1");
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
    expect(await db.select().from(babyFoods)).toHaveLength(0);
    await client.execute("INSERT INTO users VALUES (1)");
    await optIn();
    await client.execute("DELETE FROM households WHERE id = 10");
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
    expect(await db.select().from(babyFoods)).toHaveLength(0);
  });

  it("requires authentication on all routes and returns 404 before auth when disabled", async () => {
    const calls = () => [profileRoute.GET(), profileRoute.POST(request({})), profileRoute.PATCH(request({}, "PATCH")),
      profileRoute.DELETE(), foodsRoute.GET(), foodsRoute.POST(request({})),
      itemRoute.PATCH(request({}, "PATCH"), context(1)), itemRoute.DELETE(request({}, "DELETE"), context(1)), restore()];
    session.userId = null;
    for (const response of await Promise.all(calls())) expect(response.status).toBe(401);
    session.babyEnabled = false;
    for (const response of await Promise.all(calls())) expect(response.status).toBe(404);
    session.userId = 1;
    for (const response of await Promise.all(calls())) expect(response.status).toBe(404);
    expect(await db.select().from(babyProfiles)).toHaveLength(0);
  });
});
