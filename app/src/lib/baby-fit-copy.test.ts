import { describe, expect, it } from "vitest";
import { babyFitCopy, isBabyFriendly } from "@/lib/baby-fit-copy";
import type { BabyFit } from "@/lib/baby-fork";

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
    expect(babyFitCopy({ ...base, newAllergens: ["Egg"] }).allergen).toBe("New for baby: Egg. Offer it on its own first.");
  });

  it("filters baby-friendly recipes", () => {
    expect(isBabyFriendly(base)).toBe(true);
    expect(isBabyFriendly({ ...base, verdict: "fork" })).toBe(true);
    expect(isBabyFriendly({ ...base, verdict: "adjust" })).toBe(false);
    expect(isBabyFriendly(undefined)).toBe(false);
  });
});
