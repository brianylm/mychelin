import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { babyFoods } from "@/db/schema";
import { ensureBabyFoodsTables } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { resolveBabyProfile } from "@/lib/baby-access";
import { validateBabyFoodInput } from "@/lib/baby-starter-foods";

export const runtime = "edge";
export const preferredRegion = "hnd1";
type RouteContext = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

async function accessibleFood(userId: number, context: RouteContext) {
  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const [food] = await db.select().from(babyFoods).where(eq(babyFoods.id, id)).limit(1);
  if (!food || !await resolveBabyProfile(userId, food.babyProfileId)) return null;
  return food;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const food = await accessibleFood(user.id, context);
    if (!food) return notFound();
    const parsed = validateBabyFoodInput(await request.json().catch(() => null), true);
    if (parsed.error !== undefined) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const [updated] = await db.update(babyFoods).set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(and(eq(babyFoods.id, food.id), eq(babyFoods.babyProfileId, food.babyProfileId))).returning();
    return updated ? NextResponse.json(updated) : notFound();
  } catch {
    return NextResponse.json({ error: "Failed to update food" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const food = await accessibleFood(user.id, context);
    if (!food) return notFound();
    await db.delete(babyFoods).where(and(eq(babyFoods.id, food.id), eq(babyFoods.babyProfileId, food.babyProfileId)));
    return NextResponse.json({ message: "Food deleted" });
  } catch {
    return NextResponse.json({ error: "Failed to delete food" }, { status: 500 });
  }
}
