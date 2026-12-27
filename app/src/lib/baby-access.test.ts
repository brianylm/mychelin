import { describe, expect, it } from "vitest";
import { canAccessBabyProfile } from "./baby-access";

describe("pure baby profile access rules", () => {
  it("always permits the owner, including when households are disabled", () => {
    expect(canAccessBabyProfile(1, 1, false, null, false)).toBe(true);
  });

  it("requires enabled households, a live viewer household and current owner membership", () => {
    expect(canAccessBabyProfile(2, 1, true, 10, true)).toBe(true);
    expect(canAccessBabyProfile(2, 1, false, 10, true)).toBe(false);
    expect(canAccessBabyProfile(2, 1, true, null, true)).toBe(false);
    expect(canAccessBabyProfile(2, 1, true, 10, false)).toBe(false);
    expect(canAccessBabyProfile(3, 1, true, null, false)).toBe(false);
  });
});
