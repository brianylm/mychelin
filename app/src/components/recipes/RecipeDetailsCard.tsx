"use client";

import { EditableField } from "@/components/ui/EditableField";
import { Combobox } from "@/components/ui/Combobox";
import { SaveIndicator } from "@/components/ui/SaveIndicator";

export { CUISINE_OPTIONS } from "@/lib/cuisine-options";
import { CUISINE_OPTIONS } from "@/lib/cuisine-options";

interface RecipeDetailsCardProps {
  description: string;
  onDescriptionChange: (desc: string) => void;
  cuisine: string;
  onCuisineChange: (cuisine: string) => void;
  prepTime: string;
  onPrepTimeChange: (prepTime: string) => void;
  cookTime: string;
  onCookTimeChange: (cookTime: string) => void;
  recipeYield: string;
  onYieldChange: (recipeYield: string) => void;
  onBlur: (field: "description" | "cuisine" | "prepTime" | "cookTime" | "yield", value?: string) => void;
  savingDescription: boolean;
  savingCuisine: boolean;
  savingPrepTime: boolean;
  savingCookTime: boolean;
  savingYield: boolean;
  /** Drafts the empty fields from the recipe. Omitted for non-owners. */
  onAutofill?: () => void;
  autofilling?: boolean;
}

const inputClass =
  "w-full rounded-lg border border-ui-border-strong bg-ui-surface-subtle px-3 py-2 text-sm outline-none transition focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft focus:bg-ui-surface-raised placeholder:text-ui-muted";

/**
 * The library-info tier of progressive disclosure: short browsing/search
 * metadata plus timing and yield. Family provenance stays in Heritage.
 */
export function RecipeDetailsCard({
  description,
  onDescriptionChange,
  cuisine,
  onCuisineChange,
  prepTime,
  onPrepTimeChange,
  cookTime,
  onCookTimeChange,
  recipeYield,
  onYieldChange,
  onBlur,
  savingDescription,
  savingCuisine,
  savingPrepTime,
  savingCookTime,
  savingYield,
  onAutofill,
  autofilling = false,
}: RecipeDetailsCardProps) {
  const anyEmpty = [description, cuisine, prepTime, cookTime, recipeYield].some((v) => !v.trim());
  return (
    <div className="grid gap-4">
      {onAutofill && anyEmpty && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-ui-surface-subtle px-3 py-2">
          <p className="text-xs text-ui-muted">Mychelin can fill the empty fields from the recipe.</p>
          <button
            type="button"
            onClick={onAutofill}
            disabled={autofilling}
            className="min-h-9 shrink-0 rounded-full border border-ui-border-strong px-3 text-xs font-semibold text-ui-accent transition hover:bg-ui-accent-muted disabled:opacity-50"
          >
            {autofilling ? "Filling…" : "Fill empty fields"}
          </button>
        </div>
      )}
      <EditableField
        label="Quick summary"
        value={description}
        onChange={onDescriptionChange}
        placeholder="e.g. Peppery soy-braised pork belly with soft eggs"
        helpText="Shown on recipe cards and search. Filled in for you; edit if it reads wrong."
        multiline
        rows={2}
        onBlur={() => onBlur("description")}
        isSaving={savingDescription}
      />

      <Combobox
        label="Cuisine / dish style"
        value={cuisine}
        options={CUISINE_OPTIONS}
        placeholder="Search or select dish style..."
        helpText="Use this for browsing and meal planning; dialect or spoken language belongs under Heritage."
        onChange={(val) => {
          onCuisineChange(val);
          onBlur("cuisine", val);
        }}
        isSaving={savingCuisine}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-ui-muted">
              Prep (min)
            </label>
            <SaveIndicator isSaving={savingPrepTime} />
          </div>
          <input
            type="number"
            value={prepTime}
            onChange={(e) => onPrepTimeChange(e.target.value)}
            onBlur={() => onBlur("prepTime")}
            placeholder="15"
            min="0"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-ui-muted">
              Cook (min)
            </label>
            <SaveIndicator isSaving={savingCookTime} />
          </div>
          <input
            type="number"
            value={cookTime}
            onChange={(e) => onCookTimeChange(e.target.value)}
            onBlur={() => onBlur("cookTime")}
            placeholder="30"
            min="0"
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-ui-muted">
            Yield
          </label>
          <SaveIndicator isSaving={savingYield} />
        </div>
        <input
          type="text"
          value={recipeYield}
          onChange={(e) => onYieldChange(e.target.value)}
          onBlur={() => onBlur("yield")}
          placeholder="e.g. 4 servings"
          className={inputClass}
        />
      </div>
    </div>
  );
}
