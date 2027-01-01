import { describe, expect, it } from "vitest";
import {
  localSuggestions,
  mergeSuggestions,
  minutesInStep,
  parseAiSuggestions,
} from "./recipe-details-autofill";
import { mainIngredientNames } from "./recipe-context";

describe("minutesInStep", () => {
  it("reads minutes, hours, ranges and words", () => {
    expect(minutesInStep("Simmer for 30 min")).toBe(30);
    expect(minutesInStep("Boil 1 hour then 15 minutes more")).toBe(75);
    expect(minutesInStep("Fry 20-25 minutes")).toBe(25);
    expect(minutesInStep("Braise half an hour")).toBe(30);
    expect(minutesInStep("Steam 1.5 hrs")).toBe(90);
  });
  it("skips soaking, marinating and resting", () => {
    expect(minutesInStep("Marinate 2 hours")).toBe(0);
    expect(minutesInStep("Soak the beans overnight")).toBe(0);
  });
  it("ignores words that only look like numbers", () => {
    expect(minutesInStep("Add 2 medium onions")).toBe(0);
    expect(minutesInStep("Add the tea leaves")).toBe(0);
  });
});

describe("mainIngredientNames", () => {
  it("drops staples and keeps recipe order", () => {
    expect(
      mainIngredientNames(["Salt", "Pork belly (skin on)", "Garlic", "Light soy sauce", "Daikon, cubed", "Carrot", "Eggs"])
    ).toEqual(["Pork belly", "Daikon", "Carrot"]);
  });
  it("falls back to the first names when all are staples", () => {
    expect(mainIngredientNames(["Salt", "Water"])).toEqual(["Salt", "Water"]);
  });
});

describe("localSuggestions", () => {
  it("builds a summary and cook time", () => {
    expect(
      localSuggestions({
        title: "Stew soup",
        ingredients: [{ name: "Pork ribs" }, { name: "Salt" }, { name: "Lotus root" }],
        instructions: ["Blanch ribs 5 min", "Simmer 1 hour"],
      })
    ).toEqual({ description: "Pork ribs and lotus root.", cookTime: 65 });
  });
});

describe("parseAiSuggestions", () => {
  it("keeps valid values and drops invalid ones", () => {
    const out = parseAiSuggestions(
      '```json\n{"summary":"Pork ribs simmered with lotus root","cuisine":"cantonese","prepMinutes":15,"cookMinutes":"90","yield":"4 servings"}\n```'
    );
    expect(out).toEqual({
      description: "Pork ribs simmered with lotus root",
      cuisine: "Cantonese",
      prepTime: 15,
      cookTime: 90,
      yield: "4 servings",
    });
  });
  it("rejects unknown cuisines, bad minutes and junk", () => {
    expect(parseAiSuggestions('{"cuisine":"Martian","prepMinutes":-3,"cookMinutes":99999}')).toEqual({});
    expect(parseAiSuggestions("not json")).toEqual({});
  });
});

describe("mergeSuggestions", () => {
  it("prefers AI and fills gaps locally", () => {
    expect(mergeSuggestions({ description: "AI" }, { description: "local", cookTime: 30 })).toEqual({
      description: "AI",
      cookTime: 30,
    });
  });
});
