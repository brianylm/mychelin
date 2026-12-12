import { NextResponse } from "next/server";
import { db } from "@/db";
import { bookRecipes, books, ingredients, recipes, users } from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { mainIngredientNames } from "@/lib/recipe-context";
import { getCurrentUser } from "@/lib/auth";
import { householdSharedRecipesWhere } from "@/lib/recipe-access";
import { getUserHousehold, logHouseholdActivity } from "@/lib/households";
import { ensureHouseholdSlice3Columns, ensureHouseholdTables } from "@/db/ensure-schema";
import { HOUSEHOLDS_ENABLED } from "@/lib/feature-flags";

export const preferredRegion = "hnd1";

// ─── GET /api/households/recipes ───────────────────────────
// Recipes shared to the user's household by any member. Read-only list for
// the household view; members open/import via per-recipe actions.
export async function GET() {
  try {
    if (!HOUSEHOLDS_ENABLED) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureHouseholdTables();
    await ensureHouseholdSlice3Columns();

    const membership = await getUserHousehold(currentUser.id);
    if (!membership) {
      return NextResponse.json({ recipes: [] });
    }

    const rows = await db
      .select({
        id: recipes.id,
        title: recipes.title,
        cuisine: recipes.cuisine,
        status: recipes.status,
        yield: recipes.yield,
        imageUrl: recipes.imageUrl,
        sharedToHouseholdAt: recipes.sharedToHouseholdAt,
        ownerId: recipes.userId,
        ownerName: users.name,
      })
      .from(recipes)
      .innerJoin(users, eq(recipes.userId, users.id))
      .where(householdSharedRecipesWhere(currentUser.id))
      .orderBy(desc(recipes.sharedToHouseholdAt));

    // Context so same-named recipes can be told apart: the owner's book
    // (recipes.book_id, else the first book_recipes link) and the main
    // ingredients. Only for recipes already visible to this member.
    const ids = rows.map((r) => r.id);
    const bookByRecipe = new Map<number, string>();
    const ingredientsByRecipe = new Map<number, string[]>();
    if (ids.length > 0) {
      const [directBooks, linkedBooks, ingredientRows] = await Promise.all([
        db
          .select({ recipeId: recipes.id, title: books.title })
          .from(recipes)
          .innerJoin(books, eq(recipes.bookId, books.id))
          .where(inArray(recipes.id, ids)),
        db
          .select({ recipeId: bookRecipes.recipeId, title: books.title })
          .from(bookRecipes)
          .innerJoin(books, eq(bookRecipes.bookId, books.id))
          .where(inArray(bookRecipes.recipeId, ids))
          .orderBy(asc(bookRecipes.addedAt)),
        db
          .select({ recipeId: ingredients.recipeId, name: ingredients.name })
          .from(ingredients)
          .where(inArray(ingredients.recipeId, ids))
          .orderBy(asc(ingredients.recipeId), asc(ingredients.sortOrder), asc(ingredients.id)),
      ]);
      for (const row of directBooks) bookByRecipe.set(row.recipeId, row.title);
      for (const row of linkedBooks) {
        if (!bookByRecipe.has(row.recipeId)) bookByRecipe.set(row.recipeId, row.title);
      }
      for (const row of ingredientRows) {
        const list = ingredientsByRecipe.get(row.recipeId) ?? [];
        list.push(row.name);
        ingredientsByRecipe.set(row.recipeId, list);
      }
    }

    return NextResponse.json({
      recipes: rows.map((recipe) => ({
        ...recipe,
        isOwner: recipe.ownerId === currentUser.id,
        bookTitle: bookByRecipe.get(recipe.id) ?? null,
        mainIngredients: mainIngredientNames(ingredientsByRecipe.get(recipe.id) ?? []),
      })),
    });
  } catch (error) {
    console.error("GET /api/households/recipes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch household recipes" },
      { status: 500 }
    );
  }
}

// ─── POST /api/households/recipes/share-all ────────────────
// One-time bulk action (confirmed in the UI): shares the owner's whole
// current library of active recipes to the household. Recipes created
// afterwards stay private until individually shared — nothing auto-shares.
export async function POST() {
  try {
    if (!HOUSEHOLDS_ENABLED) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureHouseholdTables();
    await ensureHouseholdSlice3Columns();

    const membership = await getUserHousehold(currentUser.id);
    if (!membership) {
      return NextResponse.json(
        { error: "You need a household to share recipes with" },
        { status: 409 }
      );
    }

    const mine = await db
      .select({ id: recipes.id })
      .from(recipes)
      .where(
        and(eq(recipes.userId, currentUser.id), eq(recipes.status, "active"))
      );

    const now = new Date().toISOString();
    if (mine.length > 0) {
      await db
        .update(recipes)
        .set({
          sharedToHouseholdAt: now,
          sharedToHouseholdBy: currentUser.id,
          updatedAt: now,
        })
        .where(
          and(eq(recipes.userId, currentUser.id), eq(recipes.status, "active"))
        );
    }

    await logHouseholdActivity(
      membership.household.id,
      currentUser.id,
      "shared_all_recipes",
      `${mine.length} recipe${mine.length === 1 ? "" : "s"}`
    );

    return NextResponse.json({ count: mine.length });
  } catch (error) {
    console.error("POST /api/households/recipes/share-all error:", error);
    return NextResponse.json(
      { error: "Failed to share recipes" },
      { status: 500 }
    );
  }
}
