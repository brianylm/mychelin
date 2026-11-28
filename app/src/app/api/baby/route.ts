import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { babyProfiles, babyFoods, type BabyProfile } from "@/db/schema";
import { ensureBabyFoodsTables } from "@/db/ensure-schema";
import { getCurrentUser } from "@/lib/auth";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { resolveBabyProfile } from "@/lib/baby-access";
import { getUserHousehold } from "@/lib/households";
import { BABY_STARTER_FOODS, isInputObject, isValidBirthMonth } from "@/lib/baby-starter-foods";
import { insertBabyFoods, listBabyFoods } from "@/lib/baby-foods-store";

export const runtime = "edge";
export const preferredRegion = "hnd1";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });
const failed = () => NextResponse.json({ error: "Baby data request failed" }, { status: 500 });

export async function GET() {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    return NextResponse.json({ profile, foods: profile ? await listBabyFoods(profile.id) : [] });
  } catch {
    return failed();
  }
}

async function reEnable(profile: BabyProfile) {
  const [updated] = await db.update(babyProfiles)
    .set({ enabled: true, updatedAt: new Date().toISOString() })
    .where(eq(babyProfiles.id, profile.id)).returning();
  return NextResponse.json({ profile: updated, foods: await listBabyFoods(profile.id) });
}

export async function POST(request: NextRequest) {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const body: unknown = await request.json().catch(() => null);
    if (!isInputObject(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
    const birthMonth = typeof body.birthMonth === "string" ? body.birthMonth.trim() : body.birthMonth;
    if (!isValidBirthMonth(birthMonth)) {
      return NextResponse.json({ error: "birthMonth must be YYYY-MM within the past 36 months" }, { status: 400 });
    }
    const existing = await resolveBabyProfile(user.id);
    if (existing) return reEnable(existing);
    const membership = await getUserHousehold(user.id);
    try {
      // The profile and all starter rows commit together. Resolve the new id
      // by its unique owner inside this same batch, without last_insert_rowid.
      const [[profile], foods] = await db.batch([
        db.insert(babyProfiles).values({ userId: user.id,
          householdId: membership?.household.id ?? null, birthMonth, enabled: true }).returning(),
        insertBabyFoods(sql`(SELECT id FROM baby_profiles WHERE user_id = ${user.id})`,
          BABY_STARTER_FOODS.map((food, sortOrder) => ({ ...food, source: "starter", sortOrder }))),
      ]);
      return NextResponse.json({ profile, foods }, { status: 201 });
    } catch (error) {
      // A concurrent opt-in may have won the unique owner insert.
      const concurrent = await resolveBabyProfile(user.id);
      if (concurrent) return reEnable(concurrent);
      throw error;
    }
  } catch {
    return failed();
  }
}

export async function PATCH(request: NextRequest) {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return notFound();
    const body: unknown = await request.json().catch(() => null);
    if (!isInputObject(body)) return NextResponse.json({ error: "Expected a JSON object" }, { status: 400 });
    const update: Partial<typeof babyProfiles.$inferInsert> = {};
    if (body.birthMonth !== undefined) {
      const month = typeof body.birthMonth === "string" ? body.birthMonth.trim() : body.birthMonth;
      if (!isValidBirthMonth(month)) {
        return NextResponse.json({ error: "Invalid birthMonth" }, { status: 400 });
      }
      update.birthMonth = month;
    }
    if (body.enabled !== undefined) {
      if (typeof body.enabled !== "boolean") return NextResponse.json({ error: "enabled must be boolean" }, { status: 400 });
      update.enabled = body.enabled;
    }
    if (Object.keys(update).length === 0) return NextResponse.json({ error: "No fields provided to update" }, { status: 400 });
    update.updatedAt = new Date().toISOString();
    const [updated] = await db.update(babyProfiles).set(update).where(eq(babyProfiles.id, profile.id)).returning();
    return NextResponse.json({ profile: updated });
  } catch {
    return failed();
  }
}

export async function DELETE() {
  if (!BABY_FOODS_ENABLED) return notFound();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    await ensureBabyFoodsTables();
    const profile = await resolveBabyProfile(user.id);
    if (!profile) return notFound();
    // Explicit child delete also works on connections without FK enforcement.
    await db.batch([
      db.delete(babyFoods).where(eq(babyFoods.babyProfileId, profile.id)),
      db.delete(babyProfiles).where(eq(babyProfiles.id, profile.id)),
    ]);
    return NextResponse.json({ message: "Baby data deleted" });
  } catch {
    return failed();
  }
}
