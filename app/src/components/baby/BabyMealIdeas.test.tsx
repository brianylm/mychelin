import { describe, expect, it } from "vitest";
import { BABY_RECIPES } from "@/lib/baby-recipes";
import type { BabyIdea } from "@/lib/baby-proposals";
import { babyIdeaDescription, todaySgt } from "./BabyMealIdeas";

const idea: BabyIdea = {
  recipe: BABY_RECIPES[0],
  ironRich: true,
  newFoods: [],
  newAllergens: [],
};

describe("BabyMealIdeas helpers", () => {
  it("builds a recipe description with serving, adult tip and keeping guidance", () => {
    expect(babyIdeaDescription(idea, "6-8")).toBe(
      `${idea.recipe.summary}\n\nHow to serve: ${idea.recipe.serve["6-8"]}\n\nFor the adults: ${idea.recipe.adultTip}\n\nKeeping: ${idea.recipe.store}`,
    );
  });

  it("formats today's date in Singapore time", () => {
    expect(todaySgt(new Date("2026-12-18T18:30:00.000Z"))).toBe("2026-12-19");
  });
});
