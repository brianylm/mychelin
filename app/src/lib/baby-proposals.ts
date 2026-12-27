// Weekly baby meal ideas: pure and deterministic, so the Plan card and the
// Baby foods page show the same three picks all week.
//
// Safety rules (blocking):
// - A recipe is eligible only if the fit classifier says "fits" against the
//   family's list. Never items and hold-back items in the text exclude it.
// - A recipe whose tagged food (by starter key) the family marked Never or
//   Hold back is excluded, even if they renamed the item.
// - A recipe that would introduce two or more untried allergens at once is
//   never picked: introduce allergens one at a time.
// - The recipe must suit the baby's age.

import { classifyBabyFit, containsPhrase, foodAliases, normalizeFoodText, type BabyFitFood } from "@/lib/baby-fork";
import { BABY_RECIPES, type BabyRecipe } from "@/lib/baby-recipes";

export interface BabyProposalFood extends BabyFitFood {
  id?: number;
  starterKey?: string | null;
}

export type BabyIdeaSlot = "iron" | "new" | "easy";

export const BABY_IDEA_SLOT_LABELS: Record<BabyIdeaSlot, string> = {
  iron: "Iron-rich",
  new: "Try something new",
  easy: "Easy win",
};

export interface BabyIdea {
  recipe: BabyRecipe;
  ironRich: boolean;
  /** Tagged foods with no first-tried date. */
  newFoods: BabyProposalFood[];
  /** Untried allergens among the tagged foods and the classifier's matches. */
  newAllergens: string[];
}

export interface BabyIdeaPick extends BabyIdea {
  slot: BabyIdeaSlot;
}

export type BabyIdeaExclusion = "too_young" | "not_suitable" | "held_back" | "several_new_allergens";

export interface BabyIdeaReview {
  recipe: BabyRecipe;
  idea: BabyIdea | null;
  excluded: BabyIdeaExclusion | null;
}

function recipeFit(recipe: BabyRecipe, foods: readonly BabyProposalFood[]) {
  return classifyBabyFit(
    recipe.ingredients.map((ingredient) => ({ name: ingredient.name })),
    recipe.steps.map((content, index) => ({ content, stepNumber: index + 1 })),
    foods,
  );
}

/** "Dairy / yoghurt / milk" → "Dairy". */
export function allergenLabel(allergen: string): string {
  return allergen.split("/")[0].trim();
}

/** A declared allergen counts as tried when an offer item with a first-tried date names one of its aliases. */
function allergenTried(allergen: string, foods: readonly BabyProposalFood[]): boolean {
  const aliases = foodAliases(allergen);
  return foods.some((food) => food.status === "offer" && Boolean(food.firstTriedAt)
    && aliases.some((alias) => containsPhrase(normalizeFoodText(food.name), alias)));
}

/** Judges every built-in recipe for this baby: eligible ideas carry their details. */
export function reviewBabyRecipes(
  foods: readonly BabyProposalFood[],
  ageMonths: number,
  recipes: readonly BabyRecipe[] = BABY_RECIPES,
): BabyIdeaReview[] {
  return recipes.map((recipe) => {
    if (ageMonths < recipe.minMonths) return { recipe, idea: null, excluded: "too_young" };
    const fit = recipeFit(recipe, foods);
    if (fit.verdict === "not_suitable") return { recipe, idea: null, excluded: "not_suitable" };
    const tagged = recipe.foods
      .map((key) => foods.find((food) => food.starterKey === key))
      .filter((food): food is BabyProposalFood => Boolean(food));
    if (fit.verdict !== "fits" || tagged.some((food) => food.status !== "offer")) {
      return { recipe, idea: null, excluded: "held_back" };
    }
    const newFoods = tagged.filter((food) => !food.firstTriedAt);
    const newAllergens = [...new Set([
      ...newFoods.filter((food) => food.allergen).map((food) => food.name),
      ...fit.newAllergens,
      ...(recipe.allergens ?? []).filter((allergen) => !allergenTried(allergen, foods)).map(allergenLabel),
    ])];
    if (newAllergens.length >= 2) return { recipe, idea: null, excluded: "several_new_allergens" };
    return { recipe, idea: { recipe, ironRich: fit.ironRich, newFoods, newAllergens }, excluded: null };
  });
}

/** Week number since 2024-01-01 (Monday) in Singapore time, so the picks change each Monday. */
export function babyIdeasWeek(now = new Date()): number {
  const sgt = now.getTime() + 8 * 60 * 60 * 1000;
  const start = Date.UTC(2024, 0, 1);
  return Math.floor((sgt - start) / (7 * 24 * 60 * 60 * 1000));
}

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function rotate(ideas: readonly BabyIdea[], seed: string): BabyIdea[] {
  return [...ideas].sort((a, b) => hash(`${seed}|${a.recipe.key}`) - hash(`${seed}|${b.recipe.key}`)
    || a.recipe.key.localeCompare(b.recipe.key));
}

/**
 * Up to three distinct picks: one iron-rich, one that introduces a new food
 * (an untried allergen first), one made only of foods the baby has tried.
 * Fallbacks keep the slot filled with the closest safe idea.
 * `shuffle` moves to another deterministic set ("Show other ideas").
 */
export function pickBabyIdeas(ideas: readonly BabyIdea[], week: number, shuffle = 0): BabyIdeaPick[] {
  const order = rotate(ideas, `${week}:${shuffle}`);
  const picks: BabyIdeaPick[] = [];
  const used = new Set<string>();
  const take = (slot: BabyIdeaSlot, ...tests: ((idea: BabyIdea) => boolean)[]) => {
    for (const test of tests) {
      const idea = order.find((candidate) => !used.has(candidate.recipe.key) && test(candidate));
      if (idea) {
        used.add(idea.recipe.key);
        picks.push({ ...idea, slot });
        return;
      }
    }
  };
  const allergenThisWeek = () => picks.some((pick) => pick.newAllergens.length > 0);

  take("iron",
    (idea) => idea.ironRich && idea.newAllergens.length === 0,
    (idea) => idea.ironRich);
  take("new",
    (idea) => !allergenThisWeek() && idea.newAllergens.length === 1,
    (idea) => idea.newFoods.length > 0 && idea.newAllergens.length === 0,
    (idea) => idea.newFoods.length > 0 && !allergenThisWeek());
  take("easy",
    (idea) => idea.newFoods.length === 0,
    (idea) => idea.newAllergens.length === 0 && idea.newFoods.length <= 1,
    (idea) => idea.newAllergens.length === 0);
  return picks;
}
