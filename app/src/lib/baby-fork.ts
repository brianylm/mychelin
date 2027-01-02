// Baby fork classifier: decides whether a recipe suits the baby, and where the
// baby's portion must leave the pot ("fork point").
//
// Pure and deterministic (no AI, no I/O) so the server (library badges) and the
// client (cooking card, Cook with me) give the same answer.
//
// Safety rules:
// - A "never" item anywhere (ingredient name, ingredient note or step text)
//   makes the recipe not suitable. Nothing overrides it.
// - Hold-back items and unknown seasonings (sauces, pastes, salty or fermented
//   products) are kept out of the baby's portion. Unknown counts as hold back.
// - The fork point is before the earliest step that uses a kept-out item.
//   If nothing is cooked before that step, the parent must cook the baby's
//   share separately ("adjust").

import type { BabyFoodGroup, BabyFoodStatus } from "@/lib/baby-starter-foods";

export interface BabyFitFood {
  name: string;
  status: BabyFoodStatus;
  foodGroup: BabyFoodGroup | string;
  allergen?: boolean | null;
  firstTriedAt?: string | null;
}

export interface BabyFitIngredient {
  name: string;
  notes?: string | null;
}

export interface BabyFitStep {
  content: string;
  stepNumber?: number | null;
}

export type BabyFitVerdict = "fits" | "fork" | "adjust" | "not_suitable";

export type BabyLeaveOutReason = "hold_back" | "unknown_seasoning";

export interface BabyLeaveOut {
  /** Display name (the recipe's ingredient name, or the term found in a step). */
  name: string;
  reason: BabyLeaveOutReason;
  /** Index into the ordered steps where it is first used; null if not found in any step. */
  stepIndex: number | null;
}

export interface BabyBlocker {
  /** The recipe text that matched (ingredient name or step term). */
  name: string;
  /** The parent's "never" item that it matched. */
  matched: string;
}

export interface BabyFit {
  verdict: BabyFitVerdict;
  /** Index into the ordered steps: take the baby's portion out before this step. Only for "fork". */
  forkBeforeStep: number | null;
  leaveOut: BabyLeaveOut[];
  blockers: BabyBlocker[];
  /** True when the recipe uses an "offer" item from the iron-rich group. */
  ironRich: boolean;
  /** "Offer" allergen items in the recipe that have no first-tried date. */
  newAllergens: string[];
}

// Generic weaning guidance: salty, sugary, spicy, alcoholic, fermented or
// processed ingredients. Matched in ingredient names, notes and step text.
const SPECIFIC_HOLD_TERMS = normalizedTerms([
  "salt", "salted", "salty", "sea salt",
  "soy sauce", "soya sauce", "light soy", "dark soy", "light soy sauce", "dark soy sauce", "kicap", "shoyu", "tamari",
  "oyster sauce", "fish sauce", "hoisin", "teriyaki",
  "stock", "broth", "bouillon", "bullion", "stock cube", "chicken powder", "chicken bouillon",
  "msg", "ajinomoto", "seasoning", "dashi",
  "sugar", "honey", "syrup", "condensed milk", "rock sugar", "palm sugar", "gula melaka",
  "chilli", "chili", "chillies", "chilies", "chilis", "cili", "sambal", "cayenne", "tabasco", "sriracha",
  "wine", "sake", "mirin", "shaoxing", "hua tiao", "huadiao", "rum", "beer", "brandy", "liquor", "alcohol",
  "ketchup", "belachan", "belacan", "tau cheo", "taucheo", "tao cheo", "taucu",
  "chye poh", "preserved", "pickled", "fermented", "kimchi", "miso",
  "century egg", "dried shrimp", "hae bee", "ikan bilis", "anchovy", "anchovies",
  "bacon", "ham", "sausage", "lup cheong", "lap cheong", "luncheon", "spam", "char siu",
  "fish ball", "fish cake", "fish paste", "surimi", "crab stick",
  "curry mix", "curry roux", "curry block", "instant", "cheese powder",
]);

// Only in ingredient names: too noisy in step text ("pour the sauce over").
const GENERIC_HOLD_TERMS = normalizedTerms(["sauce", "paste", "dressing", "marinade", "glaze", "seasoning mix", "spice mix"]);

// Generic iron-rich foods, used alongside the parent's iron-rich "offer" items.
export const IRON_TERMS = normalizedTerms([
  "beef", "pork", "chicken", "lamb", "mutton", "duck", "liver", "meat", "mince", "minced",
  "egg", "fish", "salmon", "cod", "threadfin", "sardine", "mackerel", "tuna", "tofu", "lentil", "lentils",
]);

// A step with one of these cooks food, so a portion taken out after it is cooked.
export const HEAT_TERMS = normalizedTerms([
  "boil", "boiled", "boiling", "simmer", "fry", "fried", "frying", "stir fry", "roast", "roasted",
  "steam", "steamed", "bake", "baked", "cook", "cooked", "pressure", "stew", "braise", "blanch",
  "sear", "seared", "grill", "grilled", "saute", "sauteed", "poach", "poached", "microwave",
  "caramelise", "caramelize", "brown", "airfry", "air fry",
]);

export function normalizeFoodText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    // Keep Chinese characters so 豆瓣酱 on a recipe can match a Never item.
    .replace(/[^a-z0-9\u3400-\u9fff\uf900-\ufaff]+/g, " ")
    .replace(/\bsoya\b/g, "soy")
    .replace(/\begg plant/g, "eggplant")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const phraseCache = new Map<string, RegExp>();

const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

// "broad beans" should match "broad bean paste" and "tomatoes" should match
// "tomato": drop a plural ending from the phrase's last word, then allow one.
function singularStem(phrase: string): string {
  const words = phrase.split(" ");
  const last = words[words.length - 1];
  let stem = last;
  if (/(?:oes|ches|shes|xes|ses)$/.test(last) && last.length > 4) stem = last.slice(0, -2);
  else if (/[^s]s$/.test(last) && last.length > 3) stem = last.slice(0, -1);
  words[words.length - 1] = stem;
  return words.join(" ");
}

/** Whole-word phrase match on normalized text; singular and plural of the last word both match. */
export function containsPhrase(normalizedText: string, phrase: string): boolean {
  const normalizedPhrase = normalizeFoodText(phrase);
  if (!normalizedPhrase) return false;
  // Chinese has no spaces between words: match it as a substring.
  if (CJK_RE.test(normalizedPhrase)) return normalizedText.replace(/ /g, "").includes(normalizedPhrase.replace(/ /g, ""));
  let pattern = phraseCache.get(normalizedPhrase);
  if (!pattern) {
    pattern = new RegExp(`(?:^| )${escapeRegExp(singularStem(normalizedPhrase))}(?:s|es)?(?= |$)`);
    phraseCache.set(normalizedPhrase, pattern);
  }
  return pattern.test(normalizedText);
}

// Other names for the same food. A list item naming any of them covers all of
// them. These matter for G6PD: fava (broad) beans and the bean pastes made
// from them are sold under many names.
const FOOD_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  [
    "doubanjiang", "douban jiang", "douban", "toban djan", "toban jan", "tobanjan", "tobanjiang", "toban",
    "broad bean paste", "broad bean sauce", "broad bean chilli paste", "broad bean chili paste",
    "chilli bean paste", "chili bean paste", "chilli bean sauce", "chili bean sauce",
    "spicy bean paste", "hot bean paste", "sichuan bean paste", "szechuan bean paste", "pixian bean paste",
    "豆瓣酱", "豆瓣醬", "辣豆瓣酱", "辣豆瓣醬", "郫县豆瓣", "郫縣豆瓣", "豆瓣",
    // Doubanjiang is made from fava (broad) beans, so one group: a Never item
    // naming the bean also covers the pastes, and the other way round.
    "fava", "fava bean", "faba bean", "broad bean", "kacang parang", "kacang kara", "horse bean", "蚕豆", "蠶豆", "胡豆",
  ],
].map((group) => group.map((term) => normalizeFoodText(term)));

/** A list item name can carry aliases: "Broad beans / fava, kacang parang". */
const aliasCache = new Map<string, string[]>();

export function foodAliases(name: string): string[] {
  const cached = aliasCache.get(name);
  if (cached) return cached;
  const parts = name
    .split(/[\/,;、，]| or /i)
    .map((part) => normalizeFoodText(part))
    .filter((part) => part.length >= 2 || CJK_RE.test(part));
  const out = new Set(parts);
  for (const group of FOOD_SYNONYM_GROUPS) {
    if (parts.some((part) => group.some((term) => singularStem(term) === singularStem(part)))) {
      group.forEach((term) => out.add(term));
    }
  }
  const aliases = [...out];
  aliasCache.set(name, aliases);
  return aliases;
}

/** Ingredient name without parentheticals or prep notes after a comma. */
function ingredientCoreNames(name: string): string[] {
  const withoutParens = name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const beforeComma = withoutParens.split(",")[0];
  return foodAliases(beforeComma);
}

function normalizedTerms(terms: readonly string[]): string[] {
  return [...new Set(terms.map((term) => normalizeFoodText(term)))];
}

export function findTerms(normalizedText: string, terms: readonly string[]): string[] {
  return terms.filter((term) => containsPhrase(normalizedText, term));
}

interface HeldItem {
  name: string;
  reason: BabyLeaveOutReason;
  triggers: string[];
  stepIndex: number | null;
}

function firstStepWith(stepTexts: readonly string[], triggers: readonly string[]): number | null {
  for (let index = 0; index < stepTexts.length; index += 1) {
    if (triggers.some((trigger) => containsPhrase(stepTexts[index], trigger))) return index;
  }
  return null;
}

/** Steps in cooking order: by stepNumber when present, otherwise as given. */
export function orderBabyFitSteps<T extends BabyFitStep>(steps: readonly T[]): T[] {
  return steps
    .map((step, index) => ({ step, index }))
    .sort((a, b) => {
      const an = a.step.stepNumber ?? Number.POSITIVE_INFINITY;
      const bn = b.step.stepNumber ?? Number.POSITIVE_INFINITY;
      return an === bn ? a.index - b.index : an - bn;
    })
    .map(({ step }) => step);
}

export function classifyBabyFit(
  ingredients: readonly BabyFitIngredient[],
  steps: readonly BabyFitStep[],
  foods: readonly BabyFitFood[],
): BabyFit {
  const orderedSteps = orderBabyFitSteps(steps);
  const stepTexts = orderedSteps.map((step) => normalizeFoodText(step.content));
  const neverFoods = foods.filter((food) => food.status === "never");
  // Not yet and Leave out both keep an item out of the baby's portion.
  const holdFoods = foods.filter((food) => food.status === "hold_back" || food.status === "leave_out");
  const offerFoods = foods.filter((food) => food.status === "offer");

  // 1. Never items: ingredient names, notes and step text.
  const blockers: BabyBlocker[] = [];
  const seenBlockers = new Set<string>();
  const addBlocker = (name: string, matched: string) => {
    const key = `${normalizeFoodText(name)}|${matched}`;
    if (seenBlockers.has(key)) return;
    seenBlockers.add(key);
    blockers.push({ name, matched });
  };
  for (const food of neverFoods) {
    const aliases = foodAliases(food.name);
    for (const ingredient of ingredients) {
      const text = normalizeFoodText(`${ingredient.name} ${ingredient.notes ?? ""}`);
      if (aliases.some((alias) => containsPhrase(text, alias))) addBlocker(ingredient.name, food.name);
    }
    stepTexts.forEach((text) => {
      const alias = aliases.find((candidate) => containsPhrase(text, candidate));
      if (alias) addBlocker(alias, food.name);
    });
  }

  // 2. Kept-out items from the ingredient list.
  const held: HeldItem[] = [];
  const heldNames = new Set<string>();
  let ironRich = false;
  const newAllergens = new Set<string>();

  for (const ingredient of ingredients) {
    const nameText = normalizeFoodText(ingredient.name);
    const coreNames = ingredientCoreNames(ingredient.name);
    const listHold = holdFoods.filter((food) => foodAliases(food.name).some((alias) => containsPhrase(nameText, alias)));
    const specific = findTerms(nameText, SPECIFIC_HOLD_TERMS);
    const generic = findTerms(nameText, GENERIC_HOLD_TERMS);
    // Notes like "season with salt" add the seasoning itself as a kept-out item,
    // not the ingredient they describe.
    const notesText = ingredient.notes ? normalizeFoodText(ingredient.notes) : "";
    const noteTerms = notesText
      ? [...new Set([
        ...holdFoods.flatMap((food) => foodAliases(food.name)).filter((alias) => containsPhrase(notesText, alias)),
        ...findTerms(notesText, SPECIFIC_HOLD_TERMS),
      ])]
      : [];

    if (listHold.length > 0 || specific.length > 0 || generic.length > 0) {
      const triggers = [
        ...coreNames,
        ...listHold.flatMap((food) => foodAliases(food.name)),
        ...specific,
        ...generic,
      ];
      const key = normalizeFoodText(ingredient.name);
      if (!heldNames.has(key)) {
        heldNames.add(key);
        held.push({
          name: ingredient.name.trim(),
          reason: listHold.length > 0 ? "hold_back" : "unknown_seasoning",
          triggers,
          stepIndex: null,
        });
      }
    } else {
      // Offer items: iron and allergens. Hold-back matches win over offer matches.
      const matchedOffer = offerFoods.filter((food) => foodAliases(food.name).some((alias) => containsPhrase(nameText, alias)));
      if (matchedOffer.some((food) => food.foodGroup === "iron") || findTerms(nameText, IRON_TERMS).length > 0) ironRich = true;
      for (const food of matchedOffer) {
        if (food.allergen && !food.firstTriedAt) newAllergens.add(food.name);
      }
    }

    for (const term of noteTerms) {
      if (heldNames.has(term)) continue;
      heldNames.add(term);
      const reason = holdFoods.some((food) => foodAliases(food.name).includes(term)) ? "hold_back" : "unknown_seasoning";
      held.push({ name: term, reason, triggers: [term, ...coreNames], stepIndex: null });
    }
  }

  // 3. Kept-out items mentioned only in steps ("salt to taste", "adjust seasoning").
  // Skip a term an existing item already covers ("dark soy" inside "dark soy sauce").
  const covered = (term: string) => held.some((item) => item.triggers.some(
    (trigger) => trigger === term || containsPhrase(trigger, term) || containsPhrase(term, trigger),
  ));
  const listHoldAliases = [...new Set(holdFoods.flatMap((food) => foodAliases(food.name)))];
  stepTexts.forEach((text) => {
    const found = [
      ...listHoldAliases.filter((alias) => containsPhrase(text, alias)).map((term) => ({ term, reason: "hold_back" as const })),
      ...findTerms(text, SPECIFIC_HOLD_TERMS).map((term) => ({ term, reason: "unknown_seasoning" as const })),
    ].sort((a, b) => b.term.length - a.term.length); // longest phrase first
    for (const { term, reason } of found) {
      if (covered(term)) continue;
      heldNames.add(term);
      held.push({ name: term, reason, triggers: [term], stepIndex: null });
    }
  });

  for (const item of held) item.stepIndex = firstStepWith(stepTexts, item.triggers);

  const leaveOut: BabyLeaveOut[] = held.map(({ name, reason, stepIndex }) => ({ name, reason, stepIndex }));
  const result = (verdict: BabyFitVerdict, forkBeforeStep: number | null = null): BabyFit => ({
    verdict,
    forkBeforeStep,
    leaveOut,
    blockers,
    ironRich,
    newAllergens: [...newAllergens],
  });

  if (blockers.length > 0) return result("not_suitable");
  if (held.length === 0) return result("fits");

  const placed = held.map((item) => item.stepIndex).filter((index): index is number => index !== null);
  // Kept-out items that no step mentions: the parent leaves them out of the
  // baby's share; the fork follows the items we can place.
  if (placed.length === 0) return result("adjust");
  const forkBeforeStep = Math.min(...placed);
  const cookedBefore = stepTexts.slice(0, forkBeforeStep).some((text) => findTerms(text, HEAT_TERMS).length > 0);
  if (forkBeforeStep === 0 || !cookedBefore) return result("adjust");
  return result("fork", forkBeforeStep);
}
