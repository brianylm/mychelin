"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import type { BabyFood } from "@/db/schema";
import type { BabyFoodInput } from "@/lib/baby-starter-foods";
import { BabyFoodDialog } from "./BabyFoodDialog";
import { BabyMealIdeas } from "./BabyMealIdeas";
import { BabyFoodsList } from "./BabyFoodsList";
import { useBabyFoods } from "./useBabyFoods";

type Confirmation = { kind: "remove"; food: BabyFood } | { kind: "delete" };

export function BabyFoodsView({ onBack }: { onBack: () => void }) {
  const { data, isPending, isSuccess, error, refetch, mutation } = useBabyFoods();
  const [editor, setEditor] = useState<{ food: BabyFood | null } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [restored, setRestored] = useState(false);
  const closeEditor = useCallback(() => { if (!mutation.isPending) setEditor(null); }, [mutation.isPending]);
  const closeConfirmation = useCallback(() => { if (!mutation.isPending) setConfirmation(null); }, [mutation.isPending]);
  useEffect(() => {
    if (isSuccess && !data.profile?.enabled) onBack();
  }, [isSuccess, data?.profile?.enabled, onBack]);

  function edit(food: BabyFood | null) {
    mutation.reset();
    setRestored(false);
    setEditor({ food });
  }
  function confirm(action: Confirmation) {
    mutation.reset();
    setRestored(false);
    setConfirmation(action);
  }
  async function save(input: BabyFoodInput) {
    try {
      await mutation.mutateAsync({ url: editor?.food ? `/api/baby/foods/${editor.food.id}` : "/api/baby/foods",
        method: editor?.food ? "PATCH" : "POST", data: input });
      setEditor(null);
    } catch { /* The editor shows the API error and keeps the draft. */ }
  }
  async function remove() {
    if (!confirmation) return;
    try {
      await mutation.mutateAsync({ url: confirmation.kind === "delete" ? "/api/baby" : `/api/baby/foods/${confirmation.food.id}`, method: "DELETE" });
      setConfirmation(null);
      if (confirmation.kind === "delete") onBack();
    } catch { /* Keep the confirmation open with its API error. */ }
  }
  async function restore() {
    setRestored(false);
    try {
      await mutation.mutateAsync({ url: "/api/baby/foods/restore-starter", method: "POST" });
      setRestored(true);
    } catch { /* The view shows the API error. */ }
  }

  return <div className="min-w-0 flex-1 overflow-y-auto bg-ui-bg">
    <div className="mx-auto w-full max-w-2xl px-5 py-6 pb-28">
      <Button variant="quiet" className="mb-4 min-h-11" iconStart={<ArrowLeft className="h-4 w-4" aria-hidden="true" />} onClick={onBack}>Back to Profile</Button>
      <h1 className="app-editorial-title text-3xl text-ui-text">Baby foods</h1>
      <p className="mt-2 text-sm leading-6 text-ui-muted">General guidance, not medical advice. Follow your doctor&apos;s advice for your child.</p>
      {isPending && <p role="status" className="py-8 text-sm text-ui-muted">Loading baby foods…</p>}
      {error && <div className="py-6"><p role="alert" className="text-sm text-ui-danger">{error.message}</p><Button className="mt-3 min-h-11" variant="secondary" onClick={() => void refetch()}>Try again</Button></div>}
      {data?.profile?.enabled && <>
        <BabyMealIdeas variant="section" />
        <div className="my-6 flex flex-wrap gap-2">
          <Button className="min-h-11" iconStart={<Plus className="h-4 w-4" aria-hidden="true" />} disabled={mutation.isPending} onClick={() => edit(null)}>Add item</Button>
          <Button className="min-h-11" variant="secondary" disabled={mutation.isPending} onClick={() => void restore()}>Restore starter items</Button>
        </div>
        {restored && <p role="status" className="mb-6 text-sm text-ui-muted">Starter items restored. Your edits are kept.</p>}
        {!editor && !confirmation && mutation.error && <p role="alert" className="mb-6 text-sm text-ui-danger">{mutation.error.message}</p>}
        <BabyFoodsList foods={data.foods} onEdit={edit} onRemove={(food) => confirm({ kind: "remove", food })} busy={mutation.isPending} />
        <div className="mt-10 pt-4">
          <Button variant="danger" className="min-h-11" disabled={mutation.isPending} onClick={() => confirm({ kind: "delete" })}>Delete baby data</Button>
        </div>
      </>}
    </div>
    {editor && <BabyFoodDialog food={editor.food} busy={mutation.isPending} error={mutation.error?.message}
      onClose={closeEditor} onSave={save} />}
    <Dialog open={Boolean(confirmation)} onClose={closeConfirmation}
      title={<span className="block break-words">{confirmation?.kind === "remove" ? `Remove ${confirmation.food.name}?` : "Delete baby data?"}</span>} mobileFullHeight={false}>
      <p className="text-sm leading-6 text-ui-text">{confirmation?.kind === "remove" ? "This item will be removed from your list." : "This permanently deletes the baby profile and all its food items for everyone who shares it."}</p>
      {mutation.error && <p role="alert" className="mt-3 text-sm text-ui-danger">{mutation.error.message}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button className="min-h-11" variant="danger" loading={mutation.isPending} onClick={() => void remove()}>{confirmation?.kind === "remove" ? "Remove item" : "Delete baby data"}</Button>
        <Button className="min-h-11" variant="secondary" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>Cancel</Button>
      </div>
    </Dialog>
  </div>;
}
