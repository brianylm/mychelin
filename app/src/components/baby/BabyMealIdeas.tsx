"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field } from "@/components/ui";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { BABY_STAGE_LABELS, babyAgeInMonths, babyStageForAge, type BabyStage } from "@/lib/baby-recipes";
import { BABY_IDEA_SLOT_LABELS, babyIdeasWeek, pickBabyIdeas, reviewBabyRecipes, type BabyIdea, type BabyIdeaSlot } from "@/lib/baby-proposals";
import { useBabyFoods } from "./useBabyFoods";
import { useRecipeStore } from "@/store/RecipeStore";
import { useBabyGuidanceOn } from "@/components/baby/useBabyGuidance";

const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 py-2 text-sm text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus";

export function babyIdeaDescription(idea: BabyIdea, stage: BabyStage): string {
  return `${idea.recipe.summary}\n\nHow to serve: ${idea.recipe.serve[stage]}\n\nFor the adults: ${idea.recipe.adultTip}\n\nKeeping: ${idea.recipe.store}`;
}

export function todaySgt(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function defaultMealTypeSgt(now = new Date()): "breakfast" | "lunch" | "snack" | "dinner" {
  const hour = Number(new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 10 ? "breakfast" : hour < 15 ? "lunch" : hour < 17 ? "snack" : "dinner";
}

export function plannedLabel(date: string, mealType: string): string {
  const noonUtc = new Date(`${date}T12:00:00.000Z`);
  const formatted = new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", weekday: "short", day: "numeric", month: "short" }).format(noonUtc);
  return `Added to ${formatted} ${mealType}.`;
}

export function BabyMealIdeas({ variant, onPlanned }: { variant: "card" | "section"; onPlanned?: () => void }) {
  const { data, mutation } = useBabyFoods();
  const queryClient = useQueryClient();
  const { recipes } = useRecipeStore();
  const [shuffle, setShuffle] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [flaggedKey, setFlaggedKey] = useState<string | null>(null);
  const [planDate, setPlanDate] = useState(() => todaySgt());
  const [mealType, setMealType] = useState<"breakfast" | "lunch" | "snack" | "dinner">(() => defaultMealTypeSgt());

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
    onClick={() => { setSelectedKey(idea.recipe.key); setError(null); setStatus(null); setFlaggedKey(null); setPlanDate(todaySgt()); setMealType(defaultMealTypeSgt()); }}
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

  function existingRecipe(idea: BabyIdea) {
    return recipes.find((recipe) => recipe.title.trim().toLowerCase() === idea.recipe.title.trim().toLowerCase()
      && !("status" in recipe && (recipe.status === "archived" || recipe.status === "deleted")));
  }

  async function ensureSavedRecipe(idea: BabyIdea, recipeFlags?: string[]): Promise<number> {
    const existing = existingRecipe(idea);
    if (existing) return existing.id;
    const recipe = idea.recipe;
    const response = await fetch("/api/recipes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: recipe.title, status: "active", description: babyIdeaDescription(idea, stage), yield: recipe.makes,
        ingredients: recipe.ingredients.map((ingredient) => ({ name: ingredient.name, quantityText: ingredient.amount })),
        // The API flags new recipes as New unless told otherwise; only "Flag to try soon" should.
        instructions: recipe.steps.map((content) => ({ content })), recipeFlags: recipeFlags ?? [] }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Could not save this recipe. Try again.");
    }
    const body = await response.json();
    await queryClient.invalidateQueries({ queryKey: ["recipes"] });
    return body.id;
  }

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this recipe. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const card = variant === "card";
  return <section data-testid="baby-meal-ideas" className={card
    ? "mb-6 rounded-xl border border-ui-border bg-ui-surface-raised p-4"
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
        <div className="space-y-3">
          <h3 className="font-semibold">Plan it</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field id="baby-plan-day" label="Day"><input id="baby-plan-day" type="date" className={inputClass} value={planDate} disabled={busy} onChange={(event) => setPlanDate(event.target.value)} /></Field>
            <Field id="baby-plan-meal" label="Meal"><select id="baby-plan-meal" className={inputClass} value={mealType} disabled={busy} onChange={(event) => setMealType(event.target.value as typeof mealType)}>
              <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option>
            </select></Field>
            <Button className="min-h-11" loading={busy} disabled={busy || !planDate} onClick={() => void runAction(async () => {
              const recipeId = await ensureSavedRecipe(selected);
              const response = await fetch("/api/meal-plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: planDate, mealType, recipeId, servings: 1 }) });
              if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || "Could not add this meal to your plan. Try again."); }
              setStatus(plannedLabel(planDate, mealType));
              await queryClient.invalidateQueries({ queryKey: ["meal-pilot"] });
              onPlanned?.();
            })}>Add to plan</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {flaggedKey === selected.recipe.key || existingRecipe(selected)?.recipeFlags?.includes("newly_added")
              ? <span className="flex min-h-11 items-center text-sm text-ui-muted">Flagged to try soon</span>
              : <Button className="min-h-11" variant="secondary" disabled={busy} loading={busy} onClick={() => void runAction(async () => {
              const existing = existingRecipe(selected);
              if (existing) {
                const flags = [...new Set([...(existing.recipeFlags ?? []), "newly_added"] as string[])];
                const response = await fetch(`/api/recipes/${existing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipeFlags: flags }) });
                if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || "Could not flag this recipe. Try again."); }
              } else await ensureSavedRecipe(selected, ["newly_added"]);
              await queryClient.invalidateQueries({ queryKey: ["recipes"] });
              setFlaggedKey(selected.recipe.key);
              setStatus("Flagged. It shows as New in your library and comes first when planning.");
            })}>Flag to try soon</Button>}
            {existingRecipe(selected) ? <span className="flex min-h-11 items-center text-sm text-ui-muted">In your recipes</span> : <Button className="min-h-11" variant="quiet" disabled={busy} loading={busy} onClick={() => void runAction(async () => { await ensureSavedRecipe(selected); setStatus("Saved to your recipes."); })}>Save to my recipes</Button>}
          </div>
          {status && <p role="status">{status}</p>}
          {error && <p role="alert" className="text-ui-danger">{error}</p>}
        </div>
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
      </div>}
    </Dialog>
  </section>;
}

// Plan tab card: hidden while the header switch says "Adults only".
export function PlanBabyMealIdeas({ onPlanned }: { onPlanned?: () => void }) {
  const [guidanceOn] = useBabyGuidanceOn();
  return guidanceOn ? <BabyMealIdeas variant="card" onPlanned={onPlanned} /> : null;
}
