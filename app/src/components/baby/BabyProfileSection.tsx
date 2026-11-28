"use client";

import { useCallback, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { isValidBirthMonth } from "@/lib/baby-starter-foods";
import { useBabyFoods } from "./useBabyFoods";

export function BabyProfileSection({ onOpen }: { onOpen: () => void }) {
  const { data, isPending, error, refetch, mutation } = useBabyFoods();
  const [askingMonth, setAskingMonth] = useState(false);
  const [birthMonth, setBirthMonth] = useState("");
  const [monthError, setMonthError] = useState<string | null>(null);
  const enabled = Boolean(data?.profile?.enabled);
  const close = useCallback(() => { if (!mutation.isPending) setAskingMonth(false); }, [mutation.isPending]);

  async function toggle() {
    mutation.reset();
    if (!data?.profile) {
      setMonthError(null);
      setAskingMonth(true);
      return;
    }
    try {
      await mutation.mutateAsync({ method: "PATCH", data: { enabled: !enabled } });
    } catch { /* The mutation error stays visible in this section. */ }
  }

  async function optIn(event: React.FormEvent) {
    event.preventDefault();
    if (!isValidBirthMonth(birthMonth)) {
      setMonthError("Choose a birth month within the past 36 months, up to this month.");
      return;
    }
    setMonthError(null);
    try {
      await mutation.mutateAsync({ method: "POST", data: { birthMonth } });
      setAskingMonth(false);
      onOpen();
    } catch { /* Keep the dialog and API error visible. */ }
  }

  return (
    <section aria-labelledby="baby-profile-title">
      <h2 id="baby-profile-title" className="text-xl font-semibold text-ui-text">Cooking for a baby</h2>
      <p className="mt-1 text-sm leading-6 text-ui-muted">
        {enabled ? `${data?.foods.length ?? 0} items in your baby foods list.` : "Plan baby-friendly portions from the meals you already cook."}
      </p>
      {isPending && <p className="mt-3 text-sm text-ui-muted" role="status">Loading baby foods settings…</p>}
      {error && <div className="mt-3"><p role="alert" className="text-sm text-ui-danger">{error.message}</p><Button variant="secondary" className="mt-2 min-h-11" onClick={() => void refetch()}>Try again</Button></div>}
      {!isPending && !error && (
        <div className="mt-3 flex flex-wrap gap-2">
          {enabled && <Button className="min-h-11" onClick={onOpen}>Open baby foods</Button>}
          <Button className="min-h-11" variant="secondary" disabled={mutation.isPending} onClick={() => void toggle()}>
            {enabled ? "Turn off baby foods" : "Turn on baby foods"}
          </Button>
        </div>
      )}
      {!askingMonth && mutation.error && <p role="alert" className="mt-3 text-sm text-ui-danger">{mutation.error.message}</p>}
      <Dialog open={askingMonth} onClose={close} title="Cooking for a baby" mobileFullHeight={false}>
        <form onSubmit={optIn} className="space-y-4">
          <label className="block text-sm font-medium text-ui-text">
            Baby&apos;s birth month
            <input type="month" required value={birthMonth} onChange={(event) => setBirthMonth(event.target.value)}
              aria-describedby="baby-month-help" aria-invalid={Boolean(monthError)} disabled={mutation.isPending}
              className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus" />
          </label>
          <p id="baby-month-help" className="text-sm text-ui-muted">Choose a month within the past 36 months, up to this month.</p>
          {monthError && <p role="alert" className="text-sm text-ui-danger">{monthError}</p>}
          {mutation.error && <p role="alert" className="text-sm text-ui-danger">{mutation.error.message}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-11" loading={mutation.isPending}>Turn on baby foods</Button>
            <Button variant="secondary" className="min-h-11" disabled={mutation.isPending} onClick={close}>Cancel</Button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
