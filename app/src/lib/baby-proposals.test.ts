import { describe, expect, it } from "vitest";
import { classifyBabyFit } from "./baby-fork";
import { BABY_RECIPES, babyAgeInMonths, babyStageForAge } from "./baby-recipes";
import { BABY_STARTER_FOODS } from "./baby-starter-foods";
import { babyIdeasWeek, pickBabyIdeas, reviewBabyRecipes, type BabyProposalFood } from "./baby-proposals";

function starterList(overrides: Record<string, Partial<BabyProposalFood>> = {}): BabyProposalFood[] {
  return BABY_STARTER_FOODS.map((food, index) => ({
    id: index + 1,
    name: food.name,
    status: food.status,
    foodGroup: food.foodGroup,
    allergen: food.allergen,
    firstTriedAt: null,
    starterKey: food.starterKey,
    ...overrides[food.starterKey],
  }));
}

const starterKeys = new Set(BABY_STARTER_FOODS.map((food) => food.starterKey));

describe("built-in baby recipes", () => {
  it("have unique keys and tag only real starter foods", () => {
    expect(new Set(BABY_RECIPES.map((recipe) => recipe.key)).size).toBe(BABY_RECIPES.length);
    for (const recipe of BABY_RECIPES) {
      for (const key of recipe.foods) expect(starterKeys.has(key), `${recipe.key}: ${key}`).toBe(true);
      expect(recipe.ingredients.length).toBeGreaterThan(0);
      expect(recipe.steps.length).toBeGreaterThan(0);
    }
  });

  it("every recipe fits the starter list with nothing to hold back", () => {
    const foods = starterList();
    for (const recipe of BABY_RECIPES) {
      const fit = classifyBabyFit(
        recipe.ingredients.map((ingredient) => ({ name: ingredient.name })),
        recipe.steps.map((content, index) => ({ content, stepNumber: index + 1 })),
        foods,
      );
      expect({ key: recipe.key, verdict: fit.verdict, leaveOut: fit.leaveOut }).toEqual({ key: recipe.key, verdict: "fits", leaveOut: [] });
    }
  });

  it("works out age and stage by calendar month", () => {
    const now = new Date("2030-06-15T00:00:00Z");
    expect(babyAgeInMonths("2029-12", now)).toBe(6);
    expect(babyStageForAge(8)).toBe("6-8");
    expect(babyStageForAge(9)).toBe("9-11");
    expect(babyStageForAge(13)).toBe("12+");
  });
});

describe("reviewBabyRecipes", () => {
  it("blocks recipes that use a Never item", () => {
    const foods = [...starterList(), { name: "Salmon / test fish", status: "never" as const, foodGroup: "iron", allergen: false, firstTriedAt: null }];
    const reviews = reviewBabyRecipes(foods, 8);
    for (const review of reviews.filter((item) => item.recipe.ingredients.some((ingredient) => /salmon/i.test(ingredient.name)))) {
      expect(review.excluded).toBe("not_suitable");
      expect(review.idea).toBeNull();
    }
  });

  it("excludes a tagged food the family moved to Hold back, even if renamed", () => {
    const reviews = reviewBabyRecipes(starterList({ "iron-egg": { name: "test renamed item", status: "hold_back" } }), 10);
    const eggRecipes = reviews.filter((review) => review.recipe.foods.includes("iron-egg"));
    expect(eggRecipes.length).toBeGreaterThan(0);
    for (const review of eggRecipes) expect(review.excluded).toBe("held_back");
  });

  it("respects the minimum age", () => {
    const reviews = reviewBabyRecipes(starterList(), 7);
    for (const review of reviews.filter((item) => item.recipe.minMonths === 9)) expect(review.excluded).toBe("too_young");
    expect(reviewBabyRecipes(starterList(), 9).filter((item) => item.excluded === "too_young")).toEqual([]);
  });

  it("never offers two untried allergens at once", () => {
    const reviews = reviewBabyRecipes(starterList(), 10);
    const patty = reviews.find((review) => review.recipe.key === "steamed-pork-tofu-patty");
    expect(patty?.idea?.newAllergens).toEqual(["Tofu"]);
    const salmonPasta = reviews.find((review) => review.recipe.key === "salmon-broccoli-pasta");
    expect(salmonPasta?.excluded).toBe("several_new_allergens");
    const tried = reviewBabyRecipes(starterList({ "carb-pasta": { firstTriedAt: "2030-01-01" } }), 10)
      .find((review) => review.recipe.key === "salmon-broccoli-pasta");
    expect(tried?.idea?.newAllergens).toEqual(["Salmon"]);
  });
});

describe("declared allergens", () => {
  it("count as new until a tried list item names them", () => {
    const review = (foods: BabyProposalFood[]) => reviewBabyRecipes(foods, 8).find((item) => item.recipe.key === "mango-yoghurt");
    expect(review(starterList())?.idea?.newAllergens).toEqual(["Dairy"]);
    const triedYoghurt = { name: "Plain yoghurt", status: "offer" as const, foodGroup: "other", allergen: true, firstTriedAt: "2030-01-01" };
    expect(review([...starterList(), triedYoghurt])?.idea?.newAllergens).toEqual([]);
    const untried = { ...triedYoghurt, firstTriedAt: null };
    expect(review([...starterList(), untried])?.idea?.newAllergens).toEqual(["Dairy"]);
  });
});

describe("pickBabyIdeas", () => {
  const ideasFor = (foods: BabyProposalFood[], age = 8) => reviewBabyRecipes(foods, age)
    .flatMap((review) => (review.idea ? [review.idea] : []));

  it("returns three distinct picks with at most one new allergen", () => {
    for (let week = 0; week < 60; week += 1) {
      const picks = pickBabyIdeas(ideasFor(starterList()), week);
      expect(picks.map((pick) => pick.slot)).toEqual(["iron", "new", "easy"]);
      expect(new Set(picks.map((pick) => pick.recipe.key)).size).toBe(3);
      expect(picks.flatMap((pick) => pick.newAllergens).length).toBeLessThanOrEqual(1);
      expect(picks[0].ironRich).toBe(true);
    }
  });

  it("is stable within a week and changes with the week or a shuffle", () => {
    const ideas = ideasFor(starterList());
    const keys = (week: number, shuffle = 0) => pickBabyIdeas(ideas, week, shuffle).map((pick) => pick.recipe.key).join();
    expect(keys(5)).toBe(keys(5));
    const weeks = new Set(Array.from({ length: 8 }, (_, week) => keys(week)));
    expect(weeks.size).toBeGreaterThan(1);
    const shuffles = new Set(Array.from({ length: 8 }, (_, shuffle) => keys(5, shuffle)));
    expect(shuffles.size).toBeGreaterThan(1);
  });

  it("prefers an all-tried recipe for the easy win once foods are tried", () => {
    const tried = Object.fromEntries(BABY_STARTER_FOODS.map((food) => [food.starterKey, { firstTriedAt: "2030-01-01" }]));
    const picks = pickBabyIdeas(ideasFor(starterList(tried)), 3);
    expect(picks.find((pick) => pick.slot === "easy")?.newFoods).toEqual([]);
  });

  it("returns fewer picks rather than unsafe ones when the list blocks most recipes", () => {
    const blocked = Object.fromEntries(BABY_STARTER_FOODS.filter((food) => food.foodGroup === "iron")
      .map((food) => [food.starterKey, { status: "never" as const }]));
    const picks = pickBabyIdeas(ideasFor(starterList(blocked)), 1);
    for (const pick of picks) expect(pick.recipe.foods.some((key) => key.startsWith("iron-"))).toBe(false);
  });

  it("changes week on Monday in Singapore time", () => {
    expect(babyIdeasWeek(new Date("2030-01-06T15:59:00Z"))).toBe(babyIdeasWeek(new Date("2030-01-06T10:00:00Z")));
    expect(babyIdeasWeek(new Date("2030-01-06T16:00:00Z"))).toBe(babyIdeasWeek(new Date("2030-01-06T15:59:00Z")) + 1);
  });
});
