import { NextResponse } from "next/server";
import { ensureBabyFoodsTables } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { resolveBabyProfile } from "@/lib/baby-access";
import { BABY_STARTER_FOODS, missingBabyStarterFoods } from "@/lib/baby-starter-foods";
import { insertBabyFoods, listBabyFoods } from "@/lib/baby-foods-store";

export const runtime = "edge";
export const preferredRegion = "hnd1";

export async function POST() {
  if (!BABY_FOODS_ENABLED) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const missing = missingBabyStarterFoods(await listBabyFoods(profile.id));
    if (missing.length === 0) return NextResponse.json({ added: 0, foods: await listBabyFoods(profile.id) });
    const added = await insertBabyFoods(profile.id, missing.map((food) => ({ ...food, source: "starter",
      sortOrder: BABY_STARTER_FOODS.findIndex((starter) => starter.starterKey === food.starterKey) })));
    const foods = await listBabyFoods(profile.id);
    if (added.length === 0 && missingBabyStarterFoods(foods).length > 0) {
      return NextResponse.json({ error: "Restoring starter items would exceed 300 items" }, { status: 409 });
    }
    return NextResponse.json({ added: added.length, foods });
  } catch {
    return NextResponse.json({ error: "Failed to restore starter foods" }, { status: 500 });
  }
}
