// Recipe history: the recipe on screen (ingredients + instructions rows) is
// always the current recipe. recipe_versions is its History: a saved copy each
// time the recipe changes, with recipes.active_version_id pointing at the copy
// that matches the current recipe.
//
// Every change that should become the recipe (Keep this change, Restore, Keep
// what I cooked) goes through applyToRecipe, which saves the current recipe to
// History first when History does not already hold it, rewrites the rows, then
// records the new recipe as the current History entry. Nothing is lost: the
// recipe it replaced is always one entry back.
import { db } from "@/db";
import { ingredients, instructions, recipeVersions, recipes } from "@/db/schema";
import { asc, desc, eq, max } from "drizzle-orm";

export type HistoryIngredient = {
  name: string;
  // Link to the ingredient catalog (shopping-list merging, inventory). Older
  // History copies lack it; applyToRecipe then reuses the current row's link.
  catalogIngredientId?: number | null;
  quantity: number | null;
  unit: string | null;
  approximate: boolean | null;
  quantityText: string | null;
  notes: string | null;
  sortOrder: number;
};

export type HistoryInstruction = {
  stepNumber: number;
  content: string;
  tip: string | null;
  imageUrl: string | null;
};

export type RecipeSnapshot = {
  ingredients: HistoryIngredient[];
  instructions: HistoryInstruction[];
};

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function num(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

// Versions, next tries and attempt snapshots were written by several code paths
// over time (content vs text, stepNumber vs step). Normalize all of them.
export function normalizeIngredients(raw: unknown): HistoryIngredient[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryIngredient[] = [];
  raw.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const row = item as Record<string, unknown>;
    const name = str(row.name);
    if (!name) return;
    out.push({
      name: name.trim(),
      catalogIngredientId: num(row.catalogIngredientId),
      quantity: num(row.quantity),
      unit: str(row.unit),
      approximate: typeof row.approximate === "boolean" ? row.approximate : row.approximate ? true : null,
      quantityText: str(row.quantityText),
      notes: str(row.notes),
      sortOrder: out.length,
    });
  });
  return out;
}

export function normalizeInstructions(raw: unknown): HistoryInstruction[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryInstruction[] = [];
  raw.forEach((item) => {
    if (typeof item === "string") {
      if (item.trim()) out.push({ stepNumber: out.length + 1, content: item.trim(), tip: null, imageUrl: null });
      return;
    }
    if (!item || typeof item !== "object") return;
    const row = item as Record<string, unknown>;
    const content = str(row.content) ?? str(row.text);
    if (!content) return;
    out.push({ stepNumber: out.length + 1, content: content.trim(), tip: str(row.tip), imageUrl: str(row.imageUrl) });
  });
  return out;
}

function parseJson(value: string | null | undefined): unknown {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

export async function readRecipeSnapshot(recipeId: number): Promise<RecipeSnapshot> {
  const [ingRows, instRows] = await Promise.all([
    db.select().from(ingredients).where(eq(ingredients.recipeId, recipeId)).orderBy(asc(ingredients.sortOrder), asc(ingredients.id)),
    db.select().from(instructions).where(eq(instructions.recipeId, recipeId)).orderBy(asc(instructions.stepNumber), asc(instructions.id)),
  ]);
  return {
    ingredients: normalizeIngredients(ingRows),
    instructions: normalizeInstructions(instRows),
  };
}

// Compares what a cook sees: names, amounts, notes and step text. Row ids and
// sort gaps do not count as a change.
export function sameSnapshot(a: RecipeSnapshot, b: RecipeSnapshot): boolean {
  const key = (s: RecipeSnapshot) =>
    JSON.stringify([
      s.ingredients.map((i) => [i.name.toLowerCase(), i.quantity, i.unit, i.quantityText, i.notes, Boolean(i.approximate)]),
      s.instructions.map((i) => [i.content, i.tip]),
    ]);
  return key(a) === key(b);
}

export function snapshotFromVersion(version: { ingredients: string | null; instructions: string | null }): RecipeSnapshot {
  return {
    ingredients: normalizeIngredients(parseJson(version.ingredients)),
    instructions: normalizeInstructions(parseJson(version.instructions)),
  };
}

export type HistoryReason = {
  captureMethod: string; // "manual" | "restore" | "next_try_promotion" | "attempt_promotion" | ...
  changeNote: string;
  sourceVersionId?: number | null;
  notes?: string | null;
  closenessNotes?: string | null;
  cookingSessionDate?: number | null;
};

async function insertHistoryEntry(
  recipeId: number,
  userId: number,
  snapshot: RecipeSnapshot,
  reason: HistoryReason
): Promise<typeof recipeVersions.$inferSelect> {
  const [{ maxVer } = { maxVer: 0 }] = await db
    .select({ maxVer: max(recipeVersions.versionNumber) })
    .from(recipeVersions)
    .where(eq(recipeVersions.recipeId, recipeId));
  const versionNumber = (maxVer ?? 0) + 1;
  const [entry] = await db
    .insert(recipeVersions)
    .values({
      recipeId,
      versionNumber,
      versionLabel: String(versionNumber),
      sourceVersionId: reason.sourceVersionId ?? null,
      captureMethod: reason.captureMethod,
      ingredients: JSON.stringify(snapshot.ingredients),
      instructions: JSON.stringify(snapshot.instructions),
      notes: reason.notes ?? null,
      changedBy: userId,
      changeNote: reason.changeNote,
      closenessRating: null,
      closenessNotes: reason.closenessNotes ?? null,
      cookingSessionDate: reason.cookingSessionDate ?? null,
      photos: null,
    })
    .returning();
  return entry;
}

async function latestEntry(recipeId: number) {
  const [row] = await db
    .select()
    .from(recipeVersions)
    .where(eq(recipeVersions.recipeId, recipeId))
    .orderBy(desc(recipeVersions.versionNumber))
    .limit(1);
  return row ?? null;
}

// Makes sure History holds the recipe as it is right now. Returns the entry
// that matches the current recipe (existing or new) and points
// active_version_id at it. Used after manual edits and before any rewrite.
export async function recordCurrentRecipe(
  recipeId: number,
  userId: number,
  changeNote = "Edited"
): Promise<{ entry: typeof recipeVersions.$inferSelect; created: boolean }> {
  const current = await readRecipeSnapshot(recipeId);
  const recipe = await db.query.recipes.findFirst({ where: eq(recipes.id, recipeId), columns: { activeVersionId: true } });
  const candidates = [] as (typeof recipeVersions.$inferSelect)[];
  if (recipe?.activeVersionId) {
    const active = await db.query.recipeVersions.findFirst({ where: eq(recipeVersions.id, recipe.activeVersionId) });
    if (active && active.recipeId === recipeId) candidates.push(active);
  }
  const latest = await latestEntry(recipeId);
  if (latest) candidates.push(latest);
  const match = candidates.find((entry) => sameSnapshot(snapshotFromVersion(entry), current));
  if (match) {
    if (recipe?.activeVersionId !== match.id) {
      await db.update(recipes).set({ activeVersionId: match.id }).where(eq(recipes.id, recipeId));
    }
    return { entry: match, created: false };
  }
  const entry = await insertHistoryEntry(recipeId, userId, current, { captureMethod: "manual", changeNote });
  await db.update(recipes).set({ activeVersionId: entry.id }).where(eq(recipes.id, recipeId));
  return { entry, created: true };
}

// Makes `next` the recipe. An empty ingredient or step list keeps the current
// one (a next try may only change the steps). Returns the new History entry,
// or null when `next` already equals the current recipe.
export async function applyToRecipe(
  recipeId: number,
  userId: number,
  next: RecipeSnapshot,
  reason: HistoryReason
): Promise<{ entry: typeof recipeVersions.$inferSelect; changed: boolean }> {
  const { entry: before } = await recordCurrentRecipe(recipeId, userId, "Before change");
  const current = snapshotFromVersion(before);
  const target: RecipeSnapshot = {
    ingredients: next.ingredients.length > 0 ? next.ingredients : current.ingredients,
    instructions: next.instructions.length > 0 ? next.instructions : current.instructions,
  };
  if (sameSnapshot(target, current)) return { entry: before, changed: false };

  const catalogByName = new Map<string, number>();
  for (const row of await db
    .select({ name: ingredients.name, catalogIngredientId: ingredients.catalogIngredientId })
    .from(ingredients)
    .where(eq(ingredients.recipeId, recipeId))) {
    if (row.catalogIngredientId) catalogByName.set(row.name.trim().toLowerCase(), row.catalogIngredientId);
  }

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.delete(ingredients).where(eq(ingredients.recipeId, recipeId));
    await tx.delete(instructions).where(eq(instructions.recipeId, recipeId));
    if (target.ingredients.length > 0) {
      await tx.insert(ingredients).values(
        target.ingredients.map((ing, index) => ({
          recipeId,
          catalogIngredientId: ing.catalogIngredientId ?? catalogByName.get(ing.name.trim().toLowerCase()) ?? null,
          name: ing.name,
          quantity: ing.quantity,
          unit: ing.unit,
          approximate: ing.approximate ?? false,
          quantityText: ing.quantityText,
          notes: ing.notes,
          sortOrder: index,
        }))
      );
    }
    if (target.instructions.length > 0) {
      await tx.insert(instructions).values(
        target.instructions.map((inst, index) => ({
          recipeId,
          stepNumber: index + 1,
          content: inst.content,
          tip: inst.tip,
          imageUrl: inst.imageUrl,
        }))
      );
    }
    await tx.update(recipes).set({ updatedAt: now }).where(eq(recipes.id, recipeId));
  });

  const entry = await insertHistoryEntry(recipeId, userId, target, { ...reason, sourceVersionId: reason.sourceVersionId ?? before.id });
  await db.update(recipes).set({ activeVersionId: entry.id }).where(eq(recipes.id, recipeId));
  return { entry, changed: true };
}
