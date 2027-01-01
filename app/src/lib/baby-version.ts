// "Baby version" of a family recipe: rewrites where the baby's share leaves
// the cooking so one session feeds the baby and the adults.
//
// Pure and rule-based (no AI). It builds on classifyBabyFit:
// - Never items: not suitable. Nothing here overrides that.
// - Stock / broth / bouillon in the ingredient list: plain water for everyone;
//   the adults stir it into their portion after the baby's share is out.
// - A kept-out item first used before anything is on the heat (marinade,
//   seasoning, mixing bowl): set aside the baby's share before that step and
//   cook it the same way, leaving out anything made with the kept-out items.
// - Salt, sugar, MSG or a soy/fish/oyster sauce added while cooking:
//   leave it out there; the adults add it after the baby's portion is out.
// - Any other kept-out item added while cooking (pastes, chilli, belachan):
//   take the baby's portion out before it if a main ingredient is already
//   cooked; otherwise cook the baby's share separately.
// - A kept-out item no step mentions: condiments go on the adults' portion
//   only; anything else is flagged for the parent to check.

import {
  classifyBabyFit, containsPhrase, findTerms, HEAT_TERMS, IRON_TERMS, normalizeFoodText,
  orderBabyFitSteps, type BabyFitFood, type BabyFitIngredient, type BabyFitStep, type BabyLeaveOut,
} from "@/lib/baby-fork";

export type BabyVersionMode = "not_suitable" | "fits" | "same_pot" | "fork" | "split" | "separate" | "check";

export interface BabyVersion {
  mode: BabyVersionMode;
  /** True when a kept-out item could not be placed: the parent must check it. */
  check: boolean;
  /** One-line summary for the top of the panel. */
  headline: string;
  /**
   * Step (0-based, in cooking order) where the baby's share leaves the adults'
   * cooking: taken out (fork), set aside (split) or cooked separately from
   * (separate). Null when it leaves at the end or does not apply.
   */
  portionStep: number | null;
  /** Global changes that apply before cooking starts. */
  swaps: string[];
  /** Steps in cooking order, with "Baby:" / "Adults:" lines to show under each. */
  steps: { content: string; notes: string[] }[];
  /** Lines shown after the last step. */
  finalNotes: string[];
  /** Kept-out items the steps never mention and that are not table condiments. */
  unresolved: string[];
  /** Never items that make the recipe not suitable. */
  blockers: string[];
}

// Condiments that can be added to the adults' portion at the end.
const MOVABLE_TERMS = [
  "salt", "sea salt", "msg", "ajinomoto", "sugar", "rock sugar", "brown sugar", "white sugar",
  "soy sauce", "soya sauce", "light soy", "dark soy", "light soy sauce", "dark soy sauce", "kicap", "shoyu", "tamari",
  "fish sauce", "oyster sauce", "seasoning", "chicken powder",
].map(normalizeFoodText);
// Sugar is part of the structure of baking and desserts: never "add it later".
const NOT_MOVABLE_TERMS = ["icing sugar", "caster sugar", "palm sugar", "gula melaka", "salted", "condensed milk"].map(normalizeFoodText);
// Unplaced items that are safe to add at the table only.
const TABLE_ONLY_TERMS = MOVABLE_TERMS.filter((term) => !["sugar", "rock sugar", "brown sugar", "white sugar"].includes(term));
const LIQUID_TERMS = ["stock", "broth", "bouillon", "bullion", "stock cube", "dashi"].map(normalizeFoodText);
const MAIN_TERMS = [
  ...IRON_TERMS,
  "rice", "pasta", "noodle", "noodles", "spaghetti", "potato", "potatoes", "vegetable", "vegetables", "greens",
  "cabbage", "beansprouts", "bean sprouts", "long beans", "beans", "carrot", "pumpkin", "broccoli", "prawn", "prawns",
].map(normalizeFoodText);

// Ingredient names that mention a main food but are a seasoning or a thickener.
const NOT_MAIN_TERMS = ["powder", "paste", "sauce", "oil", "flour", "starch", "cornflour", "stock", "cube", "seasoning"].map(normalizeFoodText);

function matchesAny(name: string, terms: readonly string[]): boolean {
  const text = normalizeFoodText(name);
  return terms.some((term) => containsPhrase(text, term));
}

function isMovable(name: string): boolean {
  return matchesAny(name, MOVABLE_TERMS) && !matchesAny(name, NOT_MOVABLE_TERMS);
}

function listText(items: readonly string[]): string {
  const unique = [...new Set(items)];
  if (unique.length <= 1) return unique[0] ?? "";
  return `${unique.slice(0, -1).join(", ")} and ${unique[unique.length - 1]}`;
}

/** Ingredient names that look like main foods (protein, carbs, vegetables), for "the baby's share of …". */
function mainFoods(ingredients: readonly BabyFitIngredient[], leaveOut: readonly BabyLeaveOut[]): string[] {
  const held = new Set(leaveOut.map((item) => normalizeFoodText(item.name)));
  return ingredients
    .filter((ingredient) => !held.has(normalizeFoodText(ingredient.name)))
    .filter((ingredient) => matchesAny(ingredient.name, MAIN_TERMS) && !matchesAny(ingredient.name, NOT_MAIN_TERMS))
    .map((ingredient) => ingredient.name.replace(/\([^)]*\)/g, "").split(",")[0].trim())
    .filter(Boolean)
    .slice(0, 4);
}

/** Main foods named in a step ("Season pork with …" → pork), else the recipe's main ingredients. */
function mainsForStep(stepText: string, fallback: readonly string[]): string[] {
  const named = MAIN_TERMS.filter((term) => containsPhrase(stepText, term));
  // Keep the longest phrases: "chicken wings" over "chicken".
  const unique = named.filter((term) => !named.some((other) => other !== term && containsPhrase(other, term)));
  return unique.length > 0 ? unique : [...fallback];
}

function isAre(items: readonly string[]): string {
  return new Set(items).size > 1 ? "are" : "is";
}

function shareOf(mains: readonly string[]): string {
  return mains.length > 0 ? `the baby's share of ${listText(mains.map((name) => name.toLowerCase()))}` : "the baby's share of the main ingredients";
}

export function buildBabyVersion(
  ingredients: readonly BabyFitIngredient[],
  rawSteps: readonly BabyFitStep[],
  foods: readonly BabyFitFood[],
): BabyVersion {
  const ordered = orderBabyFitSteps(rawSteps);
  const stepTexts = ordered.map((step) => normalizeFoodText(step.content));
  const steps = ordered.map((step) => ({ content: step.content, notes: [] as string[] }));
  const fit = classifyBabyFit(ingredients, rawSteps, foods);
  const base = { swaps: [] as string[], steps, finalNotes: [] as string[], unresolved: [] as string[], check: false };

  if (fit.verdict === "not_suitable") {
    const blockers = [...new Set(fit.blockers.map((blocker) => blocker.matched))];
    return { ...base, mode: "not_suitable", blockers, portionStep: null,
      headline: `Not for the baby: it uses ${listText(blockers)}, which is on your Never list.` };
  }
  if (fit.verdict === "fits") {
    return { ...base, mode: "fits", blockers: [], portionStep: null, headline: "Nothing to change: the baby can eat this as it is." };
  }

  const heatAt = stepTexts.map((text) => findTerms(text, HEAT_TERMS).length > 0);
  const onHeatBy = (index: number) => heatAt.slice(0, index + 1).some(Boolean);
  const ingredientText = ingredients.map((ingredient) => normalizeFoodText(ingredient.name)).join(" | ");
  const mains = mainFoods(ingredients, fit.leaveOut);

  const swaps: string[] = [];
  const unresolved: string[] = [];
  const tableOnly: string[] = [];
  const prep: BabyLeaveOut[] = [];      // first used before anything is on the heat
  const movable: BabyLeaveOut[] = [];   // condiment added while cooking
  const inPot: BabyLeaveOut[] = [];     // other kept-out item added while cooking
  let homemadeBrothNote = false;
  let liquidSwapped = false;

  for (const item of fit.leaveOut) {
    if (matchesAny(item.name, LIQUID_TERMS)) {
      // In the ingredient list: bought stock or a cube. Only in the steps: usually homemade.
      const listed = LIQUID_TERMS.some((term) => containsPhrase(normalizeFoodText(item.name), term) && containsPhrase(ingredientText, term));
      if (listed) liquidSwapped = true;
      if (listed) swaps.push(`Use plain water instead of ${item.name} for everyone. After the baby's portion is out, stir ${item.name} into the adults' portion.`);
      else homemadeBrothNote = true;
      continue;
    }
    if (item.stepIndex === null) {
      if (matchesAny(item.name, TABLE_ONLY_TERMS) && !matchesAny(item.name, NOT_MOVABLE_TERMS)) tableOnly.push(item.name);
      else unresolved.push(item.name);
      continue;
    }
    if (!onHeatBy(item.stepIndex)) prep.push(item);
    else if (isMovable(item.name)) movable.push(item);
    else inPot.push(item);
  }
  if (homemadeBrothNote && !liquidSwapped) swaps.push("If the broth is bought or salted, use plain water for the baby's share; a homemade unsalted broth is fine.");

  const splitIndex = prep.length > 0 ? Math.min(...prep.map((item) => item.stepIndex as number)) : null;
  const potIndex = inPot.length > 0 ? Math.min(...inPot.map((item) => item.stepIndex as number)) : null;
  const check = unresolved.length > 0;
  const finish = (mode: BabyVersionMode, headline: string, portionStep: number | null = null): BabyVersion => {
    if (tableOnly.length > 0) base.finalNotes.push(`Adults: add ${listText(tableOnly)} to your portion only.`);
    if (check) base.finalNotes.push(`Check: ${listText(unresolved)} ${isAre(unresolved)} not in the steps. Leave ${unresolved.length > 1 ? "them" : "it"} out of the baby's share; if that is not possible, cook something else for the baby.`);
    return { ...base, swaps, unresolved, check, blockers: [], mode, headline, portionStep };
  };

  // 1. Something is mixed in before cooking starts: the baby's share leaves first.
  if (splitIndex !== null && (potIndex === null || splitIndex <= potIndex)) {
    const without = fit.leaveOut
      .filter((item) => item.stepIndex !== null && item.stepIndex >= splitIndex && !matchesAny(item.name, LIQUID_TERMS))
      .map((item) => item.name);
    steps[splitIndex].notes.push(`Baby: before this step, set aside ${shareOf(mainsForStep(stepTexts[splitIndex], mains))}. Cook it the same way in a separate pan or steamer, leaving out anything made with ${listText(without)}. Ginger, garlic and spring onion are fine.`);
    if (splitIndex === 0) return finish("separate", "Cook the baby's share separately from the start, the same way but without the kept-out items.", 0);
    return finish("split", `Set aside the baby's share before step ${splitIndex + 1}, then cook it the same way without the kept-out items.`, splitIndex);
  }

  // 2. Condiments added while cooking: leave them out, add them for the adults at the fork.
  let forkIndex: number | null = null;
  if (potIndex !== null) {
    const mainCookedBefore = stepTexts.slice(0, potIndex).some((text, index) => (
      MAIN_TERMS.some((term) => containsPhrase(text, term)) && heatAt.slice(index, potIndex).some(Boolean)
    ));
    if (!mainCookedBefore) {
      const items = inPot.filter((item) => item.stepIndex === potIndex).map((item) => item.name);
      steps[potIndex].notes.push(`Baby: ${listText(items)} ${isAre(items)} added before the main ingredients are cooked. Cook ${shareOf(mains)} separately instead: steam or boil it plain until soft.`);
      return finish("separate", `Cook the baby's share separately: ${listText(items)} ${isAre(items)} part of the base of this dish.`, potIndex);
    }
    forkIndex = potIndex;
  }

  const earlyMovable = movable.filter((item) => forkIndex === null || (item.stepIndex as number) < forkIndex);
  for (const item of earlyMovable) steps[item.stepIndex as number].notes.push(`Baby: leave out ${item.name} here; the adults add it later.`);
  const adultsAdd = [...new Set(earlyMovable.map((item) => item.name))];
  const adultsLine = adultsAdd.length > 0 ? ` Then add ${listText(adultsAdd)} to the adults' portion.` : "";

  if (forkIndex !== null) {
    const items = inPot.filter((item) => item.stepIndex === forkIndex).map((item) => item.name);
    steps[forkIndex].notes.push(`Baby: before this step, take the baby's portion out (before ${listText(items)}).${adultsLine}`);
    return finish("fork", `Take the baby's portion out before step ${forkIndex + 1}.`, forkIndex);
  }
  if (check && adultsAdd.length === 0 && swaps.length === 0) {
    // Nothing we can place: do not suggest one pot when the main item may be the problem.
    return finish("check", `Check first: ${listText(unresolved)} ${isAre(unresolved)} not in the steps, so the app can't tell where ${unresolved.length > 1 ? "they go" : "it goes"}.`);
  }
  base.finalNotes.push(`Baby: when it is cooked, take the baby's portion out.${adultsLine}`);
  return finish("same_pot", adultsAdd.length > 0
    ? `Cook it in one pot: leave out ${listText(adultsAdd)} until the baby's portion is out.`
    : "Cook it in one pot and take the baby's portion out at the end.");
}

/** Serving guidance for the baby's portion at a given age in months. */
export function babyPortionShape(ageMonths: number): string {
  if (ageMonths >= 12) return "Cut the baby's portion into bite-size pieces.";
  if (ageMonths >= 9) return "Cut the baby's portion into soft pea-size to grape-size pieces, plus a few strips to hold.";
  return "Cut the baby's portion into finger-length strips, soft enough to squash between finger and thumb.";
}

