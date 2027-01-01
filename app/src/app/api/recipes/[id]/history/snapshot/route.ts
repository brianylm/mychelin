import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canUserAccessRecipe, canUserEditRecipe } from "@/lib/recipe-access";
import { ensureVersionLabelColumn } from "@/db/ensure-schema";
import { recordCurrentRecipe } from "@/lib/recipe-history";

export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string }> };

// POST /api/recipes/<id>/history/snapshot
// Saves the recipe as it is now to History, unless History already holds it.
// The recipe screen calls this when the owner leaves edit mode.
export async function POST(_request: Request, context: RouteContext) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await context.params;
    const recipeId = Number(id);
    if (!Number.isInteger(recipeId) || !(await canUserAccessRecipe(currentUser.id, recipeId))) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }
    if (!(await canUserEditRecipe(currentUser.id, recipeId))) {
      return NextResponse.json({ error: "You do not have permission to edit this recipe" }, { status: 403 });
    }
    await ensureVersionLabelColumn();
    const { entry, created } = await recordCurrentRecipe(recipeId, currentUser.id, "Edited");
    return NextResponse.json({ activeVersionId: entry.id, created });
  } catch (error) {
    console.error("POST /api/recipes/[id]/history/snapshot error:", error);
    return NextResponse.json({ error: "Failed to save history" }, { status: 500 });
  }
}
