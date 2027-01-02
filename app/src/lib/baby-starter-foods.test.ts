import { describe, expect, it } from "vitest";
import {
  BABY_STARTER_FOODS, LEAVE_OUT_STARTER_KEYS, isBabyFoodGroup, isBabyFoodStatus, isValidBirthMonth,
  missingBabyStarterFoods, validateBabyFoodInput,
} from "./baby-starter-foods";

describe("baby food validation", () => {
  it("accepts only the six groups and three statuses", () => {
    for (const group of ["iron", "vegetable", "carb", "fruit", "fat", "other"]) expect(isBabyFoodGroup(group)).toBe(true);
    for (const status of ["offer", "hold_back", "leave_out", "never"]) expect(isBabyFoodStatus(status)).toBe(true);
    for (const value of [null, 1, {}, "unknown", "", " iron "]) expect(isBabyFoodGroup(value)).toBe(false);
    for (const value of [null, 1, {}, "other", "", "Offer"]) expect(isBabyFoodStatus(value)).toBe(false);
  });

  it("validates month format and the inclusive 36-month UTC window", () => {
    const now = new Date("2030-01-01T00:00:00Z");
    for (const value of ["2030-01", "2029-12", "2027-01"]) expect(isValidBirthMonth(value, now)).toBe(true);
    for (const value of ["2030-02", "2026-12", "2029-00", "2029-13", "2029-1", " 2029-01", "2029-01-01", null, 2030]) {
      expect(isValidBirthMonth(value, now)).toBe(false);
    }
  });

  it("trims allowed fields and ignores ownership and starter metadata", () => {
    expect(validateBabyFoodInput({ name: " test food A ", foodGroup: " iron ",
      serveNote: " test note ", status: " never ", note: " note ", allergen: true,
      firstTriedAt: " 2030-01-01 ", babyProfileId: 2, source: "starter", starterKey: "test" })).toEqual({
      data: { name: "test food A", foodGroup: "iron", serveNote: "test note", status: "never",
        note: "note", allergen: true, firstTriedAt: "2030-01-01" },
    });
  });

  it("rejects malformed, missing, too long and incorrectly typed fields", () => {
    const invalid: unknown[] = [null, [], "text", {}, { name: " ", foodGroup: "iron" },
      { name: "test food A", foodGroup: "unknown" }, { name: "a".repeat(81), foodGroup: "iron" },
      ...["serveNote", "note"].map((field) => ({ name: "test food A", foodGroup: "iron", [field]: "a".repeat(301) })),
      ...[{ allergen: "true" }, { status: "other" }, { firstTriedAt: "2030-02-30" },
        { firstTriedAt: "2030-01-01T00:00:00Z" }, { note: null }, { name: 1 }]
        .map((fields) => ({ name: "test food A", foodGroup: "iron", ...fields })),
    ];
    for (const value of invalid) expect(validateBabyFoodInput(value).error).toBeDefined();
    expect(validateBabyFoodInput({ name: "a".repeat(80), foodGroup: "iron", note: "a".repeat(300),
      serveNote: "a".repeat(300), firstTriedAt: null }).error).toBeUndefined();
  });

  it("allows clearing optional fields and partial edits, but rejects empty edits", () => {
    expect(validateBabyFoodInput({ note: "", serveNote: "", firstTriedAt: null, allergen: false }, true).data)
      .toEqual({ note: "", serveNote: "", firstTriedAt: null, allergen: false });
    expect(validateBabyFoodInput({}, true).error).toBeDefined();
    expect(validateBabyFoodInput({ source: "starter" }, true).error).toBeDefined();
  });
});

describe("starter identity and missing items", () => {
  it("stores seasonings and ungrouped hold-back items as Other", () => {
    for (const key of ["salt", "soy-sauce", "oyster-sauce", "fish-sauce", "stock-cubes",
      "msg", "sugar", "honey", "chilli", "cooking-wine", "whole-round-foods"]) {
      expect(BABY_STARTER_FOODS.find((food) => food.starterKey === `hold-${key}`)?.foodGroup).toBe("other");
    }
    expect(validateBabyFoodInput({ name: "test food A", foodGroup: "other" }).error).toBeUndefined();
  });
  it("has 46 unique identities, including two separate group entries for the repeated item", () => {
    expect(BABY_STARTER_FOODS).toHaveLength(46);
    expect(new Set(BABY_STARTER_FOODS.map((food) => food.starterKey)).size).toBe(46);
    expect(BABY_STARTER_FOODS.filter((food) => food.status === "hold_back")).toHaveLength(7);
    expect(BABY_STARTER_FOODS.filter((food) => food.status === "leave_out").map((food) => food.starterKey)).toEqual([...LEAVE_OUT_STARTER_KEYS]);
    expect(BABY_STARTER_FOODS.filter((food) => food.status === "never")).toHaveLength(0);
    expect(["iron", "vegetable", "carb", "fruit", "fat"].map((group) =>
      BABY_STARTER_FOODS.filter((food) => food.status === "offer" && food.foodGroup === group).length))
      .toEqual([8, 9, 5, 5, 3]);
    expect(BABY_STARTER_FOODS.every((food) => isBabyFoodGroup(food.foodGroup))).toBe(true);
    for (const key of ["iron-egg", "iron-salmon", "iron-threadfin", "iron-cod", "iron-tofu",
      "carb-pasta", "carb-toast-fingers", "fat-peanut-butter"]) {
      expect(BABY_STARTER_FOODS.find((food) => food.starterKey === key)?.allergen).toBe(true);
    }
  });

  it("compares only starterKey, leaving edits and custom items alone", () => {
    const first = BABY_STARTER_FOODS[0];
    const edited = { starterKey: first.starterKey, name: "test food A", status: "never" };
    expect(missingBabyStarterFoods([])).toEqual(BABY_STARTER_FOODS);
    expect(missingBabyStarterFoods([edited, { starterKey: null }, { starterKey: "test-key" }]))
      .toEqual(BABY_STARTER_FOODS.slice(1));
    expect(missingBabyStarterFoods(BABY_STARTER_FOODS)).toEqual([]);
    expect(missingBabyStarterFoods(BABY_STARTER_FOODS.slice(1))).toEqual([first]);
  });
});
