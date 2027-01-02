import { describe, expect, it } from "vitest";
import { buildCategoryResolver } from "./ingredient-category";

describe("buildCategoryResolver", () => {
  const resolve = buildCategoryResolver([
    { name: "Garlic", category: "aromatic" },
    { name: "Jasmine rice", category: "grain" },
    { name: "Glutinous rice", category: "grain" },
    { name: "Chili oil", category: "condiment" },
    { name: "Chili powder", category: "spice" },
    { name: "Turmeric powder", category: "aromatic" },
  ]);

  it("matches catalog names without case or whitespace differences", () => {
    expect(resolve("  GARLIC  ")).toBe("aromatic");
  });

  it("resolves vocabulary aliases and plurals to catalog names", () => {
    expect(resolve("garlic cloves")).toBe("aromatic");
  });

  it("uses an unambiguous last-word category", () => {
    expect(resolve("rice")).toBe("grain");
  });

  it("returns null for ambiguous last words and unknown names", () => {
    expect(resolve("powder")).toBeNull();
    expect(resolve("mystery ingredient")).toBeNull();
  });
});
