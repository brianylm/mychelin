"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog } from "@/components/ui";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { BABY_STAGE_LABELS, babyAgeInMonths, babyStageForAge, type BabyStage } from "@/lib/baby-recipes";
import { BABY_IDEA_SLOT_LABELS, babyIdeasWeek, pickBabyIdeas, reviewBabyRecipes, type BabyIdea, type BabyIdeaSlot } from "@/lib/baby-proposals";
import { useBabyFoods } from "./useBabyFoods";

export function babyIdeaDescription(idea: BabyIdea, stage: BabyStage): string {
  return `${idea.recipe.summary}\n\nHow to serve: ${idea.recipe.serve[stage]}\n\nFor the adults: ${idea.recipe.adultTip}\n\nKeeping: ${idea.recipe.store}`;
}

export function todaySgt(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function BabyMealIdeas({ variant }: { variant: "card" | "section" }) {
  const { data, mutation } = useBabyFoods();
  const queryClient = useQueryClient();
  const [shuffle, setShuffle] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!BABY_FOODS_ENABLED || !data || !data.profile || !data.profile.enabled) return null;
  const age = babyAgeInMonths(data.profile.birthMonth);
  if (age < 6) return variant === "card" ? null : <p className="mt-6 text-sm text-ui-muted">Meal ideas start at 6 months.</p>;

  const stage = babyStageForAge(age);
  const ideas = reviewBabyRecipes(data.foods, age).flatMap(({ idea }) => idea ? [idea] : []);
  const picks = pickBabyIdeas(ideas, babyIdeasWeek(), shuffle);
  // Read the open idea from current data, so "Mark tried today" updates it in place.
  const selected = ideas.find((idea) => idea.recipe.key === selectedKey) ?? null;
  const list = (items: readonly (BabyIdea & { slot?: BabyIdeaSlot })[]) => items.map((idea) => <button
    key={idea.recipe.key}
    type="button"
    data-testid="baby-idea"
    onClick={() => { setSelectedKey(idea.recipe.key); setError(null); setSaved(false); }}
    className="flex min-h-11 w-full flex-col items-start justify-center py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus"
  >
    {idea.slot && <span className="text-xs text-ui-muted">{BABY_IDEA_SLOT_LABELS[idea.slot]}</span>}
    <span className="font-semibold text-ui-text">{idea.recipe.title}</span>
    <span className="text-sm leading-5 text-ui-muted">{idea.recipe.summary}</span>
    {idea.newAllergens.length > 0
      ? <span className="text-xs text-ui-muted">New allergen: {idea.newAllergens.join(", ")}</span>
      : idea.newFoods.length > 0 && <span className="text-xs text-ui-muted">New: {idea.newFoods.map((food) => food.name).join(", ")}</span>}
  </button>);

  async function markTried(foodId: number) {
    setError(null);
    try {
      await mutation.mutateAsync({ url: `/api/baby/foods/${foodId}`, method: "PATCH", data: { firstTriedAt: todaySgt() } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not mark this food tried. Try again.");
    }
  }

  async function saveRecipe(idea: BabyIdea) {
    setSaving(true);
    setError(null);
    try {
      const { recipe } = idea;
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: recipe.title,
          status: "active",
          description: babyIdeaDescription(idea, stage),
          yield: recipe.makes,
          ingredients: recipe.ingredients.map((ingredient) => ({ name: ingredient.name, quantityText: ingredient.amount })),
          instructions: recipe.steps.map((content) => ({ content })),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Could not save this recipe. Try again.");
      }
      await queryClient.invalidateQueries({ queryKey: ["recipes"] });
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this recipe. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const card = variant === "card";
  return <section data-testid="baby-meal-ideas" className={card
    ? "mx-4 mt-4 w-auto rounded-xl border border-ui-border bg-ui-surface-raised p-4 md:mx-auto md:w-full md:max-w-3xl"
    : "mt-8"}>
    <h2 className="text-lg font-semibold text-ui-text">Baby meal ideas this week</h2>
    <p className="mt-1 text-sm text-ui-muted">For {BABY_STAGE_LABELS[stage]}.{card ? " General guidance, not medical advice." : ""}</p>
    {picks.length === 0
      ? <p className="mt-4 text-sm text-ui-muted">No ideas fit your list right now. Check your Never and Hold back items.</p>
      : <div className="mt-3 divide-y divide-ui-border">{list(picks)}</div>}
    {picks.length > 0 && <Button variant="quiet" className="mt-2 min-h-11" onClick={() => setShuffle((value) => value + 1)}>Show other ideas</Button>}
    {!card && <>
      <Button variant="quiet" className="mt-2 min-h-11" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>All ideas ({ideas.length})</Button>
      {showAll && <div className="mt-2 divide-y divide-ui-border">{list(ideas)}</div>}
    </>}
    <Dialog open={Boolean(selected)} onClose={() => setSelectedKey(null)} title={selected?.recipe.title ?? "Meal idea"}>
      {selected && <div className="space-y-4 text-sm leading-6 text-ui-text">
        <p>{selected.recipe.makes} · {selected.recipe.time}</p>
        <p><span className="font-semibold">How to serve at {BABY_STAGE_LABELS[stage]}:</span> {selected.recipe.serve[stage]}</p>
        {selected.newAllergens.length > 0 && <p>New allergen: {selected.newAllergens.join(", ")}. Offer it early in the day, one new allergen at a time, and watch for a reaction.</p>}
        <div><h3 className="font-semibold">Ingredients</h3><ul className="list-disc pl-5">{selected.recipe.ingredients.map((item) => <li key={item.name}>{item.amount} {item.name}</li>)}</ul></div>
        <div><h3 className="font-semibold">Steps</h3><ol className="list-decimal space-y-1 pl-5">{selected.recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></div>
        <p>Keeping: {selected.recipe.store}</p>
        <div><h3 className="font-semibold">For the adults</h3><p>{selected.recipe.adultTip}</p></div>
        {selected.newFoods.map((food) => food.id != null && <div key={food.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{food.name} not tried yet</span>
          <Button className="min-h-11" variant="secondary" disabled={mutation.isPending} onClick={() => void markTried(food.id!)}>Mark tried today</Button>
        </div>)}
        {error && <p role="alert" className="text-ui-danger">{error}</p>}
        {saved ? <p role="status">Saved to your recipes.</p> : <Button className="min-h-11" loading={saving} onClick={() => void saveRecipe(selected)}>Save to my recipes</Button>}
      </div>}
    </Dialog>
  </section>;
}
