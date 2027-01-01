import { applyToRecipe, normalizeIngredients, normalizeInstructions } from "@/lib/recipe-history";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { recipeAttempts, recipeVersions } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import {
  ensureRecipeAttemptsTable,
  ensureVersionLabelColumn,
} from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessRecipe, canUserEditRecipe } from "@/lib/recipe-access";
import { requestPath, trackUsageEvent } from "@/lib/usage-events";

export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string; attemptId: string }> };

function parseJsonArray(value: string | null | undefined): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cookedAtToUnix(value: string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureRecipeAttemptsTable();
    await ensureVersionLabelColumn();
    const { id, attemptId } = await context.params;
    const recipeId = Number(id);
    const attemptIdNumber = Number(attemptId);

    if (!(await canUserAccessRecipe(currentUser.id, recipeId))) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }

    if (!(await canUserEditRecipe(currentUser.id, recipeId))) {
      return NextResponse.json(
        { error: "You do not have permission to promote attempts for this recipe" },
        { status: 403 }
      );
    }

    const [attempt] = await db
      .select()
      .from(recipeAttempts)
      .where(
        and(
          eq(recipeAttempts.id, attemptIdNumber),
          eq(recipeAttempts.recipeId, recipeId),
          eq(recipeAttempts.userId, currentUser.id)
        )
      )
      .limit(1);

    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.promotedVersionId) {
      return NextResponse.json(
        { error: "Attempt has already been promoted" },
        { status: 409 }
      );
    }

    const body = await request.json().catch(() => ({}));

    const ingredientsSnapshot = parseJsonArray(attempt.ingredientsSnapshot);
    const instructionsSnapshot = parseJsonArray(attempt.instructionsSnapshot);

    let ingredientsData = ingredientsSnapshot;
    let instructionsData = instructionsSnapshot;

    if (ingredientsData.length === 0 || instructionsData.length === 0) {
      const latest = await db
        .select()
        .from(recipeVersions)
        .where(eq(recipeVersions.recipeId, recipeId))
        .orderBy(desc(recipeVersions.versionNumber))
        .limit(1);

      if (ingredientsData.length === 0) {
        ingredientsData = parseJsonArray(latest[0]?.ingredients ?? null);
      }
      if (instructionsData.length === 0) {
        instructionsData = parseJsonArray(latest[0]?.instructions ?? null);
      }
    }

    const cookedDate = attempt.cookedAt
      ? new Date(attempt.cookedAt).toLocaleDateString("en-SG", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Singapore",
        })
      : null;

    // "Keep what I cooked": the attempt's snapshot (with any amounts adjusted
    // while logging) becomes the recipe.
    const { entry: newVersion, changed } = await applyToRecipe(
      recipeId,
      currentUser.id,
      { ingredients: normalizeIngredients(ingredientsData), instructions: normalizeInstructions(instructionsData) },
      {
        captureMethod: "attempt_promotion",
        changeNote:
          typeof body.changeNote === "string" && body.changeNote.trim()
            ? body.changeNote.trim()
            : cookedDate
              ? "Kept what was cooked on " + cookedDate
              : "Kept what was cooked",
        sourceVersionId: attempt.versionId ?? null,
        notes: attempt.notes ?? null,
        closenessNotes: attempt.nextTime ?? null,
        cookingSessionDate: cookedAtToUnix(attempt.cookedAt),
      }
    );

    await db
      .update(recipeAttempts)
      .set({ promotedVersionId: newVersion.id })
      .where(eq(recipeAttempts.id, attempt.id));

    await trackUsageEvent({
      userId: currentUser.id,
      eventName: "attempt_promoted_to_version",
      source: "attempt_history",
      recipeId,
      properties: {
        attempt_id: attempt.id,
        version_id: newVersion.id,
        changed,
        has_next_time: Boolean(attempt.nextTime),
        ingredients_count: ingredientsData.length,
        steps_count: instructionsData.length,
      },
      path: requestPath(request),
    });

    return NextResponse.json(
      {
        ...newVersion,
        ingredients: ingredientsData,
        instructions: instructionsData,
        photos: [],
        activeVersionId: newVersion.id,
        changed,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "POST /api/recipes/[id]/attempts/[attemptId]/promote error:",
      error
    );
    return NextResponse.json(
      { error: "Failed to promote attempt" },
      { status: 500 }
    );
  }
}
