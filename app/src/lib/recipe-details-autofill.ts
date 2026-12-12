// Fills the Library info fields (summary, dish style, prep, cook, yield)
// so nobody has to type them. Free-tier Gemini drafts them from the recipe;
// a local pass reads step timings and main ingredients when AI is
// unavailable or leaves gaps. Only empty fields are ever written.
import { CUISINE_VALUES } from "@/lib/cuisine-options";
import { mainIngredientNames } from "@/lib/recipe-context";

export type DetailField = "description" | "cuisine" | "prepTime" | "cookTime" | "yield";
export const DETAIL_FIELDS: readonly DetailField[] = [
  "description",
  "cuisine",
  "prepTime",
  "cookTime",
  "yield",
];

export interface DetailSuggestions {
  description?: string;
  cuisine?: string;
  prepTime?: number;
  cookTime?: number;
  yield?: string;
}

export interface RecipeForAutofill {
  title: string;
  ingredients: Array<{ name: string; quantityText?: string | null; quantity?: number | null; unit?: string | null }>;
  instructions: string[];
}

const MAX_SUMMARY = 140;
const MAX_MINUTES = 24 * 60;

// ─── Local pass ─────────────────────────────────────────────

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  "forty-five": 45,
  half: 0.5,
};

function toNumber(raw: string): number | null {
  const lower = raw.toLowerCase();
  if (lower in NUMBER_WORDS) return NUMBER_WORDS[lower];
  const n = Number(lower);
  return Number.isFinite(n) ? n : null;
}

/**
 * Minutes of active cooking time read from step text: "simmer 30 min",
 * "boil for 1 hour", "20-25 minutes" (upper bound), "1 hr 30 min".
 * Soaking/marinating/resting overnight is prep, not cook time, and skipped.
 */
export function minutesInStep(step: string): number {
  const text = step.toLowerCase();
  if (/\b(overnight|soak|marinat|rest|chill|refrigerat|freez)/.test(text)) return 0;
  let total = 0;
  const re =
    /\b(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|ten|fifteen|twenty|thirty|forty|forty-five|half)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(?:an\s+)?(hours?|hrs?|h\b|minutes?|mins?|m\b)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const low = toNumber(match[1]);
    const high = match[2] ? toNumber(match[2]) : null;
    const value = high ?? low;
    if (value == null) continue;
    const unit = match[3];
    total += unit.startsWith("h") ? value * 60 : value;
  }
  return Math.round(total);
}

export function localSuggestions(recipe: RecipeForAutofill): DetailSuggestions {
  const out: DetailSuggestions = {};
  const cook = recipe.instructions.reduce((sum, step) => sum + minutesInStep(step), 0);
  if (cook > 0 && cook <= MAX_MINUTES) out.cookTime = cook;

  const main = mainIngredientNames(recipe.ingredients.map((i) => i.name));
  if (main.length > 0) {
    const list =
      main.length === 1
        ? main[0]
        : `${main.slice(0, -1).join(", ")} and ${main[main.length - 1]}`;
    out.description = `${list.charAt(0).toUpperCase()}${list.slice(1).toLowerCase()}.`;
  }
  return out;
}

// ─── AI pass ────────────────────────────────────────────────

export function buildAutofillPrompt(recipe: RecipeForAutofill): string {
  const ingredients = recipe.ingredients
    .slice(0, 40)
    .map((i) => {
      const qty = i.quantityText ?? (i.quantity != null ? `${i.quantity}${i.unit ? ` ${i.unit}` : ""}` : "");
      return `- ${qty ? `${qty} ` : ""}${i.name}`;
    })
    .join("\n");
  const steps = recipe.instructions
    .slice(0, 30)
    .map((s, i) => `${i + 1}. ${s.slice(0, 400)}`)
    .join("\n");
  return `You fill in library metadata for a home recipe app in Singapore.

Recipe title: ${recipe.title.slice(0, 200)}
Ingredients:
${ingredients || "(none)"}
Steps:
${steps || "(none)"}

Return JSON only, with these keys:
- "summary": one plain sentence under 100 characters naming the dish's main ingredients and cooking method, so it can be told apart from similarly named dishes. No marketing words (no "delicious", "perfect", "classic"). No family claims.
- "cuisine": exactly one of ${JSON.stringify(CUISINE_VALUES)}, or "" if unsure.
- "prepMinutes": integer minutes of hands-on prep before cooking, or null if unclear.
- "cookMinutes": integer minutes on the heat or in the oven, or null if unclear.
- "yield": servings like "4 servings", or "" if the recipe gives no clue.`;
}

function cleanMinutes(value: unknown): number | undefined {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return undefined;
  const rounded = Math.round(n);
  return rounded >= 1 && rounded <= MAX_MINUTES ? rounded : undefined;
}

/** Validates the model's JSON. Unknown or out-of-range values are dropped. */
export function parseAiSuggestions(text: string): DetailSuggestions {
  let raw: unknown;
  try {
    const jsonText = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    raw = JSON.parse(jsonText);
  } catch {
    return {};
  }
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const out: DetailSuggestions = {};

  if (typeof obj.summary === "string") {
    const summary = obj.summary.replace(/\s+/g, " ").trim();
    if (summary && summary.length <= MAX_SUMMARY) out.description = summary;
  }
  if (typeof obj.cuisine === "string") {
    const match = CUISINE_VALUES.find((v) => v.toLowerCase() === (obj.cuisine as string).trim().toLowerCase());
    if (match) out.cuisine = match;
  }
  const prep = cleanMinutes(obj.prepMinutes);
  if (prep) out.prepTime = prep;
  const cook = cleanMinutes(obj.cookMinutes);
  if (cook) out.cookTime = cook;
  if (typeof obj.yield === "string") {
    const y = obj.yield.trim();
    if (y && y.length <= 40) out.yield = y;
  }
  return out;
}

/** AI values win; local values fill what the AI left out. */
export function mergeSuggestions(ai: DetailSuggestions, local: DetailSuggestions): DetailSuggestions {
  return { ...local, ...Object.fromEntries(Object.entries(ai).filter(([, v]) => v !== undefined)) };
}

export function isEmptyDetail(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}
