import { NextResponse } from "next/server";
import { asc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { ingredients, instructions, recipes } from "@/db/schema";
import { ensureBabyFoodsTables } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { resolveBabyProfile } from "@/lib/baby-access";
import { listBabyFoods } from "@/lib/baby-foods-store";
import { recipesVisibleTo } from "@/lib/recipe-access";
import { classifyBabyFit, type BabyFit, type BabyFitIngredient, type BabyFitStep } from "@/lib/baby-fork";

export const runtime = "edge";
export const preferredRegion = "hnd1";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });
const CHUNK = 400;

function chunks<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += CHUNK) out.push(items.slice(index, index + CHUNK));
  return out;
}

// Baby fit for every recipe the user can see in the library. Same visibility
// rule as GET /api/recipes, so it never reveals a recipe the list hides.
export async function GET() {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return notFound();
    if (!profile.enabled) return NextResponse.json({ enabled: false, fits: {} });

    const [foods, visible] = await Promise.all([
      listBabyFoods(profile.id),
      db.select({ id: recipes.id }).from(recipes).where(recipesVisibleTo(user.id)),
    ]);
    const recipeIds = visible.map((row) => row.id);
    const ingredientsByRecipe = new Map<number, BabyFitIngredient[]>();
    const stepsByRecipe = new Map<number, BabyFitStep[]>();
    for (const ids of chunks(recipeIds)) {
      const [ingredientRows, stepRows] = await Promise.all([
        db.select({ recipeId: ingredients.recipeId, name: ingredients.name, notes: ingredients.notes })
          .from(ingredients).where(inArray(ingredients.recipeId, ids)).orderBy(asc(ingredients.sortOrder)),
        db.select({ recipeId: instructions.recipeId, content: instructions.content, stepNumber: instructions.stepNumber })
          .from(instructions).where(inArray(instructions.recipeId, ids)).orderBy(asc(instructions.stepNumber), asc(instructions.id)),
      ]);
      for (const row of ingredientRows) {
        const list = ingredientsByRecipe.get(row.recipeId) ?? [];
        list.push({ name: row.name, notes: row.notes });
        ingredientsByRecipe.set(row.recipeId, list);
      }
      for (const row of stepRows) {
        const list = stepsByRecipe.get(row.recipeId) ?? [];
        list.push({ content: row.content, stepNumber: row.stepNumber });
        stepsByRecipe.set(row.recipeId, list);
      }
    }

    const fits: Record<number, BabyFit> = {};
    for (const id of recipeIds) {
      fits[id] = classifyBabyFit(ingredientsByRecipe.get(id) ?? [], stepsByRecipe.get(id) ?? [], foods);
    }
    return NextResponse.json({ enabled: true, fits });
  } catch {
    return NextResponse.json({ error: "Failed to check recipes" }, { status: 500 });
  }
}
