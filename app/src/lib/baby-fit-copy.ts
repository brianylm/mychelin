// Plain-language copy for a baby fit. Shared by the library, recipe view,
// cooking card and Cook with me so every surface says the same thing.

import type { BabyFit } from "@/lib/baby-fork";
import { isBabyGuidance } from "@/lib/baby-guidance";

export type BabyFitTone = "good" | "action" | "blocked";

export interface BabyFitCopy {
  /** Short label for lists: "Baby: fits as is". */
  short: string;
  /** One sentence for the recipe and cooking views. */
  detail: string;
  /** "Leave out of baby's portion: salt, soy sauce" or null. */
  leaveOut: string | null;
  /** "New for baby: egg. Offer it early in the day, one new allergen at a time, ..." or null. */
  allergen: string | null;
  tone: BabyFitTone;
}

function list(names: readonly string[]): string {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  return unique.join(", ");
}

export function babyFitCopy(fit: BabyFit): BabyFitCopy {
  const leaveOutNames = list(fit.leaveOut.map((item) => item.name));
  const leaveOut = leaveOutNames ? `Leave out of baby's portion: ${leaveOutNames}` : null;
  const allergen = fit.newAllergens.length > 0
    ? `New for baby: ${list(fit.newAllergens)}. Offer ${fit.newAllergens.length === 1 ? "it" : "each"} early in the day, one new allergen at a time, and watch for a reaction.`
    : null;

  // Guidance from the Baby version rules: the label is its summary, so the
  // library, recipe, cooking card and Baby version always agree.
  if (isBabyGuidance(fit) && fit.mode !== "not_suitable") {
    const step = fit.portionStep !== null ? fit.portionStep + 1 : null;
    switch (fit.mode) {
      case "fits":
        return { short: "Baby: fits as is", detail: "Baby can eat this as cooked.", leaveOut: null, allergen, tone: "good" };
      case "same_pot":
        return { short: "Baby: one pot, portion out at the end", detail: fit.headline, leaveOut, allergen, tone: "action" };
      case "fork":
        return { short: `Baby: portion out before step ${step}`, detail: fit.headline, leaveOut, allergen, tone: "action" };
      case "split":
        return { short: `Baby: set aside a share before step ${step}`, detail: fit.headline, leaveOut, allergen, tone: "action" };
      case "check":
        return { short: "Baby: check the recipe first", detail: fit.headline, leaveOut, allergen, tone: "action" };
      case "separate":
      default:
        return { short: "Baby: cook a separate portion", detail: fit.headline, leaveOut, allergen, tone: "action" };
    }
  }

  switch (fit.verdict) {
    case "not_suitable": {
      const blocked = list(fit.blockers.map((blocker) => blocker.matched));
      return {
        short: "Baby: not suitable",
        detail: `Not for baby: uses ${blocked}, which is on your Never list.`,
        leaveOut: null,
        allergen: null,
        tone: "blocked",
      };
    }
    case "fits":
      return { short: "Baby: fits as is", detail: "Baby can eat this as cooked.", leaveOut: null, allergen, tone: "good" };
    case "fork": {
      const step = (fit.forkBeforeStep ?? 0) + 1;
      return {
        short: `Baby: portion out before step ${step}`,
        detail: `Take baby's portion out before step ${step}.`,
        leaveOut,
        allergen,
        tone: "action",
      };
    }
    case "adjust":
    default:
      return {
        short: "Baby: cook a separate portion",
        detail: "Seasoning goes in early. Cook baby's portion separately.",
        leaveOut,
        allergen,
        tone: "action",
      };
  }
}

/** Baby-friendly filter: recipes baby can share, as is or with a fork. */
export function isBabyFriendly(fit: BabyFit | undefined): boolean {
  return fit?.verdict === "fits" || fit?.verdict === "fork";
}
