import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canUserEditRecipe } from "@/lib/recipe-access";
import { clampFraming, isDishShape, isPlateId, type DishPlate } from "@/lib/plates";
import { saveRecipePlate } from "@/lib/plate-store";

export const preferredRegion = "hnd1";

type RouteContext = { params: Promise<{ id: string }> };

// PUT /api/recipes/[id]/plate  { plate, shape?, offsetX?, offsetY?, zoom? }
// Owner/editor only. Framing is tied to the recipe's current cover photo.
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const recipeId = Number((await context.params).id);
    if (!Number.isInteger(recipeId) || !(await canUserEditRecipe(user.id, recipeId))) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!isPlateId(body?.plate)) {
      return NextResponse.json({ error: "Choose one of the plates" }, { status: 400 });
    }
    const [recipe] = await db
      .select({ imageUrl: recipes.imageUrl })
      .from(recipes)
      .where(eq(recipes.id, recipeId))
      .limit(1);
    if (body.shape !== undefined && body.shape !== null && !isDishShape(body.shape)) {
      return NextResponse.json({ error: "Choose one of the shapes" }, { status: 400 });
    }
    const saved: DishPlate = {
      plate: body.plate,
      photoUrl: recipe?.imageUrl ?? null,
      shape: isDishShape(body.shape) ? body.shape : null,
      ...clampFraming({
        offsetX: Number(body.offsetX ?? 0),
        offsetY: Number(body.offsetY ?? 0),
        zoom: Number(body.zoom ?? 1),
      }),
    };
    await saveRecipePlate(recipeId, saved);
    return NextResponse.json(saved);
  } catch (error) {
    console.error("PUT /api/recipes/[id]/plate error:", error);
    return NextResponse.json({ error: "Failed to save the plate" }, { status: 500 });
  }
}
