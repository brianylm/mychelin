"use client";

import { ChefHat, X } from "lucide-react";

interface FirstCookMissionCardProps {
  hasRecipe: boolean;
  onStart: () => void;
  onDismiss: () => void;
}

// Post-onboarding dashboard prompt that launches the First Recipe Guided
// Mission. "Not now" hides it for this session only — per the locked
// decision it stays resumable (and reappears on the next visit) until the
// user records their first attempt.
export function FirstCookMissionCard({ hasRecipe, onStart, onDismiss }: FirstCookMissionCardProps) {
  return (
    <div className="border-b border-ui-border bg-ui-surface-raised px-4 py-3 sm:px-6">
      {/* Phones: icon, text and close share row 1; the action sits under the text.
          From sm up: one row. */}
      <div className="mx-auto grid w-full max-w-3xl grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-start gap-x-3 gap-y-2 sm:flex sm:items-center sm:gap-4">
        <span className="col-start-1 row-start-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
          <ChefHat className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="col-start-2 row-start-1 min-w-0 sm:flex-1">
          <p className="logo-serif text-base font-bold leading-tight text-ui-text">
            {hasRecipe ? "Cook your first dish" : "Add your first recipe"}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-ui-muted">
            {hasRecipe
              ? "You’ve got a recipe. Let’s take it from the page to the pan — plan it, cook it with guidance, and record how it went."
              : "Start with one dish from home. Then we’ll help you plan it, cook it, and record how it went."}
          </p>
        </div>
        <button
          type="button"
          onClick={onStart}
          className="col-start-2 row-start-2 inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 justify-self-start rounded-full bg-ui-action px-4 text-xs font-semibold text-ui-action-text transition-colors hover:bg-ui-action-hover"
        >
          {hasRecipe ? "Cook with me" : "Add a recipe"}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Not now — keep the mission for later"
          className="col-start-3 row-start-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ui-muted transition-colors hover:bg-ui-surface-subtle hover:text-ui-text"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
