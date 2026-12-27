import { describe, expect, it } from "vitest";
import { BABY_RECIPES } from "@/lib/baby-recipes";
import type { BabyIdea } from "@/lib/baby-proposals";
import { babyIdeaDescription, defaultMealTypeSgt, plannedLabel, todaySgt } from "./BabyMealIdeas";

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

  it.each([["2026-12-19T23:00:00.000Z", "breakfast"], ["2026-12-19T04:00:00.000Z", "lunch"], ["2026-12-19T08:00:00.000Z", "snack"], ["2026-12-19T11:00:00.000Z", "dinner"]] as const)("chooses the default SGT meal at %s", (now, expected) => {
    expect(defaultMealTypeSgt(new Date(now))).toBe(expected);
  });

  it("formats a planned date in Singapore time", () => {
    expect(plannedLabel("2026-12-20", "dinner")).toBe("Added to Sun, 20 Dec dinner.");
  });
});
