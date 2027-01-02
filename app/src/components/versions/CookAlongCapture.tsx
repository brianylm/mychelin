"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
} from "lucide-react";
import { HalfStarRating } from "@/components/recipes/HalfStarRating";
import { requestLeftovers } from "@/lib/leftovers-prompt";

interface Ingredient {
  name: string;
  quantity?: number;
  unit?: string;
  notes?: string;
}

interface VersionInstruction {
  content: string;
  stepNumber?: number;
  tip?: string | null;
}

interface Version {
  id: number;
  versionNumber: number;
  versionLabel: string | null;
  ingredients: Ingredient[];
  instructions: VersionInstruction[];
}


interface AdjustedIngredient extends Ingredient {
  actualQuantity?: number;
  actualUnit?: string;
  adjusted: boolean;
}

interface CookAlongCaptureProps {
  recipeId: number;
  recipeTitle?: string;
  onClose: () => void;
  onComplete?: () => void;
}

const STEPS = [
  { label: "What you used", icon: "🍳" },
  { label: "How it went", icon: "⭐" },
];

function formatAmount(quantity?: number, unit?: string) {
  return [quantity ?? "agak-agak", unit].filter(Boolean).join(" ");
}

function describeIngredientChange(ingredient: AdjustedIngredient) {
  return ingredient.name + ": " + formatAmount(ingredient.quantity, ingredient.unit) + " -> " + formatAmount(ingredient.actualQuantity, ingredient.actualUnit);
}

function buildAttemptNotes(closenessRating: number, closenessNotes: string) {
  const parts: string[] = [];
  if (closenessRating > 0) parts.push("Close to home: " + closenessRating.toFixed(1).replace(".0", "") + "/5");
  if (closenessNotes.trim()) parts.push(closenessNotes.trim());
  return parts.length ? parts.join("\n") : null;
}

export function CookAlongCapture({ recipeId, recipeTitle, onClose, onComplete }: CookAlongCaptureProps) {
  const [step, setStep] = useState(0);
  const [selectedVersion, setSelectedVersion] = useState<Version | null>(null);
  const [adjustedIngredients, setAdjustedIngredients] = useState<AdjustedIngredient[]>([]);
  const [closenessRating, setClosenessRating] = useState(0);
  const [closenessNotes, setClosenessNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        // Make sure History holds the recipe as it is now, then log the cook
        // against that current recipe. Cooks who cannot edit get a 403 here
        // and fall back to the latest saved copy.
        await fetch(`/api/recipes/${recipeId}/history/snapshot`, { method: "POST" }).catch(() => null);
        const res = await fetch(`/api/recipes/${recipeId}/versions`);
        if (res.ok) {
          const data = await res.json();
          const list = (data.versions ?? []) as Version[];
          setSelectedVersion(list.find((v) => v.id === data.activeVersionId) ?? list[0] ?? null);
        }
      } catch { /* silent */ } finally {
        setLoading(false);
      }
    })();
  }, [recipeId]);

  useEffect(() => {
    if (selectedVersion) {
      setAdjustedIngredients(
        selectedVersion.ingredients.map((ing) => ({
          ...ing, actualQuantity: ing.quantity, actualUnit: ing.unit, adjusted: false,
        }))
      );
    }
  }, [selectedVersion]);

  const updateIngredient = useCallback(
    (index: number, field: "actualQuantity" | "actualUnit", value: number | string | undefined) => {
      setAdjustedIngredients((prev) =>
        prev.map((ing, i) => (i === index ? { ...ing, [field]: value, adjusted: true } : ing))
      );
    }, []
  );

  const handleSave = async () => {
    if (!selectedVersion) return;
    setSaving(true);
    setError(null);
    try {
      const actualIngredients = adjustedIngredients.map((ing) => ({
        name: ing.name,
        quantity: ing.adjusted ? ing.actualQuantity : ing.quantity,
        unit: ing.adjusted ? ing.actualUnit : ing.unit,
        // The change itself is in changeNotes; keep the ingredient note clean
        // so "Make this the recipe" does not copy "Originally..." into it.
        notes: ing.notes,
      }));
      const changedIngredientNotes = adjustedIngredients
        .filter((ing) => ing.adjusted)
        .map(describeIngredientChange);
      const cookedAt = new Date().toISOString();
      const attemptNotes = buildAttemptNotes(closenessRating, closenessNotes);

      const response = await fetch(`/api/recipes/${recipeId}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId: selectedVersion.id,
          notes: attemptNotes,
          changeNotes: changedIngredientNotes,
          ingredientsSnapshot: actualIngredients,
          instructionsSnapshot: selectedVersion.instructions,
          cookedAt,
          source: "log_cook",
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Could not save this cook");
      }
      requestLeftovers({ recipeId, title: recipeTitle ?? "this dish", mealPlanId: null });
      onComplete?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this cook");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ui-scrim sm:items-center" onClick={onClose}>
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-ui-surface-raised sm:rounded-2xl animate-in slide-in-from-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ui-border bg-ui-surface-raised px-4 py-3 rounded-t-2xl">
          <div className="flex items-center gap-2">
            <span>👨‍🍳</span>
            <h3 className="text-sm font-semibold text-ui-text">I cooked this</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-ui-muted hover:bg-ui-surface-subtle">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress */}
        <div className="flex border-b border-ui-border px-4">
          {STEPS.map((s, i) => (
            <div key={i} className={`flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium ${
              i === step ? "text-ui-accent" : i < step ? "text-ui-success" : "text-ui-muted"
            }`}>
              <span className="text-sm">{s.icon}</span>
              <span className="hidden sm:block">{s.label}</span>
              <div className={`h-1 w-full rounded-full ${i <= step ? "bg-ui-warning" : "bg-ui-border"}`} />
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="px-4 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-ui-accent border-t-transparent" />
            </div>
          ) : (
            <>
              {!selectedVersion && (
                <p className="py-8 text-center text-sm text-ui-muted">Add ingredients or steps to the recipe first.</p>
              )}

              {/* Step 1: Adjust Ingredients */}
              {selectedVersion && step === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-ui-muted">Change any amount you used differently. The recipe itself stays the same unless you choose to keep it later.</p>
                  <div className="space-y-2">
                    {adjustedIngredients.map((ing, i) => (
                      <div key={i} className={`rounded-xl border px-3 py-3 ${ing.adjusted ? "border-ui-accent bg-ui-accent-muted" : "border-ui-border"}`}>
                        <div className="mb-2 text-sm font-medium text-ui-text">{ing.name}</div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <label className="mb-1 block text-xs font-semibold text-ui-muted">Recipe says</label>
                            <div className="rounded-lg bg-ui-surface-subtle px-2.5 py-1.5 text-xs text-ui-muted">
                              {ing.quantity ?? "—"} {ing.unit ?? ""}
                            </div>
                          </div>
                          <ArrowRight className="mt-5 h-3 w-3 shrink-0 text-ui-muted" aria-hidden="true" />
                          <div className="flex-1 min-w-0">
                            <label className="mb-1 block text-xs font-semibold text-ui-accent">I used</label>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                step="any"
                                value={ing.actualQuantity ?? ""}
                                onChange={(e) => updateIngredient(i, "actualQuantity", e.target.value ? parseFloat(e.target.value) : undefined)}
                                placeholder="qty"
                                className="w-16 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-2 py-1.5 text-xs text-ui-text outline-none transition focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft placeholder:text-ui-muted"
                              />
                              <input
                                type="text"
                                value={ing.actualUnit ?? ""}
                                onChange={(e) => updateIngredient(i, "actualUnit", e.target.value)}
                                placeholder="unit"
                                className="w-16 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-2 py-1.5 text-xs text-ui-text outline-none transition focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft placeholder:text-ui-muted"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2: How it went */}
              {selectedVersion && step === 1 && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-sm font-medium text-ui-text">How close to home was it? <span className="font-normal text-ui-muted">(optional)</span></p>
                    <HalfStarRating
                      value={closenessRating || null}
                      onChange={setClosenessRating}
                      ariaLabel="How close to home"
                      leftLabel="Way off"
                      rightLabel="Spot on"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-ui-text">How did it go?</label>
                    <textarea value={closenessNotes} onChange={(e) => setClosenessNotes(e.target.value)}
                      placeholder="e.g., too salty, needed more garlic, texture was off..."
                      rows={3} className="w-full rounded-xl border border-ui-border px-3 py-2 text-sm focus:border-ui-accent focus:outline-none" />
                  </div>
                </div>
              )}

            </>
          )}
        </div>

        {error && (
          <p className="mx-4 mb-3 rounded-xl border border-ui-border bg-ui-danger-soft px-3 py-2 text-sm text-ui-danger">
            {error}
          </p>
        )}

        {/* Navigation */}
        <div className="sticky bottom-0 flex items-center justify-between border-t border-ui-border bg-ui-surface-raised px-4 py-3">
          <button onClick={() => (step === 0 ? onClose() : setStep(step - 1))}
            className="flex items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-ui-muted hover:bg-ui-surface-subtle">
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            {step === 0 ? "Cancel" : "Back"}
          </button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep(step + 1)} disabled={!selectedVersion}
              className="flex items-center gap-1 rounded-full bg-ui-accent px-4 py-2 text-xs font-semibold text-ui-action-text transition-colors hover:bg-ui-action disabled:opacity-50">
              Next <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : (
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-1 rounded-full bg-ui-accent px-4 py-2 text-xs font-semibold text-ui-action-text transition-colors hover:bg-ui-action disabled:opacity-50">
              {saving
                ? <div className="h-3 w-3 animate-spin rounded-full border-2 border-ui-action-text border-t-transparent" />
                : <Check className="h-3 w-3" aria-hidden="true" />}
              Save to Cooking log
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
