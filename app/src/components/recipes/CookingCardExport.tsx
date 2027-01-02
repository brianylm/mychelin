"use client";

import { useState, type RefObject } from "react";
import { Copy, ImageDown } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { exportNodeToPng } from "@/lib/export-node-png";

interface CookingCardExportProps {
  targetRef: RefObject<HTMLDivElement | null>;
  markdown: string;
  fileSlug: string;
  recipeId: number;
}

function trackCardEvent(eventName: string, recipeId: number) {
  // Fire-and-forget; analytics must never block or break export.
  void fetch("/api/usage-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventName, recipeId }),
  }).catch(() => {});
}

// PNG + copy-markdown export for the Cooking Card. PNG goes through
// html-to-image (dynamically imported); if it fails (fonts/CORS) the
// copy action is the always-works fallback (packet trap-check).
export function CookingCardExport({ targetRef, markdown, fileSlug, recipeId }: CookingCardExportProps) {
  const { addToast } = useToast();
  const [exporting, setExporting] = useState(false);

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      addToast("Recipe copied", "success");
      trackCardEvent("cooking_card_export_copy", recipeId);
    } catch {
      addToast("Couldn't copy to clipboard", "error");
    }
  };

  const exportPng = async () => {
    const node = targetRef.current;
    if (!node || exporting) return;
    setExporting(true);
    try {
      await exportNodeToPng({
        node,
        fileName: `mychelin-${fileSlug}-card.png`,
      });
      addToast("Card image downloaded", "success");
      trackCardEvent("cooking_card_export_png", recipeId);
    } catch (err) {
      console.error("PNG export failed:", err);
      addToast("PNG export failed — use Copy recipe instead", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={exportPng}
        disabled={exporting}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ui-border bg-ui-surface-raised px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-border-strong hover:text-ui-accent disabled:opacity-50"
      >
        <ImageDown className="h-4 w-4" aria-hidden="true" />
        {exporting ? "Exporting…" : "Export PNG"}
      </button>
      <button
        type="button"
        onClick={copyMarkdown}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ui-border bg-ui-surface-raised px-3 text-xs font-semibold text-ui-text transition-colors hover:border-ui-border-strong hover:text-ui-accent"
      >
        <Copy className="h-4 w-4" aria-hidden="true" />
        Copy recipe
      </button>
    </>
  );
}
