import { describe, expect, it } from "vitest";
import { babyFitCopy, isBabyFriendly } from "@/lib/baby-fit-copy";
import type { BabyFit, BabyFitFood } from "@/lib/baby-fork";
import { babyGuidance } from "@/lib/baby-guidance";
import { buildBabyVersion } from "@/lib/baby-version";
import { BABY_STARTER_FOODS } from "@/lib/baby-starter-foods";

const BABY_STARTER_FOODS_FOR_TEST = (): BabyFitFood[] =>
  BABY_STARTER_FOODS.map((food) => ({ name: food.name, status: food.status, foodGroup: food.foodGroup, allergen: food.allergen ?? null }));

const base: BabyFit = { verdict: "fits", forkBeforeStep: null, leaveOut: [], blockers: [], ironRich: false, newAllergens: [] };

describe("babyFitCopy", () => {
  it("describes each verdict", () => {
    expect(babyFitCopy(base)).toMatchObject({ short: "Baby: fits as is", tone: "good", leaveOut: null });
    expect(babyFitCopy({ ...base, verdict: "fork", forkBeforeStep: 4, leaveOut: [{ name: "Salt", reason: "hold_back", stepIndex: 4 }, { name: "salt", reason: "hold_back", stepIndex: 5 }] }))
      .toMatchObject({ short: "Baby: portion out before step 5", leaveOut: "Leave out of baby's portion: Salt, salt", tone: "action" });
    expect(babyFitCopy({ ...base, verdict: "adjust", leaveOut: [{ name: "Soy sauce", reason: "hold_back", stepIndex: 0 }] }).short)
      .toBe("Baby: cook a separate portion");
    expect(babyFitCopy({ ...base, verdict: "not_suitable", blockers: [{ name: "x", matched: "Test bean X" }], newAllergens: ["Egg"] }))
      .toMatchObject({ tone: "blocked", detail: "Not for baby: uses Test bean X, which is on your Never list.", allergen: null });
  });

  it("mentions untried allergens", () => {
    expect(babyFitCopy({ ...base, newAllergens: ["Egg"] }).allergen).toBe("New for baby: Egg. Offer it early in the day, one new allergen at a time, and watch for a reaction.");
  });

  it("filters baby-friendly recipes", () => {
    expect(isBabyFriendly(base)).toBe(true);
    expect(isBabyFriendly({ ...base, verdict: "fork" })).toBe(true);
    expect(isBabyFriendly({ ...base, verdict: "adjust" })).toBe(false);
    expect(isBabyFriendly(undefined)).toBe(false);
  });
});

// 2027-01-01: the short label and the Baby version panel used to disagree.
describe("label follows the Baby version", () => {
  const foods = BABY_STARTER_FOODS_FOR_TEST();
  const guide = (ing: string[], steps: string[]) =>
    babyGuidance(ing.map((name) => ({ name })), steps.map((content, i) => ({ content, stepNumber: i + 1 })), foods);

  it("soy-braised pork: one pot, soy left out, portion out at the end", () => {
    const g = guide(["pork belly", "dark soy sauce", "garlic", "water"], ["Blanch the pork", "Fry garlic, add pork and dark soy sauce", "Add water and braise 1 hour"]);
    const version = buildBabyVersion(
      ["pork belly", "dark soy sauce", "garlic", "water"].map((name) => ({ name })),
      ["Blanch the pork", "Fry garlic, add pork and dark soy sauce", "Add water and braise 1 hour"].map((content, i) => ({ content, stepNumber: i + 1 })),
      foods
    );
    expect(g.mode).toBe(version.mode);
    expect(babyFitCopy(g).detail).toBe(version.headline);
  });

  it("chicken porridge with stock is one pot with water, not a separate portion", () => {
    const g = guide(["rice", "chicken", "chicken stock", "ginger"], ["Boil rice in chicken stock", "Add chicken and ginger, simmer 30 min"]);
    expect(g.mode).toBe("same_pot");
    expect(babyFitCopy(g).short).toBe("Baby: one pot, portion out at the end");
    expect(babyFitCopy(g).detail).not.toMatch(/Seasoning goes in early/);
  });
});
