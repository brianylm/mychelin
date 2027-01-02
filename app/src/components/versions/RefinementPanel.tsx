"use client";

import { useState, useEffect } from "react";
import {
  Check,
  ChevronRight,
  RotateCw,
  Star,
  X,
} from "lucide-react";

interface RefinementIngredient {
  name: string;
  quantity?: number | null;
  unit?: string | null;
  notes?: string | null;
}

interface Version {
  id: number;
  versionNumber: number;
  versionLabel: string | null;
  captureMethod: string;
  closenessRating: number | null;
  closenessNotes: string | null;
  ingredients: RefinementIngredient[];
  instructions: Array<{
    content?: string;
    text?: string;
    step?: number;
    stepNumber?: number;
    tip?: string;
    imageUrl?: string;
  }>;
  notes: string | null;
}


interface Suggestion {
  ingredient: string;
  currentAmount: string;
  suggestedAmount: string;
  reason: string;
}

interface RefinementPanelProps {
  recipeId: number;
  recipeTitle: string;
  version: Version;
  onClose: () => void;
  onComplete?: () => void;
}

export function RefinementPanel({ recipeId, recipeTitle, version, onClose, onComplete }: RefinementPanelProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedSuggestions, setSelectedSuggestions] = useState<Set<number>>(new Set());

  useEffect(() => { generateSuggestions(); }, []);

  const generateSuggestions = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/capture/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `Based on this cook-along session for "${recipeTitle}":
${version.closenessRating ? `How close to home: ${version.closenessRating}/5\n` : ""}What was different: ${version.closenessNotes || "No specific notes"}
Current ingredients:
${version.ingredients.map((i) => `- ${i.name}: ${i.quantity ?? ""} ${i.unit ?? ""} ${i.notes ? `(${i.notes})` : ""}`).join("\n")}
Please suggest specific ingredient adjustments to make this recipe closer to the original.
Return a JSON array of suggestions, each with: ingredient, currentAmount, suggestedAmount, reason.
Only suggest changes that address the feedback. Return 2-5 suggestions maximum.
Return ONLY the JSON array, no other text.`,
          mode: "refinement",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        try {
          const parsed = typeof data.suggestions === "string" ? JSON.parse(data.suggestions) : data.suggestions ?? data.ingredients ?? [];
          if (Array.isArray(parsed)) {
            setSuggestions(parsed.slice(0, 5));
            setSelectedSuggestions(new Set(parsed.slice(0, 5).map((_: unknown, i: number) => i)));
          }
        } catch { generateFallbackSuggestions(); }
      } else { generateFallbackSuggestions(); }
    } catch { generateFallbackSuggestions(); } finally { setLoading(false); }
  };

  const generateFallbackSuggestions = () => {
    const notes = (version.closenessNotes ?? "").toLowerCase();
    const fallback: Suggestion[] = [];
    if (notes.includes("salty") || notes.includes("salt")) {
      const saltIng = version.ingredients.find((i) =>
        i.name.toLowerCase().includes("salt") || i.name.toLowerCase().includes("soy sauce") || i.name.toLowerCase().includes("fish sauce"));
      if (saltIng) fallback.push({
        ingredient: saltIng.name,
        currentAmount: `${saltIng.quantity ?? ""} ${saltIng.unit ?? ""}`.trim(),
        suggestedAmount: `${Math.max(0, (saltIng.quantity ?? 1) * 0.7).toFixed(1)} ${saltIng.unit ?? ""}`.trim(),
        reason: "Reduce to address saltiness",
      });
    }
    if (notes.includes("sweet") || notes.includes("sugar")) {
      const sugarIng = version.ingredients.find((i) =>
        i.name.toLowerCase().includes("sugar") || i.name.toLowerCase().includes("honey"));
      if (sugarIng) fallback.push({
        ingredient: sugarIng.name,
        currentAmount: `${sugarIng.quantity ?? ""} ${sugarIng.unit ?? ""}`.trim(),
        suggestedAmount: `${Math.max(0, (sugarIng.quantity ?? 1) * 0.75).toFixed(1)} ${sugarIng.unit ?? ""}`.trim(),
        reason: "Reduce sweetness",
      });
    }
    setSuggestions(fallback);
    setSelectedSuggestions(new Set(fallback.map((_, i) => i)));
  };

  const toggleSuggestion = (index: number) => {
    setSelectedSuggestions((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index); else next.add(index);
      return next;
    });
  };

  const handleApply = async () => {
    setSaving(true);
    try {
      const refinedIngredients = version.ingredients.map((ing) => {
        const suggestion = suggestions.find((s, i) =>
          selectedSuggestions.has(i) && s.ingredient.toLowerCase() === ing.name.toLowerCase());
        if (suggestion) {
          const match = suggestion.suggestedAmount.match(/^([\d.]+)\s*(.*)$/);
          if (match) return { ...ing, quantity: parseFloat(match[1]), unit: match[2] || ing.unit };
        }
        return ing;
      });
      // Picked tweaks go to Try next time. The recipe changes only when the
      // cook keeps them after trying.
      const picked = suggestions
        .filter((_, i) => selectedSuggestions.has(i))
        .map((s) => `${s.ingredient} ${s.suggestedAmount}`);
      const res = await fetch(`/api/recipes/${recipeId}/next-try`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceVersionId: version.id || null,
          ingredients: refinedIngredients,
          instructions: version.instructions,
          notes: "Suggested tweaks: " + picked.join(", "),
        }),
      });
      if (res.ok) { onComplete?.(); onClose(); }
    } catch { /* silent */ } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ui-scrim sm:items-center" onClick={onClose}>
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-ui-surface-raised sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ui-border bg-ui-surface-raised px-4 py-3 rounded-t-2xl">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-ui-text">Suggest tweaks</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-ui-muted hover:bg-ui-surface-subtle">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Context */}
        <div className="px-4 py-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-ui-accent">
              <span>Based on your notes from this cook</span>
              {version.closenessRating && (
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) =>
                    s <= version.closenessRating!
                      ? <Star key={s} className="h-2.5 w-2.5 text-ui-warning" fill="currentColor" aria-hidden="true" />
                      : <Star key={s} className="h-2.5 w-2.5 text-ui-warning" aria-hidden="true" />
                  )}
                </div>
              )}
            </div>
            {version.closenessNotes && (
              <p className="mt-1 text-xs text-ui-accent">&quot;{version.closenessNotes}&quot;</p>
            )}
          </div>
        </div>

        {/* Suggestions */}
        <div className="px-4 py-3">
          {loading ? (
            <div className="flex flex-col items-center gap-2 py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-ui-accent border-t-transparent" />
              <p className="text-xs text-ui-muted">Generating suggestions…</p>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-ui-muted">No specific suggestions could be generated.</p>
              <p className="mt-1 text-xs text-ui-muted">Add more detail about how it went, then try again.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="mb-3 text-xs text-ui-muted">Pick the tweaks to try next time:</p>
              {suggestions.map((suggestion, i) => (
                <button key={i} onClick={() => toggleSuggestion(i)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${
                    selectedSuggestions.has(i) ? "border-ui-accent bg-ui-accent-muted" : "border-ui-border hover:border-ui-border-strong"
                  }`}>
                  <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    selectedSuggestions.has(i) ? "border-ui-warning bg-ui-accent" : "border-ui-border-strong"
                  }`}>
                    {selectedSuggestions.has(i) && <Check className="h-3 w-3 text-ui-action-text" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ui-text">{suggestion.ingredient}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs">
                      <span className="text-ui-muted">{suggestion.currentAmount}</span>
                      <ChevronRight className="h-2.5 w-2.5 text-ui-muted" aria-hidden="true" />
                      <span className="font-medium text-ui-accent">{suggestion.suggestedAmount}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ui-muted">{suggestion.reason}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        {suggestions.length > 0 && (
          <div className="sticky bottom-0 flex items-center justify-between bg-ui-surface-raised px-4 py-3">
            <button onClick={generateSuggestions} disabled={loading}
              className="flex items-center gap-1 rounded-full px-3 py-3 text-xs font-medium text-ui-muted hover:bg-ui-surface-subtle min-h-11">
              <RotateCw className="h-3 w-3" aria-hidden="true" /> Regenerate
            </button>
            <button onClick={handleApply} disabled={saving || selectedSuggestions.size === 0}
              className="flex items-center gap-1 rounded-full bg-ui-accent px-4 py-3 text-xs font-semibold text-ui-action-text transition-colors hover:bg-ui-action disabled:opacity-50 min-h-11">
              {saving ? <div className="h-3 w-3 animate-spin rounded-full border-2 border-ui-action-text border-t-transparent" /> : <span>✨</span>}
              Try {selectedSuggestions.size === 1 ? "this tweak" : `${selectedSuggestions.size} tweaks`} next time
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
