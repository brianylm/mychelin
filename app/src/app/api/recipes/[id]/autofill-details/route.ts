import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { ingredients, instructions, recipes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canUserEditRecipe } from "@/lib/recipe-access";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rateLimit";
import { generateGeminiText } from "@/lib/gemini-free";
import {
  DETAIL_FIELDS,
  buildAutofillPrompt,
  isEmptyDetail,
  localSuggestions,
  mergeSuggestions,
  parseAiSuggestions,
  type DetailField,
  type DetailSuggestions,
} from "@/lib/recipe-details-autofill";

export const runtime = "edge";
export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string }> };

const COLUMNS = {
  description: recipes.description,
  cuisine: recipes.cuisine,
  prepTime: recipes.prepTime,
  cookTime: recipes.cookTime,
  yield: recipes.yield,
} as const;

// POST /api/recipes/[id]/autofill-details
// Owner/editor only. Drafts the empty Library info fields (summary, dish
// style, prep, cook, yield) from the recipe and writes them. A field the
// user has filled is never overwritten: each write is conditional on the
// column still being empty. Uses free-tier Gemini when the per-user AI
// limit allows, else the local pass alone.
// -> { filled: Partial<Record<DetailField, string | number>>, source }
export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const recipeId = Number((await context.params).id);
    if (!Number.isInteger(recipeId) || !(await canUserEditRecipe(user.id, recipeId))) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }

    const [recipe] = await db
      .select({
        title: recipes.title,
        description: recipes.description,
        cuisine: recipes.cuisine,
        prepTime: recipes.prepTime,
        cookTime: recipes.cookTime,
        yield: recipes.yield,
      })
      .from(recipes)
      .where(eq(recipes.id, recipeId))
      .limit(1);
    if (!recipe) return NextResponse.json({ error: "Recipe not found" }, { status: 404 });

    const empty = DETAIL_FIELDS.filter((f) => isEmptyDetail(recipe[f]));
    if (empty.length === 0) return NextResponse.json({ filled: {}, source: "none" });

    const [ingredientRows, instructionRows] = await Promise.all([
      db
        .select({
          name: ingredients.name,
          quantity: ingredients.quantity,
          unit: ingredients.unit,
          quantityText: ingredients.quantityText,
        })
        .from(ingredients)
        .where(eq(ingredients.recipeId, recipeId))
        .orderBy(asc(ingredients.sortOrder), asc(ingredients.id)),
      db
        .select({ content: instructions.content })
        .from(instructions)
        .where(eq(instructions.recipeId, recipeId))
        .orderBy(asc(instructions.stepNumber)),
    ]);
    if (ingredientRows.length === 0 && instructionRows.length === 0) {
      return NextResponse.json({ filled: {}, source: "none" });
    }

    const input = {
      title: recipe.title,
      ingredients: ingredientRows,
      instructions: instructionRows.map((r) => r.content),
    };
    const local = localSuggestions(input);

    // AI only when the per-user limit allows; a limited user still gets the
    // local pass instead of an error, since this runs without a tap.
    let ai: DetailSuggestions = {};
    let source: "ai" | "local" = "local";
    let allowed = true;
    try {
      const results = await Promise.all([
        checkRateLimit(RATE_LIMITS.ai, `user:${user.id}`),
        checkRateLimit(RATE_LIMITS.aiDaily, `user:${user.id}`),
      ]);
      allowed = results.every((r) => r.allowed);
    } catch (error) {
      console.error("autofill rate limit check failed (allowing):", error);
    }
    if (allowed) {
      const result = await generateGeminiText({
        prompt: buildAutofillPrompt(input),
        maxOutputTokens: 512,
      });
      if (result.ok) {
        ai = parseAiSuggestions(result.text);
        if (Object.keys(ai).length > 0) source = "ai";
      }
    }
    const suggestions = mergeSuggestions(ai, local);

    const filled: Partial<Record<DetailField, string | number>> = {};
    for (const field of empty) {
      const value = suggestions[field];
      if (value === undefined) continue;
      const column = COLUMNS[field];
      const stillEmpty =
        field === "prepTime" || field === "cookTime"
          ? isNull(column)
          : or(isNull(column), eq(column, ""));
      const written = await db
        .update(recipes)
        .set({ [field]: value, updatedAt: new Date().toISOString() })
        .where(and(eq(recipes.id, recipeId), stillEmpty))
        .returning({ id: recipes.id });
      if (written.length > 0) filled[field] = value;
    }

    return NextResponse.json({ filled, source });
  } catch (error) {
    console.error("POST /api/recipes/[id]/autofill-details error:", error);
    return NextResponse.json({ error: "Failed to fill details" }, { status: 500 });
  }
}
