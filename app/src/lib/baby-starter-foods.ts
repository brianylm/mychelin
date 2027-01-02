export const BABY_FOOD_GROUPS = ["iron", "vegetable", "carb", "fruit", "fat", "other"] as const;
// offer = OK to try (Tried once first_tried_at is set), hold_back = Not yet,
// leave_out = Leave out of baby's portion (seasonings the adults add later),
// never = Never. hold_back and leave_out behave the same in the fit rules.
export const BABY_FOOD_STATUSES = ["offer", "hold_back", "leave_out", "never"] as const;
export type BabyFoodGroup = typeof BABY_FOOD_GROUPS[number];
/** Starter seasonings moved from Not yet to Leave out on 2027-01-02 (keys kept). */
export const LEAVE_OUT_STARTER_KEYS = ["hold-salt", "hold-soy-sauce", "hold-oyster-sauce", "hold-fish-sauce", "hold-stock-cubes", "hold-msg", "hold-sugar", "hold-chilli", "hold-cooking-wine"] as const;

export type BabyFoodStatus = typeof BABY_FOOD_STATUSES[number];
export const BABY_FOODS_LIMIT = 300;

export interface BabyStarterFood {
  starterKey: string;
  name: string;
  foodGroup: BabyFoodGroup;
  serveNote: string;
  status: BabyFoodStatus;
  allergen: boolean;
}

function starter(
  starterKey: string, name: string, foodGroup: BabyFoodGroup,
  serveNote: string, allergen = false, status: BabyFoodStatus = "offer",
): BabyStarterFood {
  return { starterKey, name, foodGroup, serveNote, status, allergen };
}

export const BABY_STARTER_FOODS: readonly BabyStarterFood[] = [
  starter("iron-pork-mince", "Pork mince", "iron", "Soft patty or shreds"),
  starter("iron-chicken-thigh", "Chicken thigh", "iron", "Soft patty or shreds"),
  starter("iron-beef", "Beef", "iron", "Soft patty or shreds"),
  starter("iron-egg", "Egg", "iron", "Fully cooked in strips", true),
  starter("iron-salmon", "Salmon", "iron", "Flaked, bones checked", true),
  starter("iron-threadfin", "Threadfin", "iron", "Flaked, bones checked", true),
  starter("iron-cod", "Cod", "iron", "Flaked, bones checked", true),
  starter("iron-tofu", "Tofu", "iron", "Soft patty or shreds", true),
  starter("vegetable-pumpkin", "Pumpkin", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-sweet-potato", "Sweet potato", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-carrot", "Carrot", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-broccoli", "Broccoli", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-cauliflower", "Cauliflower", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-zucchini", "Zucchini", "vegetable", "Steamed or roasted soft"),
  starter("vegetable-tomato", "Tomato", "vegetable", "Steamed or roasted soft; skinned"),
  starter("vegetable-chye-sim", "Chye sim", "vegetable", "Steamed or roasted soft; leaves finely chopped"),
  starter("vegetable-napa-cabbage", "Napa cabbage", "vegetable", "Steamed or roasted soft; leaves finely chopped"),
  starter("carb-thick-porridge", "Thick porridge", "carb", "On a preloaded spoon"),
  starter("carb-soft-rice-balls", "Soft rice balls", "carb", ""),
  starter("carb-potato", "Potato", "carb", ""),
  starter("carb-pasta", "Pasta", "carb", "", true),
  starter("carb-toast-fingers", "Toast fingers", "carb", "", true),
  starter("fruit-banana", "Banana", "fruit", "Spears"),
  starter("fruit-avocado", "Avocado", "fruit", "Spears"),
  starter("fruit-papaya", "Papaya", "fruit", "Spears"),
  starter("fruit-steamed-pear", "Steamed pear", "fruit", "Spears"),
  starter("fruit-mango", "Mango", "fruit", "Spears"),
  starter("fat-avocado", "Avocado", "fat", "Add to vegetables and porridge"),
  starter("fat-cooking-oil", "Cooking oil", "fat", "Add to vegetables and porridge"),
  starter("fat-peanut-butter", "Thin smear of peanut butter", "fat", "Add to vegetables and porridge", true),
  // Status controls Hold back; ungrouped items and seasonings belong to Other.
  starter("hold-salt", "Salt", "other", "", false, "leave_out"),
  starter("hold-soy-sauce", "Soy sauce", "other", "", true, "leave_out"),
  starter("hold-oyster-sauce", "Oyster sauce", "other", "", true, "leave_out"),
  starter("hold-fish-sauce", "Fish sauce", "other", "", true, "leave_out"),
  starter("hold-stock-cubes", "Stock cubes", "other", "", false, "leave_out"),
  starter("hold-msg", "MSG", "other", "", false, "leave_out"),
  starter("hold-sugar", "Sugar", "other", "", false, "leave_out"),
  starter("hold-honey", "Honey", "other", "", false, "hold_back"),
  starter("hold-chilli", "Chilli", "other", "", false, "leave_out"),
  starter("hold-cooking-wine", "Cooking wine", "other", "", false, "leave_out"),
  starter("hold-whole-nuts", "Whole nuts", "fat", "", true, "hold_back"),
  starter("hold-whole-round-foods", "Whole round foods", "other", "", false, "hold_back"),
  starter("hold-runny-egg", "Runny egg", "iron", "", true, "hold_back"),
  starter("hold-century-egg", "Century egg", "iron", "", true, "hold_back"),
  starter("hold-processed-meat", "Processed meat", "iron", "", false, "hold_back"),
  starter("hold-fish-paste", "Fish paste", "iron", "", true, "hold_back"),
];

export function isBabyFoodGroup(value: unknown): value is BabyFoodGroup {
  return typeof value === "string" && (BABY_FOOD_GROUPS as readonly string[]).includes(value);
}

export function isBabyFoodStatus(value: unknown): value is BabyFoodStatus {
  return typeof value === "string" && (BABY_FOOD_STATUSES as readonly string[]).includes(value);
}

export function isValidBirthMonth(value: unknown, now = new Date()): value is string {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  const [year, month] = value.split("-").map(Number);
  const elapsed = now.getUTCFullYear() * 12 + now.getUTCMonth() - (year * 12 + month - 1);
  return elapsed >= 0 && elapsed <= 36;
}

export function missingBabyStarterFoods(foods: readonly { starterKey: string | null }[]): BabyStarterFood[] {
  const keys = new Set(foods.map((food) => food.starterKey));
  return BABY_STARTER_FOODS.filter((food) => !keys.has(food.starterKey));
}

export function isInputObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export interface BabyFoodInput {
  name: string;
  foodGroup: BabyFoodGroup;
  serveNote: string;
  status: BabyFoodStatus;
  note: string;
  allergen: boolean;
  firstTriedAt: string | null;
}

// A first-tried date is a calendar date, not a timestamp.
function isFirstTriedDate(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateBabyFoodInput(raw: unknown, partial = false):
  { data: Partial<BabyFoodInput>; error?: never } | { error: string; data?: never } {
  if (!isInputObject(raw)) return { error: "Expected a JSON object" };
  const data: Partial<BabyFoodInput> = {};
  for (const key of ["name", "serveNote", "note"] as const) {
    if (raw[key] === undefined) continue;
    if (typeof raw[key] !== "string") return { error: `${key} must be text` };
    const text = raw[key].trim();
    if ((key === "name" && !text) || text.length > (key === "name" ? 80 : 300)) {
      return { error: `${key} must be ${key === "name" ? "1–80" : "0–300"} characters` };
    }
    data[key] = text;
  }
  if (raw.foodGroup !== undefined) {
    const group = typeof raw.foodGroup === "string" ? raw.foodGroup.trim() : raw.foodGroup;
    if (!isBabyFoodGroup(group)) return { error: "Invalid foodGroup" };
    data.foodGroup = group;
  }
  if (raw.status !== undefined) {
    const status = typeof raw.status === "string" ? raw.status.trim() : raw.status;
    if (!isBabyFoodStatus(status)) return { error: "Invalid status" };
    data.status = status;
  }
  if (raw.allergen !== undefined) {
    if (typeof raw.allergen !== "boolean") return { error: "allergen must be boolean" };
    data.allergen = raw.allergen;
  }
  if (raw.firstTriedAt !== undefined) {
    const date = typeof raw.firstTriedAt === "string" ? raw.firstTriedAt.trim() : raw.firstTriedAt;
    if (!isFirstTriedDate(date)) return { error: "firstTriedAt must be YYYY-MM-DD or null" };
    data.firstTriedAt = date;
  }
  if (!partial && (!data.name || !data.foodGroup)) return { error: "name and foodGroup are required" };
  if (partial && Object.keys(data).length === 0) return { error: "No fields provided to update" };
  return { data };
}
