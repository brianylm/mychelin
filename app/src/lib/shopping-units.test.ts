import { describe, expect, it } from "vitest";
import { displayUnit } from "./shopping-units";

describe("displayUnit", () => {
  it("pluralises count units when quantity is not one", () => {
    expect(displayUnit(3, "clove")).toBe("cloves");
    expect(displayUnit(2, "leaf")).toBe("leaves");
    expect(displayUnit(4, "bunch")).toBe("bunches");
    expect(displayUnit(2, "pinch")).toBe("pinches");
    expect(displayUnit(3, "egg")).toBe("eggs");
  });

  it("keeps singular and already-plural units unchanged", () => {
    expect(displayUnit(1, "clove")).toBe("clove");
    expect(displayUnit(3, "cloves")).toBe("cloves");
    expect(displayUnit(1, "leaves")).toBe("leaves");
  });

  it("leaves non-count units and missing values unchanged", () => {
    expect(displayUnit(3, "g")).toBe("g");
    expect(displayUnit(2, "tbsp")).toBe("tbsp");
    expect(displayUnit(null, "clove")).toBe("clove");
    expect(displayUnit(2, null)).toBe("");
  });
});
