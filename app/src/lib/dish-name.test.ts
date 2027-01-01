import { describe, expect, it } from "vitest";
import { findSimilarDishes, hasSameName, isPlaceholderTitle, suggestDishNames } from "./dish-name";

const library = [
  { id: 1, title: "Fried chicken" },
  { id: 2, title: "Chicken rice" },
  { id: 3, title: "Untitled recipe" },
  { id: 4, title: "炸鸡" },
  { id: 5, title: "Tomato egg" },
];
const matches = (title: string, excludeId?: number) =>
  findSimilarDishes(title, library, { excludeId }).map((m) => [m.dish.id, m.match]);

describe("findSimilarDishes", () => {
  it.each(["fried chicken", " Fried  Chicken! ", "Chicken, fried", "My fried chickens"])(
    "treats %s as the same name",
    (title) => expect(matches(title)).toEqual([[1, "same"]])
  );

  it("flags a longer variation and a typo as similar", () => {
    expect(matches("Mum's spicy fried chicken")).toEqual([[1, "similar"]]);
    expect(matches("Frid chicken")).toEqual([[1, "similar"]]);
  });

  it("does not match on one shared word", () => {
    expect(matches("Chicken curry")).toEqual([]);
    expect(matches("Chicken")).toEqual([]);
  });

  it("keeps possessives from different people similar, not the same", () => {
    const own = [{ id: 9, title: "Mum's fried chicken" }];
    expect(findSimilarDishes("Dad's fried chicken", own)).toEqual([]);
    expect(findSimilarDishes("Mum's fried chicken", own)[0].match).toBe("same");
  });

  it("handles Chinese names", () => {
    expect(matches("炸鸡")).toEqual([[4, "same"]]);
    expect(matches("妈妈炸鸡")).toEqual([[4, "similar"]]);
    expect(matches("鸡饭")).toEqual([]);
  });

  it("ignores the dish itself, placeholders and blanks", () => {
    expect(matches("Fried chicken", 1)).toEqual([]);
    expect(matches("Untitled recipe")).toEqual([]);
    expect(matches("  ")).toEqual([]);
    expect(isPlaceholderTitle("Untitled Recipe")).toBe(true);
  });

  it("puts exact matches first", () => {
    const list = [{ id: 1, title: "Spicy fried chicken" }, { id: 2, title: "Fried chicken" }];
    expect(findSimilarDishes("fried chicken", list).map((m) => m.dish.id)).toEqual([2, 1]);
    expect(hasSameName("fried chicken", list)).toBe(true);
  });
});

describe("suggestDishNames", () => {
  it("offers free names, the family member first", () => {
    const names = suggestDishNames("Fried chicken", library, { familyMember: "Auntie Mei" });
    expect(names[0]).toBe("Auntie Mei's fried chicken");
    expect(names).toContain("Mum's fried chicken");
    expect(names).toHaveLength(4);
  });

  it("skips names that are taken or already say it", () => {
    const taken = [...library, { id: 8, title: "mum's fried chicken" }];
    expect(suggestDishNames("Fried chicken", taken)).not.toContain("Mum's fried chicken");
    expect(suggestDishNames("Spicy fried chicken", library).join()).not.toContain("Spicy spicy");
  });

  it("keeps proper names and suggests in Chinese for Chinese names", () => {
    expect(suggestDishNames("Hainanese Chicken Rice", [])[0]).toBe("Mum's Hainanese Chicken Rice");
    expect(suggestDishNames("炸鸡", library)[0]).toBe("妈妈的炸鸡");
  });
});
