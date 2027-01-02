"use client";

import { useState } from "react";
import { Button, Dialog, Field } from "@/components/ui";
import type { BabyFood } from "@/db/schema";
import { BABY_FOOD_GROUPS, validateBabyFoodInput, type BabyFoodInput } from "@/lib/baby-starter-foods";
import { BABY_GROUP_LABELS } from "./BabyFoodsList";

const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 py-2 text-sm text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus";

export function BabyFoodDialog({ food, busy, error, onClose, onSave }: {
  food: BabyFood | null; busy: boolean; error?: string; onClose: () => void;
  onSave: (data: BabyFoodInput) => Promise<void>;
}) {
  const [draft, setDraft] = useState<BabyFoodInput>(() => ({
    name: food?.name ?? "", foodGroup: food?.foodGroup ?? "other", status: food?.status ?? "offer",
    serveNote: food?.serveNote ?? "", note: food?.note ?? "", allergen: food?.allergen ?? false,
    firstTriedAt: food?.firstTriedAt ?? null,
  }));
  const [validationError, setValidationError] = useState<string | null>(null);
  function set<K extends keyof BabyFoodInput>(key: K, value: BabyFoodInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = validateBabyFoodInput(draft);
    if (parsed.error) { setValidationError(parsed.error); return; }
    setValidationError(null);
    await onSave(draft);
  }

  return <Dialog open onClose={onClose} title={food ? "Edit item" : "Add item"}
    footer={<div className="flex flex-wrap gap-2">
      <Button form="baby-food-form" type="submit" className="min-h-11" loading={busy}>{food ? "Save changes" : "Add item"}</Button>
      <Button className="min-h-11" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
    </div>}>
    <form id="baby-food-form" onSubmit={submit} className="space-y-4" aria-describedby={error || validationError ? "baby-food-error" : undefined}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <Field id="baby-food-name" label="Name"><input id="baby-food-name" required maxLength={80} className={inputClass} value={draft.name} onChange={(event) => set("name", event.target.value)} /></Field>
        <Field id="baby-food-group" label="Group"><select id="baby-food-group" className={inputClass} value={draft.foodGroup} onChange={(event) => set("foodGroup", event.target.value as BabyFoodInput["foodGroup"])}>
          {BABY_FOOD_GROUPS.map((group) => <option key={group} value={group}>{BABY_GROUP_LABELS[group]}</option>)}
        </select></Field>
        <Field id="baby-food-status" label="Status"><select id="baby-food-status" className={inputClass} value={draft.status} onChange={(event) => set("status", event.target.value as BabyFoodInput["status"])}>
          <option value="offer">OK to try</option><option value="hold_back">Not yet</option><option value="leave_out">Leave out of baby&apos;s portion</option><option value="never">Never</option>
        </select></Field>
        <Field id="baby-food-serve" label="How to serve"><textarea id="baby-food-serve" rows={2} maxLength={300} className={inputClass} value={draft.serveNote} onChange={(event) => set("serveNote", event.target.value)} /></Field>
        <Field id="baby-food-note" label="Note"><textarea id="baby-food-note" rows={2} maxLength={300} className={inputClass} value={draft.note} onChange={(event) => set("note", event.target.value)} /></Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ui-text">
          <input type="checkbox" checked={draft.allergen} onChange={(event) => set("allergen", event.target.checked)} className="h-5 w-5 accent-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus" />Allergen
        </label>
        <Field id="baby-food-tried" label="First tried date"><input id="baby-food-tried" type="date" className={inputClass} value={draft.firstTriedAt ?? ""} onChange={(event) => set("firstTriedAt", event.target.value || null)} /></Field>
      </fieldset>
      {(error || validationError) && <p id="baby-food-error" role="alert" className="text-sm text-ui-danger">{error || validationError}</p>}
    </form>
  </Dialog>;
}
