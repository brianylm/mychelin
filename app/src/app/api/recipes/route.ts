import { NextRequest, NextResponse } from "next/server";
import { dishTypesForRecipes } from "@/lib/dish-type-store";
import { platesForRecipes } from "@/lib/plate-store";
import { db } from "@/db";
import {
  recipes,
  ingredients,
  instructions,
  recipeVersions,
  recipeAttempts,
  bookMembers,
  mealPlans,
} from "@/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  ensureHouseholdSlice3Columns,
  ensureMealPlanCookedAtColumn,
  ensurePlanningOwnershipColumns,
  ensureRecipeAttemptsTable,
  ensureVersionLabelColumn,
} from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import {
  canUserAccessRecipe,
  ensureRecipeOwnershipBackfill,
  recipesVisibleTo,
} from "@/lib/recipe-access";
import { requestPath, trackUsageEvent } from "@/lib/usage-events";
import { getRecipeFlagsForUser, replaceRecipeFlagsForUser } from "@/lib/recipe-flags-db";
import { normalizeRecipeFlags } from "@/lib/recipe-flags";

export const preferredRegion = "hnd1";

// ─── GET /api/recipes ──────────────────────────────────────
// Returns recipes the current user owns or has access to via book
// membership. Never returns other users' private recipes.
export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Slice 3: full-row recipe selects include shared_to_household_at,
    // which lazy-ensure DBs need before the first select (migrations are
    // not auto-applied on deploy).
    await ensureHouseholdSlice3Columns();

    // One-shot backfill: claim any legacy NULL-owner recipes for the
    // original (lowest-id) user. Runs once per warm container.
    await ensureRecipeOwnershipBackfill();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const planner = searchParams.get("planner") === "1";

    if (id) {
      // Single recipe with relations — must pass access check
      const recipeId = Number(id);
      const allowed = await canUserAccessRecipe(currentUser.id, recipeId);
      if (!allowed) {
        return NextResponse.json(
          { error: "Recipe not found" },
          { status: 404 }
        );
      }

      const recipe = await db.query.recipes.findFirst({
        where: eq(recipes.id, recipeId),
        with: {
          ingredients: { orderBy: (ing, { asc }) => [asc(ing.sortOrder)] },
          instructions: {
            orderBy: (inst, { asc }) => [asc(inst.stepNumber)],
          },
        },
      });

      const recipeFlags = await getRecipeFlagsForUser(currentUser.id, [recipeId]);
      return NextResponse.json(recipe ? { ...recipe, recipeFlags: recipeFlags.get(recipeId) ?? [] } : recipe);
    }

    // All recipes the current user can see (without nested relations)
    const allRecipes = await db
      .select()
      .from(recipes)
      .where(recipesVisibleTo(currentUser.id))
      .orderBy(recipes.createdAt);

    // Match the previous order (newest first) without relying on a desc
    // helper import — reverse in-memory since the result set is small.
    const orderedRecipes = allRecipes.reverse();
    const flagsByRecipe = await getRecipeFlagsForUser(
      currentUser.id,
      orderedRecipes.map((recipe) => recipe.id)
    );
    const listedIds = orderedRecipes.map((recipe) => recipe.id);
    // A named dish counts as "active" even with nothing in it, so say
    // separately whether there is a recipe to cook from.
    const [platesByRecipe, withIngredients, withSteps] = await Promise.all([
      platesForRecipes(listedIds),
      db.selectDistinct({ id: ingredients.recipeId }).from(ingredients).where(inArray(ingredients.recipeId, listedIds)),
      db.selectDistinct({ id: instructions.recipeId }).from(instructions).where(inArray(instructions.recipeId, listedIds)),
    ]);
    const withRecipe = new Set([...withIngredients, ...withSteps].map((row) => row.id));
    const orderedRecipesWithFlags = orderedRecipes.map((recipe) => ({
      ...recipe,
      plate: platesByRecipe.get(recipe.id) ?? null,
      hasRecipe: withRecipe.has(recipe.id),
      recipeFlags: flagsByRecipe.get(recipe.id) ?? [],
    }));

    if (!planner || orderedRecipes.length === 0) {
      return NextResponse.json(orderedRecipesWithFlags);
    }

    await Promise.all([
      ensurePlanningOwnershipColumns(),
      ensureMealPlanCookedAtColumn(),
      ensureRecipeAttemptsTable(),
    ]);

    const recipeIds = orderedRecipes.map((recipe) => recipe.id);
    const ingredientRows = await db
      .select({ recipeId: ingredients.recipeId, name: ingredients.name })
      .from(ingredients)
      .where(inArray(ingredients.recipeId, recipeIds));

    const versionCookRows = await db
      .select({
        recipeId: recipeVersions.recipeId,
        lastCookingSession: sql<number | null>`max(${recipeVersions.cookingSessionDate})`,
      })
      .from(recipeVersions)
      .where(inArray(recipeVersions.recipeId, recipeIds))
      .groupBy(recipeVersions.recipeId);

    const plannedCookRows = await db
      .select({
        recipeId: mealPlans.recipeId,
        lastCookedAt: sql<string | null>`max(${mealPlans.cookedAt})`,
      })
      .from(mealPlans)
      .where(
        and(
          eq(mealPlans.userId, currentUser.id),
          inArray(mealPlans.recipeId, recipeIds),
          sql`${mealPlans.cookedAt} is not null`
        )
      )
      .groupBy(mealPlans.recipeId);

    const attemptCookRows = await db
      .select({
        recipeId: recipeAttempts.recipeId,
        lastCookedAt: sql<string | null>`max(${recipeAttempts.cookedAt})`,
      })
      .from(recipeAttempts)
      .where(
        and(
          eq(recipeAttempts.userId, currentUser.id),
          inArray(recipeAttempts.recipeId, recipeIds)
        )
      )
      .groupBy(recipeAttempts.recipeId);

    const ingredientsByRecipe = new Map<number, string[]>();
    for (const row of ingredientRows) {
      const current = ingredientsByRecipe.get(row.recipeId) ?? [];
      current.push(row.name);
      ingredientsByRecipe.set(row.recipeId, current);
    }

    const versionCookedByRecipe = new Map<number, string>();
    for (const row of versionCookRows) {
      if (row.lastCookingSession) {
        versionCookedByRecipe.set(
          row.recipeId,
          new Date(Number(row.lastCookingSession) * 1000).toISOString()
        );
      }
    }

    const plannedCookedByRecipe = new Map<number, string>();
    for (const row of plannedCookRows) {
      if (row.lastCookedAt) plannedCookedByRecipe.set(row.recipeId, row.lastCookedAt);
    }

    const attemptCookedByRecipe = new Map<number, string>();
    for (const row of attemptCookRows) {
      if (row.lastCookedAt) attemptCookedByRecipe.set(row.recipeId, row.lastCookedAt);
    }

    const dishTypeMap = await dishTypesForRecipes(orderedRecipesWithFlags.map((recipe) => recipe.id));
    const plannerRecipes = orderedRecipesWithFlags.map((recipe) => {
      const versionCookedAt = versionCookedByRecipe.get(recipe.id) ?? null;
      const plannedCookedAt = plannedCookedByRecipe.get(recipe.id) ?? null;
      const attemptCookedAt = attemptCookedByRecipe.get(recipe.id) ?? null;
      const lastCookedAt = [versionCookedAt, plannedCookedAt, attemptCookedAt]
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1) ?? null;

      return {
        ...recipe,
        ingredients: ingredientsByRecipe.get(recipe.id) ?? [],
        lastCookedAt,
        dishTypes: dishTypeMap.get(recipe.id)?.dishTypes ?? [],
      };
    });

    return NextResponse.json(plannerRecipes);
  } catch (error) {
    console.error("GET /api/recipes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch recipes" },
      { status: 500 }
    );
  }
}

// ─── POST /api/recipes ─────────────────────────────────────
// Creates a new recipe with optional ingredients and instructions
export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureVersionLabelColumn();
    await ensureHouseholdSlice3Columns();
    const body = await request.json();
    const {
      title,
      status,
      description,
      cuisine,
      yield: recipeYield,
      prepTime,
      cookTime,
      story,
      imageUrl,
      isPublic,
      bookId,
      ingredients: ingredientsList,
      instructions: instructionsList,
      recipeFlags: recipeFlagsInput,
    } = body;

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    // Validate status if provided. Default is "active" (matches schema).
    if (status !== undefined && status !== "active" && status !== "draft") {
      return NextResponse.json(
        { error: "status must be 'active' or 'draft'" },
        { status: 400 }
      );
    }

    // If a bookId is supplied, the user must be a member of that book —
    // otherwise creating a recipe under it would be a write into someone
    // else's collection.
    if (bookId != null) {
      const membership = await db
        .select({ id: bookMembers.id, role: bookMembers.role })
        .from(bookMembers)
        .where(
          and(
            eq(bookMembers.bookId, bookId),
            eq(bookMembers.userId, currentUser.id)
          )
        )
        .limit(1);
      if (!membership.length || !["owner", "editor"].includes(membership[0].role)) {
        return NextResponse.json(
          { error: "You don't have edit access to that book" },
          { status: 403 }
        );
      }
    }

    // Insert recipe — always stamped with the current user as owner.
    const [newRecipe] = await db
      .insert(recipes)
      .values({
        userId: currentUser.id,
        title,
        status: status ?? "active",
        description,
        cuisine,
        yield: recipeYield,
        prepTime,
        cookTime,
        story,
        imageUrl,
        isPublic: isPublic ?? false,
        bookId: bookId ?? null,
      })
      .returning();

    // Insert ingredients if provided
    if (ingredientsList?.length) {
      await db.insert(ingredients).values(
        ingredientsList.map(
          (
            ing: {
              name: string;
              quantity?: number;
              unit?: string;
              approximate?: boolean;
              quantityText?: string;
              notes?: string;
            },
            idx: number
          ) => ({
            recipeId: newRecipe.id,
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit,
            approximate: Boolean(ing.approximate),
            quantityText: ing.quantityText ?? null,
            notes: ing.notes,
            sortOrder: idx,
          })
        )
      );
    }

    // Insert instructions if provided
    if (instructionsList?.length) {
      await db.insert(instructions).values(
        instructionsList.map(
          (
            inst: { content: string; tip?: string; imageUrl?: string },
            idx: number
          ) => ({
            recipeId: newRecipe.id,
            stepNumber: idx + 1,
            content: inst.content,
            tip: inst.tip,
            imageUrl: inst.imageUrl,
          })
        )
      );
    }

    const initialRecipeFlags = normalizeRecipeFlags(
      recipeFlagsInput === undefined ? ["newly_added"] : recipeFlagsInput
    );
    await replaceRecipeFlagsForUser(currentUser.id, newRecipe.id, initialRecipeFlags);

    // Auto-create version 1 — this is what cook-along uses
    const [v1] = await db
      .insert(recipeVersions)
      .values({
        recipeId: newRecipe.id,
        versionNumber: 1,
        versionLabel: "1",
        captureMethod: "manual",
        ingredients: ingredientsList ? JSON.stringify(ingredientsList) : JSON.stringify([]),
        instructions: instructionsList ? JSON.stringify(instructionsList) : JSON.stringify([]),
        changeNote: "Initial version",
      })
      .returning();

    // Point the recipe's activeVersionId at v1
    await db
      .update(recipes)
      .set({ activeVersionId: v1.id })
      .where(eq(recipes.id, newRecipe.id));

    // Return complete recipe
    const fullRecipe = await db.query.recipes.findFirst({
      where: eq(recipes.id, newRecipe.id),
      with: {
        ingredients: { orderBy: (ing, { asc }) => [asc(ing.sortOrder)] },
        instructions: { orderBy: (inst, { asc }) => [asc(inst.stepNumber)] },
      },
    });

    await trackUsageEvent({
      userId: currentUser.id,
      eventName: "recipe_created",
      source: "api",
      recipeId: newRecipe.id,
      bookId: bookId ?? null,
      properties: {
        status: status ?? "active",
        has_book: bookId != null,
        ingredients_count: Array.isArray(ingredientsList) ? ingredientsList.length : 0,
        steps_count: Array.isArray(instructionsList) ? instructionsList.length : 0,
        has_description: Boolean(description),
        has_image: Boolean(imageUrl),
      },
      path: requestPath(request),
    });

    return NextResponse.json(
      fullRecipe ? { ...fullRecipe, recipeFlags: initialRecipeFlags } : fullRecipe,
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/recipes error:", error);
    return NextResponse.json(
      { error: "Failed to create recipe" },
      { status: 500 }
    );
  }
}
