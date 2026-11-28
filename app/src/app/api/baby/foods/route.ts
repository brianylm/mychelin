import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { babyFoods } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { ensureBabyFoodsTables } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { resolveBabyProfile } from "@/lib/baby-access";
import { validateBabyFoodInput } from "@/lib/baby-starter-foods";
import { insertBabyFoods, listBabyFoods } from "@/lib/baby-foods-store";

export const runtime = "edge";
export const preferredRegion = "hnd1";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

export async function GET() {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return notFound();
    return NextResponse.json({ foods: await listBabyFoods(profile.id) });
  } catch {
    return NextResponse.json({ error: "Failed to load foods" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return notFound();
    const parsed = validateBabyFoodInput(await request.json().catch(() => null));
    if (parsed.error !== undefined) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { data } = parsed;
    // Validation guarantees these required fields for a new item.
    if (!data.name || !data.foodGroup) return NextResponse.json({ error: "name and foodGroup are required" }, { status: 400 });
    const [{ nextOrder }] = await db.select({ nextOrder: sql<number>`coalesce(max(${babyFoods.sortOrder}), -1) + 1` })
      .from(babyFoods).where(eq(babyFoods.babyProfileId, profile.id));
    const [food] = await insertBabyFoods(profile.id, [{ ...data, name: data.name, foodGroup: data.foodGroup,
      source: "custom", starterKey: null, sortOrder: Number(nextOrder) }]);
    if (!food) return NextResponse.json({ error: "A list can contain at most 300 items" }, { status: 409 });
    return NextResponse.json(food, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add food" }, { status: 500 });
  }
}
