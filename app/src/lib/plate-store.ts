import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { recipePlates } from "@/db/schema";
import { ensureRecipePlatesTable } from "@/db/ensure-schema";
import { clampFraming, isDishShape, normalizePlateId, type DishPlate } from "@/lib/plates";

// Saved plates for many recipes. Recipes without one are simply absent; the
// client then draws a default plate. Decoration must never break the
// library, so a read failure returns nothing instead of throwing.
export async function platesForRecipes(recipeIds: readonly number[]): Promise<Map<number, DishPlate>> {
  const result = new Map<number, DishPlate>();
  const ids = [...new Set(recipeIds)].filter((id) => Number.isInteger(id));
  if (ids.length === 0) return result;
  try {
    await ensureRecipePlatesTable();
    for (const row of await db.select().from(recipePlates).where(inArray(recipePlates.recipeId, ids))) {
      const plate = normalizePlateId(row.plate);
      if (!plate) continue;
      result.set(row.recipeId, {
        plate,
        photoUrl: row.photoUrl,
        shape: isDishShape(row.shape) ? row.shape : null,
        ...clampFraming(row),
      });
    }
  } catch (error) {
    console.error("platesForRecipes failed:", error instanceof Error ? error.message : error);
  }
  return result;
}

export async function saveRecipePlate(recipeId: number, plate: DishPlate): Promise<void> {
  await ensureRecipePlatesTable();
  const values = {
    plate: plate.plate,
    photoUrl: plate.photoUrl,
    shape: isDishShape(plate.shape) && plate.shape !== "circle" ? plate.shape : null,
    ...clampFraming(plate),
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(recipePlates)
    .values({ recipeId, ...values })
    .onConflictDoUpdate({ target: recipePlates.recipeId, set: values });
}
