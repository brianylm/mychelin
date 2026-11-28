import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { babyProfiles, householdMembers, type BabyProfile } from "@/db/schema";
import { ensureHouseholdTables } from "@/db/ensure-schema";
import { HOUSEHOLDS_ENABLED } from "@/lib/feature-flags";
import { getUserHousehold, isHouseholdMember } from "@/lib/households";

export function canAccessBabyProfile(
  userId: number, ownerId: number, householdsEnabled: boolean,
  viewerHouseholdId: number | null, ownerIsMember: boolean,
): boolean {
  return userId === ownerId || (householdsEnabled && viewerHouseholdId !== null && ownerIsMember);
}

// Own profile wins. Otherwise use the oldest profile owned by a current
// member of the user's first live household, matching household resolution.
// Stored household_id alone never grants access after a member leaves.
export async function resolveBabyProfile(userId: number, profileId?: number): Promise<BabyProfile | null> {
  const [own] = await db.select().from(babyProfiles).where(and(
    eq(babyProfiles.userId, userId),
    profileId === undefined ? undefined : eq(babyProfiles.id, profileId),
  )).limit(1);
  if (own) return own;
  if (!HOUSEHOLDS_ENABLED) return null;
  await ensureHouseholdTables();
  const membership = await getUserHousehold(userId);
  if (!membership) return null;
  const householdId = membership.household.id;
  const [row] = await db.select({ profile: babyProfiles }).from(babyProfiles)
    .innerJoin(householdMembers, eq(householdMembers.userId, babyProfiles.userId))
    .where(and(
      eq(householdMembers.householdId, householdId),
      profileId === undefined ? undefined : eq(babyProfiles.id, profileId),
    )).orderBy(babyProfiles.id).limit(1);
  if (!row) return null;
  return canAccessBabyProfile(userId, row.profile.userId, HOUSEHOLDS_ENABLED,
    householdId, await isHouseholdMember(row.profile.userId, householdId)) ? row.profile : null;
}
