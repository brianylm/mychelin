// applyToRecipe / recordCurrentRecipe against a full-schema libsql file DB.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@libsql/client";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type * as schemaTypes from "@/db/schema";

vi.mock("@/db", async () => {
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const schema = await import("@/db/schema");
  const { tempDbUrl } = await import("@/test/full-schema-db");
  const client = createClient({ url: tempDbUrl("recipe-history") });
  return { db: drizzle(client, { schema }), __client: client };
});

import { applyFullSchema, wipeAllTables } from "@/test/full-schema-db";
import { ingredients, instructions, recipeVersions, recipes, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { applyToRecipe, readRecipeSnapshot, recordCurrentRecipe, snapshotFromVersion } from "./recipe-history";

let client: Client;
let db: LibSQLDatabase<typeof schemaTypes>;
let userId: number;
let recipeId: number;

beforeAll(async () => {
  const mod = (await import("@/db")) as unknown as { __client: Client; db: LibSQLDatabase<typeof schemaTypes> };
  client = mod.__client;
  db = mod.db;
  await applyFullSchema(client);
}, 60_000);

beforeEach(async () => {
  await wipeAllTables(client);
  const [user] = await db.insert(users).values({ name: "Cook", email: "cook@example.com", passwordHash: "x" }).returning();
  userId = user.id;
  const [recipe] = await db.insert(recipes).values({ userId, title: "Braised pork" }).returning();
  recipeId = recipe.id;
  await db.insert(ingredients).values([
    { recipeId, name: "Pork belly", quantity: 500, unit: "g", sortOrder: 0 },
    { recipeId, name: "Dark soy sauce", quantity: 2, unit: "tbsp", sortOrder: 1 },
  ]);
  await db.insert(instructions).values([
    { recipeId, stepNumber: 1, content: "Blanch the pork." },
    { recipeId, stepNumber: 2, content: "Braise for 1 hour." },
  ]);
});

async function history() {
  return db.select().from(recipeVersions).where(eq(recipeVersions.recipeId, recipeId)).orderBy(recipeVersions.versionNumber);
}

async function activeId() {
  const [row] = await db.select({ id: recipes.activeVersionId }).from(recipes).where(eq(recipes.id, recipeId));
  return row.id;
}

describe("recordCurrentRecipe", () => {
  it("saves the current recipe once and reuses it while unchanged", async () => {
    const first = await recordCurrentRecipe(recipeId, userId);
    const again = await recordCurrentRecipe(recipeId, userId);
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.entry.id).toBe(first.entry.id);
    expect(await history()).toHaveLength(1);
    expect(await activeId()).toBe(first.entry.id);
  });

  it("adds an Edited entry after the recipe rows change", async () => {
    await recordCurrentRecipe(recipeId, userId);
    await db.update(ingredients).set({ quantity: 600 }).where(eq(ingredients.name, "Pork belly"));
    const edited = await recordCurrentRecipe(recipeId, userId);
    expect(edited.created).toBe(true);
    expect(edited.entry.changeNote).toBe("Edited");
    expect(snapshotFromVersion(edited.entry).ingredients[0].quantity).toBe(600);
    expect(await history()).toHaveLength(2);
  });
});

describe("applyToRecipe", () => {
  it("rewrites the recipe and keeps the old one in History", async () => {
    const result = await applyToRecipe(
      recipeId,
      userId,
      {
        ingredients: [
          { name: "Pork belly", quantity: 600, unit: "g", approximate: null, quantityText: null, notes: null, sortOrder: 0 },
          { name: "Rock sugar", quantity: 20, unit: "g", approximate: null, quantityText: null, notes: null, sortOrder: 1 },
        ],
        instructions: [],
      },
      { captureMethod: "next_try_promotion", changeNote: "Kept change from next try" }
    );
    expect(result.changed).toBe(true);

    const live = await readRecipeSnapshot(recipeId);
    expect(live.ingredients.map((i) => `${i.quantity} ${i.name}`)).toEqual(["600 Pork belly", "20 Rock sugar"]);
    // Empty step list keeps the current steps.
    expect(live.instructions.map((i) => i.content)).toEqual(["Blanch the pork.", "Braise for 1 hour."]);

    const entries = await history();
    expect(entries.map((e) => e.changeNote)).toEqual(["Before change", "Kept change from next try"]);
    expect(snapshotFromVersion(entries[0]).ingredients.map((i) => i.name)).toContain("Dark soy sauce");
    expect(await activeId()).toBe(result.entry.id);
    expect(result.entry.sourceVersionId).toBe(entries[0].id);
  });

  it("keeps the catalog link of an ingredient that stays", async () => {
    await client.execute("INSERT INTO ingredient_catalog (name) VALUES ('pork belly')");
    const cat = await client.execute("SELECT id FROM ingredient_catalog WHERE name = 'pork belly'");
    const catId = Number(cat.rows[0].id);
    await db.update(ingredients).set({ catalogIngredientId: catId }).where(eq(ingredients.name, "Pork belly"));
    await applyToRecipe(
      recipeId,
      userId,
      // A legacy copy with no catalog ids.
      { ingredients: [{ name: "pork belly", quantity: 700, unit: "g", approximate: null, quantityText: null, notes: null, sortOrder: 0 }], instructions: [] },
      { captureMethod: "next_try_promotion", changeNote: "Kept change" }
    );
    const [row] = await db.select().from(ingredients).where(eq(ingredients.recipeId, recipeId));
    expect(row.quantity).toBe(700);
    expect(row.catalogIngredientId).toBe(catId);
  });

  it("does nothing when the change equals the current recipe", async () => {
    const current = await readRecipeSnapshot(recipeId);
    const result = await applyToRecipe(recipeId, userId, current, { captureMethod: "restore", changeNote: "Restored" });
    expect(result.changed).toBe(false);
    expect(await history()).toHaveLength(1);
  });

  it("restoring an old entry brings its rows back and keeps the newer one", async () => {
    const { entry: original } = await recordCurrentRecipe(recipeId, userId);
    await applyToRecipe(
      recipeId,
      userId,
      { ingredients: [{ name: "Chicken thigh", quantity: 1, unit: "kg", approximate: null, quantityText: null, notes: null, sortOrder: 0 }], instructions: [] },
      { captureMethod: "next_try_promotion", changeNote: "Kept change" }
    );
    await applyToRecipe(recipeId, userId, snapshotFromVersion(original), {
      captureMethod: "restore",
      changeNote: "Restored",
      sourceVersionId: original.id,
    });
    const live = await readRecipeSnapshot(recipeId);
    expect(live.ingredients.map((i) => i.name)).toEqual(["Pork belly", "Dark soy sauce"]);
    const entries = await history();
    expect(entries.map((e) => e.changeNote)).toEqual(["Edited", "Kept change", "Restored"]);
    expect(snapshotFromVersion(entries[1]).ingredients[0].name).toBe("Chicken thigh");
  });

  it("reads legacy version shapes (text instead of content, string steps)", async () => {
    const snapshot = snapshotFromVersion({
      ingredients: JSON.stringify([{ name: "Egg", quantity: "2" }, { name: "" }]),
      instructions: JSON.stringify([{ text: "Beat the eggs", step: 1 }, "Fry"]),
    });
    expect(snapshot.ingredients).toEqual([
      { name: "Egg", catalogIngredientId: null, quantity: 2, unit: null, approximate: null, quantityText: null, notes: null, sortOrder: 0 },
    ]);
    expect(snapshot.instructions.map((i) => [i.stepNumber, i.content])).toEqual([[1, "Beat the eggs"], [2, "Fry"]]);
  });
});
