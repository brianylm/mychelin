import { applyToRecipe, normalizeIngredients, normalizeInstructions } from "@/lib/recipe-history";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { recipeAttempts, recipeVersions, recipes } from "@/db/schema";
import { and, desc, eq, inArray, max } from "drizzle-orm";
import { ensureRecipeAttemptDishRatingColumn, ensureRecipeAttemptsTable, ensureVersionLabelColumn } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessRecipe, canUserEditRecipe } from "@/lib/recipe-access";
import { buildLineageSql } from "@/lib/recipe-lineage";
import { requestPath, trackUsageEvent } from "@/lib/usage-events";

export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string }> };

function normalizeRating(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const rating = Number(value);
  if (!Number.isFinite(rating)) return null;
  const rounded = Math.round(rating * 2) / 2;
  if (rounded < 0.5 || rounded > 5) return null;
  return rounded;
}

// ─── GET /api/recipes/:id/versions ─────────────────────────
// Returns the full fork tree's versions so the timeline can show the
// whole lineage — not just direct ancestors, but siblings and cousins
// spawned from the same root. The lineage walk is a single recursive
// CTE (see @/lib/recipe-lineage); it used to be a JS loop costing 2+
// Turso round trips per ancestor hop.
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const startRecipeId = Number(id);
    const userId = currentUser.id;

    // Fire the access check, the lineage walk, and the active-version
    // lookup in parallel — each is an independent Turso round trip.
    const [canAccess, lineageRows, recipe] = await Promise.all([
      canUserAccessRecipe(userId, startRecipeId),
      db.all<{ id: number }>(buildLineageSql(startRecipeId, userId)),
      db.query.recipes.findFirst({
        where: eq(recipes.id, startRecipeId),
        columns: { activeVersionId: true },
      }),
    ]);

    if (!canAccess) {
      return NextResponse.json(
        { error: "Recipe not found" },
        { status: 404 }
      );
    }

    const recipeIds = lineageRows.map((row) => row.id);

    const versions = recipeIds.length
      ? await db
          .select()
          .from(recipeVersions)
          .where(inArray(recipeVersions.recipeId, recipeIds))
          .orderBy(desc(recipeVersions.createdAt))
      : [];

    // Parse JSON fields
    const parsed = versions.map((v) => ({
      ...v,
      ingredients: v.ingredients ? JSON.parse(v.ingredients as string) : [],
      instructions: v.instructions ? JSON.parse(v.instructions as string) : [],
      photos: v.photos ? JSON.parse(v.photos as string) : [],
    }));

    return NextResponse.json({
      versions: parsed,
      activeVersionId: recipe?.activeVersionId ?? null,
    });
  } catch (error) {
    console.error("GET /api/recipes/[id]/versions error:", error);
    return NextResponse.json(
      { error: "Failed to fetch versions" },
      { status: 500 }
    );
  }
}

// ─── POST /api/recipes/:id/versions ────────────────────────
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureVersionLabelColumn();
    const { id } = await context.params;
    const recipeId = Number(id);

    if (!(await canUserAccessRecipe(currentUser.id, recipeId))) {
      return NextResponse.json(
        { error: "Recipe not found" },
        { status: 404 }
      );
    }

    if (!(await canUserEditRecipe(currentUser.id, recipeId))) {
      return NextResponse.json(
        { error: "You do not have permission to edit this recipe versions" },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      baseVersionId,
      captureMethod = "manual",
      ingredients: newIngredients,
      instructions: newInstructions,
      notes,
      changeNote,
      closenessRating,
      closenessNotes,
      cookingSessionDate,
      photos,
      setActive = false,
      createAttempt = false,
      attemptNotes,
      attemptChangeNotes,
      attemptCookedAt,
      attemptRating,
      attemptDishRating,
    } = body;

    const normalizedAttemptRating = normalizeRating(attemptRating);
    const normalizedAttemptDishRating = normalizeRating(attemptDishRating);

    if (createAttempt && attemptRating !== undefined && attemptRating !== null && normalizedAttemptRating === null) {
      return NextResponse.json(
        { error: "attemptRating must be a half-star value from 0.5 to 5" },
        { status: 400 }
      );
    }

    if (createAttempt && attemptDishRating !== undefined && attemptDishRating !== null && normalizedAttemptDishRating === null) {
      return NextResponse.json(
        { error: "attemptDishRating must be a half-star value from 0.5 to 5" },
        { status: 400 }
      );
    }

    if (createAttempt) {
      await ensureRecipeAttemptsTable();
      await ensureRecipeAttemptDishRatingColumn();
    }

    // Get next version number
    const maxResult = await db
      .select({ maxVer: max(recipeVersions.versionNumber) })
      .from(recipeVersions)
      .where(eq(recipeVersions.recipeId, recipeId));

    const nextVersion = (maxResult[0]?.maxVer ?? 0) + 1;

    // Resolve ingredients/instructions from base version if not provided
    let ingredientsData = newIngredients;
    let instructionsData = newInstructions;

    if (baseVersionId && (!newIngredients || !newInstructions)) {
      const baseVersion = await db.query.recipeVersions.findFirst({
        where: and(
          eq(recipeVersions.id, Number(baseVersionId)),
          eq(recipeVersions.recipeId, recipeId)
        ),
      });
      if (baseVersion) {
        if (!newIngredients) {
          ingredientsData = baseVersion.ingredients
            ? JSON.parse(baseVersion.ingredients as string)
            : [];
        }
        if (!newInstructions) {
          instructionsData = baseVersion.instructions
            ? JSON.parse(baseVersion.instructions as string)
            : [];
        }
      }
    } else if (!newIngredients || !newInstructions) {
      // Fork from latest version
      const latest = await db
        .select()
        .from(recipeVersions)
        .where(eq(recipeVersions.recipeId, recipeId))
        .orderBy(desc(recipeVersions.versionNumber))
        .limit(1);

      if (latest[0]) {
        if (!newIngredients) {
          ingredientsData = latest[0].ingredients
            ? JSON.parse(latest[0].ingredients as string)
            : [];
        }
        if (!newInstructions) {
          instructionsData = latest[0].instructions
            ? JSON.parse(latest[0].instructions as string)
            : [];
        }
      }
    }

    // setActive means "make this the recipe": the rows change and the old
    // recipe stays in History. Without it, only a History entry is added.
    let newVersion: typeof recipeVersions.$inferSelect;
    if (setActive) {
      ({ entry: newVersion } = await applyToRecipe(
        recipeId,
        currentUser.id,
        { ingredients: normalizeIngredients(ingredientsData), instructions: normalizeInstructions(instructionsData) },
        {
          captureMethod,
          changeNote: typeof changeNote === "string" && changeNote.trim() ? changeNote.trim() : "Changed the recipe",
          sourceVersionId: baseVersionId ? Number(baseVersionId) : null,
          notes: notes ?? null,
          closenessNotes: closenessNotes ?? null,
          cookingSessionDate: cookingSessionDate ?? null,
        }
      ));
    } else {
      [newVersion] = await db
        .insert(recipeVersions)
        .values({
          recipeId,
          versionNumber: nextVersion,
          versionLabel: String(nextVersion),
          sourceVersionId: baseVersionId ? Number(baseVersionId) : null,
          captureMethod,
          ingredients: ingredientsData ? JSON.stringify(ingredientsData) : null,
          instructions: instructionsData ? JSON.stringify(instructionsData) : null,
          notes: notes ?? null,
          changeNote: changeNote ?? null,
          closenessRating: closenessRating ?? null,
          closenessNotes: closenessNotes ?? null,
          cookingSessionDate: cookingSessionDate ?? null,
          photos: photos ? JSON.stringify(photos) : null,
        })
        .returning();
    }

    let createdAttempt: typeof recipeAttempts.$inferSelect | null = null;
    if (createAttempt) {
      const now = new Date().toISOString();
      const notes = typeof attemptNotes === "string" && attemptNotes.trim()
        ? attemptNotes.trim()
        : null;
      const changeNotes = Array.isArray(attemptChangeNotes)
        ? attemptChangeNotes.filter((note) => typeof note === "string" && note.trim()).map((note) => note.trim())
        : [];
      const cookedAt = typeof attemptCookedAt === "string" && attemptCookedAt.trim()
        ? attemptCookedAt
        : now;

      const [attempt] = await db
        .insert(recipeAttempts)
        .values({
          recipeId,
          versionId: newVersion.id,
          promotedVersionId: newVersion.id,
          userId: currentUser.id,
          cookedAt,
          rating: normalizedAttemptRating,
          dishRating: normalizedAttemptDishRating,
          notes,
          changeNotes: changeNotes.length ? JSON.stringify(changeNotes) : null,
          ingredientsSnapshot: ingredientsData ? JSON.stringify(ingredientsData) : null,
          instructionsSnapshot: instructionsData ? JSON.stringify(instructionsData) : null,
          createdAt: now,
        })
        .returning();

      createdAttempt = attempt;

      await trackUsageEvent({
        userId: currentUser.id,
        eventName: "cook_attempt_created",
        source: "log_cook",
        recipeId,
        properties: {
          version_id: newVersion.id,
          has_rating: normalizedAttemptRating !== null,
          rating: normalizedAttemptRating ?? null,
          has_dish_rating: normalizedAttemptDishRating !== null,
          change_notes_count: changeNotes.length,
          ingredients_count: Array.isArray(ingredientsData) ? ingredientsData.length : 0,
          steps_count: Array.isArray(instructionsData) ? instructionsData.length : 0,
          created_version: true,
        },
        path: requestPath(request),
      });
    }

    return NextResponse.json({
      ...newVersion,
      ingredients: ingredientsData ?? [],
      instructions: instructionsData ?? [],
      photos: photos ?? [],
      createdAttempt,
    }, { status: 201 });
  } catch (error) {
    console.error("POST /api/recipes/[id]/versions error:", error);
    return NextResponse.json(
      { error: "Failed to create version" },
      { status: 500 }
    );
  }
}
