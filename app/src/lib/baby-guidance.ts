// One answer per recipe for "what do I do for the baby?". The Baby version
// rules (baby-version.ts) decide; the short labels, recipe note, cooking card
// and Cook with me banner all read this, so they can never disagree.
import { classifyBabyFit, type BabyFit, type BabyFitFood, type BabyFitIngredient, type BabyFitStep, type BabyFitVerdict } from "@/lib/baby-fork";
import { buildBabyVersion, type BabyVersionMode } from "@/lib/baby-version";

export interface BabyGuidance extends BabyFit {
  mode: BabyVersionMode;
  headline: string;
  portionStep: number | null;
}

function verdictFor(mode: BabyVersionMode): BabyFitVerdict {
  switch (mode) {
    case "not_suitable":
      return "not_suitable";
    case "fits":
      return "fits";
    case "same_pot":
    case "fork":
      return "fork";
    default:
      return "adjust";
  }
}

export function babyGuidance(
  ingredients: readonly BabyFitIngredient[],
  steps: readonly BabyFitStep[],
  foods: readonly BabyFitFood[],
): BabyGuidance {
  const fit = classifyBabyFit(ingredients, steps, foods);
  const version = buildBabyVersion(ingredients, steps, foods);
  return {
    ...fit,
    verdict: verdictFor(version.mode),
    forkBeforeStep: version.portionStep,
    mode: version.mode,
    headline: version.headline,
    portionStep: version.portionStep,
  };
}

export function isBabyGuidance(fit: BabyFit): fit is BabyGuidance {
  return typeof (fit as Partial<BabyGuidance>).mode === "string";
}
