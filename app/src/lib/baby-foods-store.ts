import { sql, type SQL, eq } from "drizzle-orm";
import { db } from "@/db";
import { babyFoods } from "@/db/schema";
import { BABY_FOODS_LIMIT, type BabyFoodInput } from "@/lib/baby-starter-foods";

type FoodToInsert = Partial<BabyFoodInput> & Pick<BabyFoodInput, "name" | "foodGroup"> & {
  source: "starter" | "custom";
  starterKey: string | null;
  sortOrder: number;
};

export function listBabyFoods(profileId: number) {
  return db.select().from(babyFoods).where(eq(babyFoods.babyProfileId, profileId))
    .orderBy(babyFoods.sortOrder, babyFoods.id);
}

// One statement checks keys and capacity and inserts all missing candidates.
// This keeps restore additive and the cap atomic even with concurrent edits.
// The SELECT order mirrors every column in babyFoods, including its auto id.
export function insertBabyFoods(profileId: number | SQL, foods: readonly FoodToInsert[]) {
  if (foods.length === 0) throw new Error("No foods to insert");
  const now = new Date().toISOString();
  const values = foods.map((food) => sql`(
    ${food.name}, ${food.foodGroup}, ${food.serveNote ?? ""}, ${food.status ?? "offer"},
    ${food.note ?? ""}, ${food.allergen ? 1 : 0}, ${food.firstTriedAt ?? null},
    ${food.source}, ${food.starterKey}, ${food.sortOrder}
  )`);
  return db.insert(babyFoods).select(sql`
    WITH candidates(name, food_group, serve_note, status, note, allergen,
      first_tried_at, source, starter_key, sort_order) AS (VALUES ${sql.join(values, sql`, `)}),
    missing AS (
      SELECT * FROM candidates c WHERE NOT EXISTS (
        SELECT 1 FROM baby_foods f
        WHERE f.baby_profile_id = ${profileId} AND f.starter_key = c.starter_key
      )
    )
    SELECT NULL, ${profileId}, name, food_group, serve_note, status, note, allergen,
      first_tried_at, source, starter_key, sort_order, ${now}, ${now}
    FROM missing
    WHERE EXISTS (SELECT 1 FROM baby_profiles WHERE id = ${profileId})
      AND (SELECT count(*) FROM baby_foods WHERE baby_profile_id = ${profileId})
        + (SELECT count(*) FROM missing) <= ${BABY_FOODS_LIMIT}
  `).returning();
}
