import { describe, expect, it } from "vitest";
import { classifyBabyFit, containsPhrase, foodAliases, normalizeFoodText, type BabyFitFood } from "@/lib/baby-fork";

const foods: BabyFitFood[] = [
  { name: "Test meat A", status: "offer", foodGroup: "iron" },
  { name: "Test egg", status: "offer", foodGroup: "iron", allergen: true, firstTriedAt: null },
  { name: "Test grain", status: "offer", foodGroup: "carb", allergen: true, firstTriedAt: "2026-10-01" },
  { name: "Salt", status: "hold_back", foodGroup: "other" },
  { name: "Soy sauce", status: "hold_back", foodGroup: "other" },
  { name: "Test bean X / test paste Y", status: "never", foodGroup: "other" },
];

const steps = (...lines: string[]) => lines.map((content, index) => ({ content, stepNumber: index + 1 }));

describe("text helpers", () => {
  it("matches whole words with plurals and normalizes soya", () => {
    expect(containsPhrase(normalizeFoodText("Two chillies, chopped"), "chilli")).toBe(true);
    expect(containsPhrase(normalizeFoodText("Ham hock"), "hamburger")).toBe(false);
    expect(containsPhrase(normalizeFoodText("Shampoo"), "ham")).toBe(false);
    expect(containsPhrase(normalizeFoodText("Add carrots"), "carrot")).toBe(true);
    expect(containsPhrase(normalizeFoodText("Cut beef into cubes"), "stock cube")).toBe(false);
    expect(containsPhrase(normalizeFoodText("Light Soya Sauce"), "soy sauce")).toBe(true);
    expect(containsPhrase(normalizeFoodText("Soy milk"), "soy sauce")).toBe(false);
  });

  it("splits aliases", () => {
    expect(foodAliases("Test bean X / test paste Y")).toEqual(["test bean x", "test paste y"]);
  });
});

describe("classifyBabyFit", () => {
  it("fits when nothing is held back", () => {
    const fit = classifyBabyFit(
      [{ name: "Test meat A" }, { name: "Carrot" }],
      steps("Cut carrot", "Steam test meat A and carrot"),
      foods,
    );
    expect(fit.verdict).toBe("fits");
    expect(fit.ironRich).toBe(true);
    expect(fit.leaveOut).toEqual([]);
  });

  it("forks before the first step that uses a held-back item, after something is cooked", () => {
    const fit = classifyBabyFit(
      [{ name: "Test meat A" }, { name: "Light soy sauce" }],
      steps("Pan fry test meat A", "Add water and simmer", "Add light soy sauce", "Serve"),
      foods,
    );
    expect(fit.verdict).toBe("fork");
    expect(fit.forkBeforeStep).toBe(2);
    expect(fit.leaveOut).toEqual([{ name: "Light soy sauce", reason: "hold_back", stepIndex: 2 }]);
  });

  it("orders steps by step number", () => {
    const fit = classifyBabyFit(
      [{ name: "Salt" }],
      [{ content: "Add salt", stepNumber: 3 }, { content: "Boil water", stepNumber: 1 }, { content: "Cook test meat A", stepNumber: 2 }],
      foods,
    );
    expect(fit).toMatchObject({ verdict: "fork", forkBeforeStep: 2 });
  });

  it("needs an adjusted cook when seasoning comes before any cooking", () => {
    const fit = classifyBabyFit(
      [{ name: "Test meat A" }, { name: "Soy sauce" }],
      steps("Marinate test meat A with soy sauce", "Pan fry"),
      foods,
    );
    expect(fit.verdict).toBe("adjust");
    expect(fit.forkBeforeStep).toBeNull();
  });

  it("finds held-back items that appear only in step text", () => {
    const fit = classifyBabyFit(
      [{ name: "Pumpkin" }],
      steps("Roast pumpkin", "Season with salt to taste"),
      foods,
    );
    expect(fit).toMatchObject({ verdict: "fork", forkBeforeStep: 1 });
    expect(fit.leaveOut[0]).toMatchObject({ name: "salt", reason: "hold_back" });
  });

  it("treats unknown sauces and pastes as kept out", () => {
    const fit = classifyBabyFit(
      [{ name: "Test meat A" }, { name: "Mystery sauce" }, { name: "Odd paste" }],
      steps("Boil test meat A", "Stir in mystery sauce and odd paste"),
      foods,
    );
    expect(fit.verdict).toBe("fork");
    expect(fit.leaveOut.map((item) => item.reason)).toEqual(["unknown_seasoning", "unknown_seasoning"]);
  });

  it("keeps the ingredient when only its note mentions a seasoning", () => {
    const fit = classifyBabyFit(
      [{ name: "Test meat A", notes: "season with salt" }],
      steps("Season test meat A", "Fry test meat A"),
      foods,
    );
    expect(fit.leaveOut).toEqual([{ name: "salt", reason: "hold_back", stepIndex: 0 }]);
    expect(fit.ironRich).toBe(true);
  });

  it("blocks a never item in the ingredient list, its notes or the steps", () => {
    expect(classifyBabyFit([{ name: "Test paste Y" }], steps("Fry"), foods).verdict).toBe("not_suitable");
    expect(classifyBabyFit([{ name: "Sauce", notes: "made with test bean x" }], steps("Fry"), foods).verdict).toBe("not_suitable");
    const fit = classifyBabyFit([{ name: "Test meat A" }], steps("Fry test meat A", "Add a spoon of test bean X"), foods);
    expect(fit.verdict).toBe("not_suitable");
    expect(fit.blockers).toEqual([{ name: "test bean x", matched: "Test bean X / test paste Y" }]);
  });

  it("never lets a fork override a never item", () => {
    const fit = classifyBabyFit([{ name: "Salt" }, { name: "Test bean X" }], steps("Boil", "Add salt", "Add test bean X"), foods);
    expect(fit.verdict).toBe("not_suitable");
  });

  it("lists untried allergens and ignores tried ones", () => {
    const fit = classifyBabyFit([{ name: "Test egg" }, { name: "Test grain" }], steps("Steam"), foods);
    expect(fit.newAllergens).toEqual(["Test egg"]);
  });

  it("prefers a held-back match over an offer match", () => {
    const list: BabyFitFood[] = [...foods, { name: "Runny test egg", status: "hold_back", foodGroup: "iron" }];
    const fit = classifyBabyFit([{ name: "Runny test egg" }], steps("Boil water", "Add runny test egg"), list);
    expect(fit.newAllergens).toEqual([]);
    expect(fit.leaveOut[0]).toMatchObject({ reason: "hold_back", stepIndex: 1 });
  });

  it("reports adjust when a kept-out item is in no step", () => {
    const fit = classifyBabyFit([{ name: "Soy sauce" }], steps("Fry test meat A"), foods);
    expect(fit.verdict).toBe("adjust");
    expect(fit.leaveOut[0].stepIndex).toBeNull();
  });
});

// 2027-01-01: B's G6PD Never item missed "toban djan" (rated fits) and
// "broad bean paste" / "chilli bean paste" (only "cook separately").
describe("Never item names for G6PD", () => {
  const g6pd = [{ name: "Broad beans / fava / kacang parang / doubanjiang", status: "never" as const, foodGroup: "Other" }];
  const verdictFor = (ingredient: string, step = `Fry ${ingredient} with the pork`) =>
    classifyBabyFit([{ name: ingredient }, { name: "pork" }], [{ content: step, stepNumber: 1 }], g6pd).verdict;

  it.each([
    "doubanjiang", "toban djan", "tobanjan", "broad bean paste", "chilli bean paste", "chili bean sauce",
    "Pixian broad bean paste", "fava beans", "broad bean", "kacang parang", "豆瓣酱", "郫县豆瓣",
  ])("blocks %s", (ingredient) => {
    expect(verdictFor(ingredient)).toBe("not_suitable");
  });

  it("a Never item naming only the bean also blocks the pastes made from it", () => {
    const favaOnly = [{ name: "Broad beans / fava", status: "never" as const, foodGroup: "other" }];
    for (const paste of ["toban djan", "chilli bean paste", "doubanjiang", "豆瓣酱"]) {
      expect(
        classifyBabyFit([{ name: paste }], [{ content: `Fry ${paste}`, stepNumber: 1 }], favaOnly).verdict
      ).toBe("not_suitable");
    }
    const pasteOnly = [{ name: "Doubanjiang", status: "never" as const, foodGroup: "other" }];
    expect(classifyBabyFit([{ name: "fava beans" }], [{ content: "Boil fava beans", stepNumber: 1 }], pasteOnly).verdict).toBe("not_suitable");
  });

    it("blocks a bean paste named only in the steps", () => {
    expect(
      classifyBabyFit([{ name: "pork" }], [{ content: "Fry 1 tbsp toban djan until red", stepNumber: 1 }], g6pd).verdict
    ).toBe("not_suitable");
  });

  it.each(["green beans", "bean sprouts", "black bean sauce", "soybeans", "mung beans", "sweet bean sauce"])(
    "does not block %s",
    (ingredient) => {
      expect(verdictFor(ingredient)).not.toBe("not_suitable");
    }
  );
});

describe("containsPhrase plurals", () => {
  it("matches singular and plural both ways", () => {
    expect(containsPhrase(normalizeFoodText("broad bean paste"), "broad beans")).toBe(true);
    expect(containsPhrase(normalizeFoodText("2 tomatoes"), "tomato")).toBe(true);
    expect(containsPhrase(normalizeFoodText("1 tomato, diced"), "tomatoes")).toBe(true);
    expect(containsPhrase(normalizeFoodText("watercress"), "cress")).toBe(false);
  });
});

describe("Leave out of baby's portion", () => {
  it("keeps an item out of the baby's portion exactly like Not yet", () => {
    const base = [{ name: "Test meat A", status: "offer" as const, foodGroup: "iron" }];
    const ing = [{ name: "Test meat A" }, { name: "Salt" }];
    const steps = [{ content: "Boil test meat A", stepNumber: 1 }, { content: "Add salt", stepNumber: 2 }];
    const notYet = classifyBabyFit(ing, steps, [...base, { name: "Salt", status: "hold_back" as const, foodGroup: "other" }]);
    const leaveOut = classifyBabyFit(ing, steps, [...base, { name: "Salt", status: "leave_out" as const, foodGroup: "other" }]);
    expect(leaveOut).toEqual(notYet);
    expect(leaveOut.leaveOut.map((item) => item.name)).toContain("Salt");
  });
});
