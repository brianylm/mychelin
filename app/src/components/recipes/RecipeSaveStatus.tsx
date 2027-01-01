"use client";

import { useEffect, useRef, useState } from "react";
import { Check, RotateCw } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

interface RecipeSaveStatusProps {
  isSaving: boolean;
  updatedAt: string;
  compact?: boolean;
  onPhoto?: boolean;
}

// Inline status row shown above the editable recipe body. It stays visually
// quiet so it does not read as a second panel below the top navigation.
export function RecipeSaveStatus({ isSaving, updatedAt, compact = false, onPhoto = false }: RecipeSaveStatusProps) {
  // Debounce the "just saved" glow so it's visible even when saves are fast.
  const [justSaved, setJustSaved] = useState(false);
  const prevSavingRef = useRef(isSaving);

  useEffect(() => {
    const completedSave = prevSavingRef.current && !isSaving;
    prevSavingRef.current = isSaving;

    if (!completedSave) return;

    const showTimer = window.setTimeout(() => {
      setJustSaved(true);
    }, 0);
    const hideTimer = window.setTimeout(() => {
      setJustSaved(false);
    }, 1500);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [isSaving]);

  // On a cover photo: a dark chip with light text, readable on any image.
  if (onPhoto) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-ui-scrim px-2.5 py-1 text-xs font-medium text-ui-night-text backdrop-blur-sm" aria-live="polite">
        {isSaving ? (
          <>
            <RotateCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            Saving
          </>
        ) : (
          <>
            <Check className={`h-3 w-3 ${justSaved ? "text-ui-highlight" : ""}`} aria-hidden="true" />
            {justSaved ? "Saved" : `Autosaved ${formatDateTime(updatedAt)}`}
          </>
        )}
      </span>
    );
  }

  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-2 text-[11px]">
        {isSaving ? (
          <>
            <RotateCw className="h-3 w-3 animate-spin text-ui-accent" aria-hidden="true" />
            <span className="font-medium text-ui-accent">Saving</span>
          </>
        ) : (
          <>
            <Check className={`h-3 w-3 ${justSaved ? "text-ui-success" : "text-ui-muted"}`} aria-hidden="true" />
            <span className="hidden font-medium text-ui-muted sm:inline">
              {justSaved ? "Saved" : "Autosaved"}
            </span>
            <span className="hidden text-ui-muted md:inline">{formatDateTime(updatedAt)}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="-mx-1 mb-2 flex items-center gap-3 px-1 text-xs">
      {isSaving ? (
        <>
          <RotateCw className="h-3 w-3 animate-spin text-ui-accent" aria-hidden="true" />
          <span className="font-medium text-ui-accent">Saving...</span>
        </>
      ) : (
        <>
          <div
            className={`flex h-4 w-4 items-center justify-center rounded-full transition-colors ${
              justSaved ? "bg-ui-success" : "bg-ui-success-soft"
            }`}
          >
            <Check
              className={`h-3 w-3 ${
                justSaved ? "text-ui-action-text" : "text-ui-success"
              }`}
              aria-hidden="true"
            />
          </div>
          <span className="font-medium text-ui-text">
            {justSaved ? "Saved" : "Autosaved"}
          </span>
          <span className="text-ui-muted">· {formatDateTime(updatedAt)}</span>
        </>
      )}
    </div>
  );
}
