import { applyToRecipe, snapshotFromVersion } from "@/lib/recipe-history";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { recipeVersions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessRecipe, canUserEditRecipe } from "@/lib/recipe-access";

export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string; versionId: string }> };

// ─── POST /api/recipes/:id/versions/:versionId/rollback ────
export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, versionId } = await context.params;
    const recipeId = Number(id);
    const verId = Number(versionId);

    if (!(await canUserAccessRecipe(currentUser.id, recipeId))) {
      return NextResponse.json(
        { error: "Version not found" },
        { status: 404 }
      );
    }

    if (!(await canUserEditRecipe(currentUser.id, recipeId))) {
      return NextResponse.json(
        { error: "You do not have permission to restore this recipe" },
        { status: 403 }
      );
    }

    // Verify version belongs to recipe
    const version = await db.query.recipeVersions.findFirst({
      where: eq(recipeVersions.id, verId),
    });

    if (!version || version.recipeId !== recipeId) {
      return NextResponse.json(
        { error: "Version not found" },
        { status: 404 }
      );
    }

    // Restore: this History entry's recipe becomes the current recipe. The
    // recipe it replaces stays in History.
    const when = new Date(version.createdAt).toLocaleDateString("en-SG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Singapore",
    });
    const { entry, changed } = await applyToRecipe(recipeId, currentUser.id, snapshotFromVersion(version), {
      captureMethod: "restore",
      changeNote: "Restored the recipe from " + when,
      sourceVersionId: version.id,
    });

    return NextResponse.json({
      message: changed ? "Restored the recipe from " + when : "This is already the current recipe",
      activeVersionId: entry.id,
      changed,
    });
  } catch (error) {
    console.error("POST rollback error:", error);
    return NextResponse.json(
      { error: "Failed to restore this recipe" },
      { status: 500 }
    );
  }
}
