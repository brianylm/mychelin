import { describe, expect, it } from "vitest";
import { BABY_STARTER_FOODS } from "./baby-starter-foods";
import { babyPortionShape, buildBabyVersion } from "./baby-version";
import type { BabyFitFood } from "./baby-fork";

const foods: BabyFitFood[] = BABY_STARTER_FOODS.map((food) => ({ ...food, firstTriedAt: null }));
const ing = (...names: string[]) => names.map((name) => ({ name }));
const steps = (...contents: string[]) => contents.map((content, index) => ({ content, stepNumber: index + 1 }));
const allNotes = (version: ReturnType<typeof buildBabyVersion>) => [
  ...version.swaps, ...version.steps.flatMap((step) => step.notes), ...version.finalNotes,
].join("\n");

describe("buildBabyVersion", () => {
  it("keeps Never items blocking", () => {
    const version = buildBabyVersion(ing("Test bean A", "Pork mince"), steps("Fry the pork mince.", "Add the test bean A."),
      [...foods, { name: "Test bean A / test alias", status: "never", foodGroup: "other" }]);
    expect(version.mode).toBe("not_suitable");
    expect(version.blockers).toEqual(["Test bean A / test alias"]);
    expect(version.headline).toContain("Never list");
    expect(version.steps.every((step) => step.notes.length === 0)).toBe(true);
  });

  it("leaves a recipe that already fits unchanged", () => {
    const version = buildBabyVersion(ing("Pork mince", "Carrot"), steps("Steam the pork mince and carrot for 15 minutes."), foods);
    expect(version.mode).toBe("fits");
  });

  it("splits before a marinade and names the meat in that step", () => {
    const version = buildBabyVersion(
      ing("Bak tao", "Potatoes", "Light soy sauce", "Sugar"),
      steps("Slice the bak tao.", "Peel the potatoes.", "Season pork with light soy sauce and sugar.", "Fry the pork and potatoes."),
      foods,
    );
    expect(version.mode).toBe("split");
    expect(version.steps[2].notes[0]).toContain("set aside the baby's share of pork");
    expect(version.steps[2].notes[0]).toContain("Light soy sauce and Sugar");
  });

  it("cooks the baby's share separately when seasoning is mixed in at the very start", () => {
    const version = buildBabyVersion(ing("Eggs", "Chye poh"), steps("Mix the chye poh and eggs in a bowl.", "Fry in hot oil."), foods);
    expect(version.mode).toBe("separate");
    expect(version.steps[0].notes[0]).toContain("share of egg");
  });

  it("moves condiments added while cooking to the adults' portion at the end", () => {
    const version = buildBabyVersion(
      ing("Chicken thigh", "Onion", "Dark soy sauce"),
      steps("Fry the onion until soft.", "Add the chicken thigh and fry for 5 minutes.", "Add dark soy sauce and simmer 20 minutes."),
      foods,
    );
    expect(version.mode).toBe("same_pot");
    expect(version.steps[2].notes).toEqual(["Baby: leave out Dark soy sauce here; the adults add it later."]);
    expect(version.finalNotes[0]).toContain("Then add Dark soy sauce to the adults' portion.");
  });

  it("forks before a paste once a main food is cooked", () => {
    const version = buildBabyVersion(
      ing("Beef", "Carrot", "Salt", "Japanese curry mix"),
      steps("Brown the beef in oil.", "Add the carrot and salt, then simmer 30 minutes.", "Stir in the Japanese curry mix and simmer 5 minutes."),
      foods,
    );
    expect(version.mode).toBe("fork");
    expect(version.steps[1].notes).toEqual(["Baby: leave out Salt here; the adults add it later."]);
    expect(version.steps[2].notes[0]).toContain("take the baby's portion out (before Japanese curry mix). Then add Salt to the adults' portion.");
  });

  it("cooks separately when a paste is the base before any main food is cooked", () => {
    const version = buildBabyVersion(
      ing("Chicken thigh", "Chilli paste"),
      steps("Heat oil and fry the chilli paste until fragrant.", "Add the chicken thigh and simmer 20 minutes."),
      foods,
    );
    expect(version.mode).toBe("separate");
    expect(version.steps[0].notes[0]).toContain("Chilli paste is added before the main ingredients are cooked");
    expect(version.steps[0].notes[0]).toContain("chicken thigh");
  });

  it("swaps listed stock for water and never mixes the swap with the homemade note", () => {
    const version = buildBabyVersion(
      ing("Pork belly", "Napa cabbage", "Chicken stock"),
      steps("Cut the pork belly and cabbage.", "Cover with water and add chicken stock bullion.", "Boil for 15 minutes."),
      foods,
    );
    expect(version.swaps).toHaveLength(1);
    expect(version.swaps[0]).toContain("Use plain water instead of Chicken stock");
    expect(version.mode).toBe("same_pot");
  });

  it("treats a broth only named in the steps as homemade, with a note", () => {
    const version = buildBabyVersion(
      ing("Fish bones", "Fish fillet"),
      steps("Boil the fish bones into a broth for 30 minutes.", "Steam the fish fillet for 8 minutes."),
      foods,
    );
    expect(version.swaps).toEqual(["If the broth is bought or salted, use plain water for the baby's share; a homemade unsalted broth is fine."]);
  });

  it("asks the parent to check items the steps never mention, without suggesting one pot", () => {
    const version = buildBabyVersion(ing("Fish paste", "Water"), steps("Shape into balls and boil for 5 minutes."), foods);
    expect(version.mode).toBe("check");
    expect(version.check).toBe(true);
    expect(version.headline).toContain("Fish paste");
    expect(allNotes(version)).not.toContain("take the baby's portion out");
  });

  it("puts unplaced table condiments on the adults' portion only", () => {
    const version = buildBabyVersion(ing("Bean curd skin", "Light soya sauce"), steps("Deep fry the bean curd skin until crisp."), foods);
    expect(version.mode).toBe("same_pot");
    expect(version.finalNotes).toContain("Adults: add Light soya sauce to your portion only.");
  });

  it("never treats dessert sugar as something to add later", () => {
    const version = buildBabyVersion(ing("Flour", "Icing sugar", "Salted butter"), steps("Bake at 180°C for 20 minutes."), foods);
    expect(version.mode).toBe("check");
    expect(version.unresolved).toEqual(["Icing sugar", "Salted butter"]);
  });

  it("never leaves a kept-out item unmentioned in the baby notes", () => {
    const recipes = [
      { ingredients: ing("Pork mince", "Salt", "Oyster sauce", "Chilli padi"),
        steps: steps("Fry the pork mince.", "Add salt and oyster sauce.", "Add chilli padi and fry 1 minute.") },
      { ingredients: ing("Salmon", "Light soy sauce", "Sugar"),
        steps: steps("Mix light soy sauce and sugar into a sauce.", "Pan fry the salmon.", "Pour the sauce over the salmon.") },
    ];
    for (const recipe of recipes) {
      const text = allNotes(buildBabyVersion(recipe.ingredients, recipe.steps, foods)).toLowerCase();
      for (const name of ["salt", "oyster sauce", "chilli padi", "light soy sauce", "sugar"]) {
        if (recipe.ingredients.some((item) => item.name.toLowerCase() === name)) expect(text, name).toContain(name);
      }
    }
  });
});

describe("babyPortionShape", () => {
  it("matches the grasp stage", () => {
    expect(babyPortionShape(7)).toContain("finger-length strips");
    expect(babyPortionShape(10)).toContain("pea-size");
    expect(babyPortionShape(14)).toContain("bite-size");
  });
});
