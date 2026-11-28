"use client";

import { Baby } from "lucide-react";
import { babyFitCopy } from "@/lib/baby-fit-copy";
import type { BabyFit } from "@/lib/baby-fork";

export function BabyFitNote({ fit, compact = false }: { fit: BabyFit; compact?: boolean }) {
  const copy = babyFitCopy(fit);
  const tone = copy.tone === "blocked"
    ? "text-ui-danger"
    : copy.tone === "action"
      ? "text-ui-accent"
      : "text-ui-muted";

  return (
    <div data-testid="baby-fit-note" className={`flex items-start gap-2 ${compact ? "text-xs leading-5" : "text-sm leading-6"} ${tone}`}>
      <Baby className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p>{copy.detail}</p>
        {copy.leaveOut && <p>{copy.leaveOut}</p>}
        {copy.allergen && <p>{copy.allergen}</p>}
      </div>
    </div>
  );
}
