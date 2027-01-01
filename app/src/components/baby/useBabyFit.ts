"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import type { BabyFit, BabyFitIngredient, BabyFitStep } from "@/lib/baby-fork";
import { babyGuidance } from "@/lib/baby-guidance";
import { buildBabyVersion, type BabyVersion } from "@/lib/baby-version";
import { babyAgeInMonths } from "@/lib/baby-recipes";
import { useBabyFoods } from "@/components/baby/useBabyFoods";
import { useBabyGuidanceOn } from "@/components/baby/useBabyGuidance";

/**
 * Baby fit for one recipe that is already loaded with ingredients and steps.
 * Returns null when the feature is off, the user has not opted in, or the
 * profile is turned off. Computed on the client from the baby foods list.
 */
export function useBabyFitFor(
  recipe: { ingredients?: readonly BabyFitIngredient[] | null; instructions?: readonly BabyFitStep[] | null } | null | undefined,
): BabyFit | null {
  const { data } = useBabyFoods();
  const [guidanceOn] = useBabyGuidanceOn();
  const profile = data?.profile;
  const foods = data?.foods;
  const ingredients = recipe?.ingredients;
  const instructions = recipe?.instructions;
  return useMemo(() => {
    if (!BABY_FOODS_ENABLED || !guidanceOn || !profile?.enabled || !foods || !ingredients || !instructions) return null;
    if (ingredients.length === 0 && instructions.length === 0) return null;
    return babyGuidance(ingredients, instructions, foods);
  }, [guidanceOn, profile?.enabled, foods, ingredients, instructions]);
}

export function useBabyVersionFor(
  recipe: { ingredients?: readonly BabyFitIngredient[] | null; instructions?: readonly BabyFitStep[] | null } | null | undefined,
): { version: BabyVersion; ageMonths: number } | null {
  const { data } = useBabyFoods();
  const [guidanceOn] = useBabyGuidanceOn();
  const profile = data?.profile;
  const birthMonth = profile?.birthMonth;
  const foods = data?.foods;
  const ingredients = recipe?.ingredients;
  const instructions = recipe?.instructions;
  return useMemo(() => {
    if (!BABY_FOODS_ENABLED || !guidanceOn || !profile?.enabled || !birthMonth || !foods || !ingredients || !instructions) return null;
    if (ingredients.length === 0 && instructions.length === 0) return null;
    return { version: buildBabyVersion(ingredients, instructions, foods), ageMonths: babyAgeInMonths(birthMonth) };
  }, [guidanceOn, profile?.enabled, birthMonth, foods, ingredients, instructions]);
}

interface BabyFitMap {
  enabled: boolean;
  fits: Record<string, BabyFit>;
}

/**
 * Baby fit for every library recipe, from GET /api/baby/fit. Empty when the
 * feature is off or the user has not opted in (the route returns 404).
 * Shares the ["baby-foods", userId] key prefix so edits to the list refresh it.
 */
export function useBabyFitMap(): BabyFitMap {
  const userId = useAuth().user?.id;
  const { data: babyData } = useBabyFoods();
  const [guidanceOn] = useBabyGuidanceOn();
  const active = BABY_FOODS_ENABLED && guidanceOn && Boolean(userId) && Boolean(babyData?.profile?.enabled);
  const query = useQuery({
    queryKey: ["baby-foods", userId, "fit"],
    queryFn: async (): Promise<BabyFitMap> => {
      const response = await fetch("/api/baby/fit");
      if (!response.ok) return { enabled: false, fits: {} };
      return response.json();
    },
    enabled: active,
    staleTime: 60_000,
  });
  return active && query.data ? query.data : { enabled: false, fits: {} };
}
