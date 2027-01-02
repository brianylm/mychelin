"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { Button } from "@/components/ui";
import { Menu } from "@/components/ui/Menu";
import { ArrowLeft, BookOpen, ChefHat, Check, ChevronRight, CircleDot, Clock3, Flag, Link2, Mic2, PencilLine, Plus, Share2, Shuffle, Target, Trash2, Users, Utensils } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecipeStore } from "@/store/RecipeStore";
import { useToast } from "@/context/ToastContext";
import { useConfirm } from "@/context/ConfirmContext";
import { useAuth } from "@/context/AuthContext";
import { DishCollection, type CollectionDish } from "@/components/collection/DishCollection";
import { isPlaceholderTitle } from "@/lib/dish-name";
import { RecipeTitleCard } from "./RecipeTitleCard";
import { RecipeDetailsCard } from "./RecipeDetailsCard";
import { DishTypeEditor } from "./DishTypeEditor";
import { BookSelector } from "./BookSelector";
import { IngredientList } from "./IngredientList";
import { RecipeSteps } from "./RecipeSteps";
import { StorySection } from "./StorySection";
import { RatingSection } from "./RatingSection";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { Dialog } from "@/components/ui/Dialog";
import { afterLeftovers } from "@/lib/leftovers-prompt";

import { PhotoUploadSection } from "./PhotoUploadSection";
import { CulturalContextCard } from "@/components/heritage/CulturalContextCard";
import { VoiceRecording } from "@/components/heritage/VoiceRecording";

import { ServingScaler } from "./ServingScaler";
import { CookingCard } from "./CookingCard";
import { COOKING_CARD_ENABLED, HOUSEHOLDS_ENABLED } from "@/lib/feature-flags";
import { CookWithMeSession } from "./CookWithMeSession";
import { AttemptHistory } from "./AttemptHistory";
import { AddToBookModal } from "@/components/books/AddToBookModal";
import { CreateBookModal } from "@/components/books/CreateBookModal";
import { ShareModal } from "@/components/sharing/ShareModal";
import { VersionTimeline } from "@/components/versions/VersionTimeline";
import { VersionCompare } from "@/components/versions/VersionCompare";
import { CookAlongCapture } from "@/components/versions/CookAlongCapture";
import { RefinementPanel } from "@/components/versions/RefinementPanel";
import { VersionDetailsModal } from "@/components/versions/VersionDetailsModal";
import { RecipeForkButton } from "./RecipeForkButton";
import { ForkedFromBadge } from "./ForkedFromBadge";
import { RecipeSaveStatus } from "./RecipeSaveStatus";
import { ConversationCapture } from "@/components/capture/ConversationCapture";
import { PasteRecipeModal } from "@/components/capture/PasteRecipeModal";
import { ManualRecipeScratchpadModal, type ManualRecipeDraft } from "@/components/capture/ManualRecipeScratchpadModal";
import { CookingPrinciples } from "@/components/books/CookingPrinciples";
import { PilotFeedbackPrompt } from "@/components/pilot/PilotFeedbackPrompt";
import type { Recipe } from "@/db/schema";
import { RECIPE_FLAG_OPTIONS, recipeFlagShortLabel, type RecipeFlag } from "@/lib/recipe-flags";
import { booksQueryKey, fetchBooks, type BookSummary } from "@/lib/books-client";
import { fetchViewJson, viewCacheKey, viewUrls } from "@/lib/view-cache";
import { HouseholdSharedRecipes } from "@/components/household/HouseholdSharedRecipes";
import { BabyFitNote } from "@/components/baby/BabyFitNote";
import { useBabyFitFor, useBabyVersionFor } from "@/components/baby/useBabyFit";
import { BabyVersionPanel } from "@/components/baby/BabyVersionPanel";

interface RecipeViewProps {
  onCookRecipe?: (recipeId: number) => void;
  showFab?: boolean;
  /** Re-opens the onboarding welcome choices from the empty library. */
  onShowStartOptions?: () => void;
  /** Opens the photo-first flow for a new dish. */
  onAddDish: () => void;
  /** Opens plate and photo styling for a dish the user can edit. */
  onEditPlate: (dish: CollectionDish) => void;
}

type RecipeCard = Pick<Recipe, "id" | "title" | "description" | "imageUrl" | "cuisine" | "prepTime" | "cookTime" | "status"> & {
  recipeFlags?: RecipeFlag[];
};

type VersionIngredient = {
  name: string;
  quantity?: number;
  unit?: string;
  notes?: string;
  approximate?: boolean;
  quantityText?: string;
};

type NextTryIngredient = {
  name: string;
  quantity?: number | null;
  unit?: string | null;
  notes?: string | null;
  approximate?: boolean | null;
  quantityText?: string | null;
};

type VersionInstruction = {
  content?: string;
  text?: string;
  step?: number;
  stepNumber?: number;
  tip?: string;
  imageUrl?: string;
};

type RecipeVersion = {
  id: number;
  recipeId?: number;
  versionNumber: number;
  versionLabel: string | null;
  captureMethod: string;
  closenessRating: number | null;
  closenessNotes: string | null;
  changeNote: string | null;
  notes: string | null;
  createdAt: string;
  ingredients: VersionIngredient[];
  instructions: VersionInstruction[];
  sourceVersionId: number | null;
};

type RecipeNextTry = {
  id: number;
  sourceAttemptId: number | null;
  sourceVersionId: number | null;
  notes: string | null;
  ingredients: NextTryIngredient[];
  instructions: VersionInstruction[];
  createdAt: string;
  updatedAt: string;
};

function RecipeFlagBadges({ flags }: { flags?: RecipeFlag[] }) {
  if (!flags || flags.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-sm text-ui-muted">
      {flags.map((flag) => (
        <span
          key={flag}
          className="text-sm text-ui-muted"
        >
          {recipeFlagShortLabel(flag)}
        </span>
      ))}
    </div>
  );
}

function RecipeLibraryCard({
  recipe,
  onSelect,
  onCook,
  bookTitles = [],
}: {
  recipe: RecipeCard;
  onSelect: () => void;
  onCook?: () => void;
  bookTitles?: string[];
}) {
  const isDraft = recipe.status === "draft";
  const bookSubtitle = bookTitles.length > 0 ? `In ${bookTitles.join(" · ")}` : null;

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-ui-border bg-ui-surface-raised transition-[border-color,box-shadow] duration-150 hover:border-ui-border-strong hover:shadow-ui-raised">
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 flex-col text-left"
        aria-label={`Open ${recipe.title}`}
      >
        <div className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden bg-ui-surface-subtle sm:h-32">
          {recipe.imageUrl ? (
            <img
              src={recipe.imageUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <ChefHat className="h-8 w-8 text-ui-border-strong" aria-hidden="true" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-3.5">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <h3 className="line-clamp-2 min-w-0 text-sm font-semibold leading-5 text-ui-text transition-colors duration-150 group-hover:text-ui-accent">
              {recipe.title}
            </h3>
            {isDraft && (
              <span className="shrink-0 text-sm text-ui-muted">
                Draft
              </span>
            )}
          </div>
          {bookSubtitle && (
            <p className="mt-1 line-clamp-2 text-xs text-ui-muted" title={bookSubtitle}>
              {bookSubtitle}
            </p>
          )}
          {recipe.cuisine && (
            <p className="mt-1 truncate text-xs font-medium text-ui-accent">
              {recipe.cuisine}
            </p>
          )}
          <RecipeFlagBadges flags={recipe.recipeFlags} />
          {recipe.description && (
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-ui-muted">
              {recipe.description}
            </p>
          )}
          {(recipe.prepTime || recipe.cookTime) && (
            <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-3 text-[11px] font-medium text-ui-muted">
              {recipe.prepTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {recipe.prepTime}m prep
                </span>
              )}
              {recipe.cookTime && (
                <span className="inline-flex items-center gap-1">
                  <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                  {recipe.cookTime}m cook
                </span>
              )}
            </div>
          )}
        </div>
      </button>
      {onCook && !isDraft && (
        <div className="p-2.5">
          <button
            type="button"
            onClick={onCook}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ui-action px-3 text-sm font-semibold text-ui-action-text transition-colors duration-150 hover:bg-ui-action-hover"
            aria-label={`Cook ${recipe.title}`}
          >
            <ChefHat className="h-4 w-4" aria-hidden="true" />
            Cook with me
          </button>
        </div>
      )}
    </article>
  );
}

function RecipeFlagControls({
  flags,
  savingFlag,
  onToggle,
}: {
  flags: RecipeFlag[];
  savingFlag: RecipeFlag | null;
  onToggle: (flag: RecipeFlag) => void;
}) {
  return (
    <div className="flex gap-1.5">
      {RECIPE_FLAG_OPTIONS.map((option) => {
        const active = flags.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onToggle(option.value)}
            disabled={savingFlag !== null}
            className={
              "inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition disabled:opacity-60 " +
              (active
                ? "border-ui-highlight bg-ui-highlight text-ui-action"
                : "border-ui-night-line bg-ui-scrim text-ui-night-text hover:bg-ui-night")
            }
            title={option.description}
          >
            <Flag className="h-3 w-3" />
            {savingFlag === option.value ? "Saving" : option.shortLabel}
          </button>
        );
      })}
    </div>
  );
}

function formatNextTryAmount(ingredient: NextTryIngredient): string {
  if (ingredient.quantityText) return ingredient.quantityText;
  const quantity = ingredient.quantity == null ? "" : String(ingredient.quantity);
  const unit = ingredient.unit ?? "";
  return [ingredient.approximate && quantity ? "about " + quantity : quantity, unit]
    .filter(Boolean)
    .join(" ") || "agak-agak";
}

function instructionText(step: VersionInstruction): string {
  return step.content ?? step.text ?? "";
}

function NextTryPanel({
  nextTry,
  busy,
  onKeep,
  onDismiss,
}: {
  nextTry: RecipeNextTry;
  busy: string | null;
  onKeep: () => void;
  onDismiss: () => void;
}) {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ui-text">Try next time</h2>
          <p className="mt-1 text-sm leading-6 text-ui-muted">
            Cook it this way next time. If it works, keep the change and it becomes the recipe.
            The current recipe stays in History.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onKeep}
            disabled={busy !== null}
            className="min-h-11 rounded-full bg-ui-action px-3 py-2 text-xs font-semibold text-ui-action-text transition hover:bg-ui-accent disabled:opacity-60"
          >
            {busy === "keep" ? "Updating recipe..." : "Keep this change"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy !== null}
            className="min-h-11 rounded-full bg-ui-surface-raised px-3 py-2 text-xs font-semibold text-ui-muted transition hover:bg-ui-surface-raised disabled:opacity-60"
          >
            {busy === "dismiss" ? "Dropping..." : "Drop it"}
          </button>
        </div>
      </div>

      {nextTry.notes && (
        <div>
          <p className="text-xs font-semibold text-ui-muted">Your note</p>
          <p className="mt-0.5 text-sm italic leading-6 text-ui-text">“{nextTry.notes}”</p>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {nextTry.ingredients.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-ui-muted">Ingredients to try</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-ui-text">
              {nextTry.ingredients.slice(0, 5).map((ingredient, index) => (
                <li key={ingredient.name + index} className="flex gap-2">
                  <span className="font-semibold text-ui-text">{formatNextTryAmount(ingredient)}</span>
                  <span>{ingredient.name}</span>
                </li>
              ))}
              {nextTry.ingredients.length > 5 && <li className="text-xs text-ui-muted">+ {nextTry.ingredients.length - 5} more</li>}
            </ul>
          </div>
        )}
        {nextTry.instructions.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-ui-muted">Steps to try</h3>
            <ol className="mt-2 space-y-1.5 text-sm text-ui-text">
              {nextTry.instructions.slice(0, 3).map((step, index) => (
                <li key={index} className="line-clamp-2">
                  <span className="font-semibold text-ui-text">{step.step ?? step.stepNumber ?? index + 1}.</span> {instructionText(step)}
                </li>
              ))}
              {nextTry.instructions.length > 3 && <li className="text-xs text-ui-muted">+ {nextTry.instructions.length - 3} more steps</li>}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

export function RecipeView({ onCookRecipe, showFab = false, onShowStartOptions, onAddDish, onEditPlate }: RecipeViewProps) {
  const {
    recipes,
    loading,
    selectedRecipe,
    selectedRecipeLoading,
    updateRecipe,
    deleteRecipe,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    addInstruction,
    updateInstruction,
    deleteInstruction,
    selectRecipe,
    justCreatedRecipeId,
    clearJustCreated,
  } = useRecipeStore();
  const babyFit = useBabyFitFor(selectedRecipe);
  const babyVersion = useBabyVersionFor(selectedRecipe);
  const [showBabyVersion, setShowBabyVersion] = useState(false);
  useEffect(() => setShowBabyVersion(false), [selectedRecipe?.id]);
  const { addToast } = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  // Household-shared recipes show in the Library (not the personal list)
  // while the user is in a household. Reads the warmed tab cache entry.
  const { data: householdData } = useQuery({
    queryKey: viewCacheKey(user?.id ?? 0, viewUrls.households),
    queryFn: () => fetchViewJson(viewUrls.households),
    enabled: HOUSEHOLDS_ENABLED && Boolean(user?.id),
  });
  const inHousehold = Boolean((householdData as { household?: unknown } | undefined)?.household);
  const qc = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [prepTime, setPrepTime] = useState("");
  const [cookTime, setCookTime] = useState("");
  const [recipeYield, setRecipeYield] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [savingDescription, setSavingDescription] = useState(false);
  const [savingCuisine, setSavingCuisine] = useState(false);
  const [savingPrepTime, setSavingPrepTime] = useState(false);
  const [savingCookTime, setSavingCookTime] = useState(false);
  const [savingYield, setSavingYield] = useState(false);
  const [pendingStepSaves, setPendingStepSaves] = useState(0);
  const [pendingIngredientSaves, setPendingIngredientSaves] = useState(0);
  const [ingredientScale, setIngredientScale] = useState(1);
  // Recipe vs Cooking Card view. Remembered per user; the card is a
  // read-only transformation of the same data behind a kill switch.
  const RECIPE_VIEW_MODE_KEY = "mychelin:recipe-view-mode";
  const [viewMode, setViewModeState] = useState<"recipe" | "card">(() =>
    typeof window !== "undefined" &&
    window.localStorage.getItem(RECIPE_VIEW_MODE_KEY) === "card"
      ? "card"
      : "recipe"
  );
  const setViewMode = (mode: "recipe" | "card") => {
    setViewModeState(mode);
    try {
      window.localStorage.setItem(RECIPE_VIEW_MODE_KEY, mode);
    } catch {
      /* private mode — preference just doesn't persist */
    }
  };
  const [showAddToBookModal, setShowAddToBookModal] = useState(false);
  const [activeBookId, setActiveBookId] = useState<number | null>(null);
  const [activeBookRecipes, setActiveBookRecipes] = useState<RecipeCard[]>([]);
  const [loadingBookRecipes, setLoadingBookRecipes] = useState(false);
  const [showCreateBookModal, setShowCreateBookModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState<{ type: "recipe" | "book"; id: number; name: string } | null>(null);
  // Household share toggle (Slice 3) — local override while a toggle is in
  // flight / after it, reset whenever the selected recipe changes.
  const [shareHouseholdBusy, setShareHouseholdBusy] = useState(false);
  const [householdSharedOverride, setHouseholdSharedOverride] = useState<boolean | null>(null);
  const [showCookWithMe, setShowCookWithMe] = useState(false);
  const [showCookAlong, setShowCookAlong] = useState(false);
  const [compareVersions, setCompareVersions] = useState<{ base: number; compare: number } | null>(null);
  const [refinementVersion, setRefinementVersion] = useState<RecipeVersion | null>(null);
  const [viewingVersion, setViewingVersion] = useState<RecipeVersion | null>(null);
  const [versionTimelineKey, setVersionTimelineKey] = useState(0);
  const [showVersionFeedback, setShowVersionFeedback] = useState(false);
  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [showScratchpadModal, setShowScratchpadModal] = useState(false);
  const [pasteMode, setPasteMode] = useState<"paste" | "url">("paste");
  // "Surprise me by..." state for the inline book view. When the user
  // opens the filter popover we show an input; typing narrows the
  // random pool to recipes whose title or an ingredient matches.
  const [surpriseByOpen, setSurpriseByOpen] = useState(false);
  const [surpriseByQuery, setSurpriseByQuery] = useState("");
  const [nextTry, setNextTry] = useState<RecipeNextTry | null>(null);
  const [nextTryBusy, setNextTryBusy] = useState<string | null>(null);
  const [recipeEditMode, setRecipeEditMode] = useState(false);
  const [savingRecipeFlag, setSavingRecipeFlag] = useState<RecipeFlag | null>(null);
  const selectedRecipeRef = useRef(selectedRecipe);
  const { data: books = [] } = useQuery({
    queryKey: booksQueryKey(user?.id ?? 0),
    queryFn: fetchBooks,
    enabled: Boolean(user?.id),
    staleTime: 60_000,
  });

  const promptVersionFeedback = useCallback(() => {
    if (typeof window === "undefined") return;
    const key = "mychelin_pilot_feedback_prompted_first_version";
    if (window.localStorage.getItem(key) === "1") return;
    window.localStorage.setItem(key, "1");
    afterLeftovers(() => window.setTimeout(() => setShowVersionFeedback(true), 500));
  }, []);

  // Leaving edit mode saves the recipe to History (only if it changed).
  const recordHistory = useCallback(async (recipeId: number) => {
    try {
      const res = await fetch(`/api/recipes/${recipeId}/history/snapshot`, { method: "POST" });
      if (res.ok && (await res.json()).created) setVersionTimelineKey((key) => key + 1);
    } catch {
      // History catches up before the next Keep or Restore.
    }
  }, []);

  const bookTitlesById = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const book of books) {
      for (const recipeId of book.recipeIds) (map[recipeId] ??= []).push(book.title);
    }
    return map;
  }, [books]);

  // Cache recipes after a book is opened.
  const [bookRecipesCache, setBookRecipesCache] = useState<Record<number, RecipeCard[]>>({});
  const booksMembershipSignature = books
    .map((book) => `${book.id}:${book.recipeIds.join(",")}`)
    .join("|");
  const previousBooksMembershipSignature = useRef<string | null>(null);

  useEffect(() => {
    const previous = previousBooksMembershipSignature.current;
    previousBooksMembershipSignature.current = booksMembershipSignature;
    if (previous === null || previous === booksMembershipSignature) return;

    setBookRecipesCache({});
    if (activeBookId === null) return;

    let cancelled = false;
    setLoadingBookRecipes(true);
    fetch(`/api/books/${activeBookId}/recipes`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        setActiveBookRecipes(data);
        setBookRecipesCache({ [activeBookId]: data });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingBookRecipes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBookId, booksMembershipSignature]);

  // Listen for create-book events from sidebar/card grid
  useEffect(() => {
    const handler = () => setShowCreateBookModal(true);
    window.addEventListener("mychelin:create-book", handler);
    return () => window.removeEventListener("mychelin:create-book", handler);
  }, []);

  const handleCreateBook = useCallback(async (bookData: {
    title: string;
    description?: string;
    coverEmoji?: string;
    coverColor?: string;
  }) => {
    try {
      const res = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookData),
      });
      if (!res.ok) throw new Error("Failed to create book");
      setShowCreateBookModal(false);
      await qc.invalidateQueries({ queryKey: booksQueryKey(user?.id ?? 0) });
    } catch {}
  }, [qc, user?.id]);

  const handleOpenBook = useCallback(async (bookId: number) => {
    setActiveBookId(bookId);
    // Use cached data instantly if available
    if (bookRecipesCache[bookId]) {
      setActiveBookRecipes(bookRecipesCache[bookId]);
      setLoadingBookRecipes(false);
    } else {
      setLoadingBookRecipes(true);
      setActiveBookRecipes([]);
    }
    // Always refresh in background
    try {
      const res = await fetch(`/api/books/${bookId}/recipes`);
      if (res.ok) {
        const data = await res.json();
        setActiveBookRecipes(data);
        setBookRecipesCache((prev) => ({ ...prev, [bookId]: data }));
      }
    } catch {} finally {
      setLoadingBookRecipes(false);
    }
  }, [bookRecipesCache]);

  const handleCloseBook = useCallback(() => {
    setActiveBookId(null);
    setActiveBookRecipes([]);
  }, []);

  const handleDeleteBook = useCallback(
    async (book: BookSummary) => {
      const shared = (book.memberCount ?? 1) > 1;
      const confirmed = await confirm({
        title: `Delete ${book.title}?`,
        message: `Its recipes stay in your library.${shared ? " Members will lose access." : ""}`,
        confirmLabel: "Delete book",
        destructive: true,
      });
      if (!confirmed) return;
      try {
        const response = await fetch(`/api/books/${book.id}`, { method: "DELETE" });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || "Failed to delete book");
        }
        handleCloseBook();
        await qc.invalidateQueries({ queryKey: booksQueryKey(user?.id ?? 0) });
        addToast("Book deleted", "success");
      } catch (err) {
        addToast(err instanceof Error ? err.message : "Failed to delete book", "error");
      }
    },
    [addToast, confirm, handleCloseBook, qc, user?.id]
  );

  // Sync local state with selected recipe
  useEffect(() => {
    if (selectedRecipe) {
      setTitle(selectedRecipe.title);
      setDescription(selectedRecipe.description ?? "");
      setCuisine(selectedRecipe.cuisine ?? "");
      setPrepTime(selectedRecipe.prepTime?.toString() ?? "");
      setCookTime(selectedRecipe.cookTime?.toString() ?? "");
      setRecipeYield(selectedRecipe.yield ?? "");
      setIngredientScale(1);
    }
  }, [selectedRecipe]);

  useEffect(() => {
    selectedRecipeRef.current = selectedRecipe;
  }, [selectedRecipe]);

  // Seed edit mode only when the selected recipe changes. Updates while editing
  // should not relock the page mid-edit.
  useEffect(() => {
    const recipe = selectedRecipeRef.current;
    if (!recipe) {
      setRecipeEditMode(false);
      return;
    }
    const isEmptyRecipe =
      (recipe.ingredients?.length ?? 0) === 0 &&
      (recipe.instructions?.length ?? 0) === 0;
    const isFreshRecipe =
      recipe.id === justCreatedRecipeId ||
      (recipe.status === "draft" && isEmptyRecipe);
    setRecipeEditMode(isFreshRecipe);
  }, [selectedRecipe?.id, justCreatedRecipeId]);

  const loadNextTry = useCallback(async () => {
    if (!selectedRecipe) {
      setNextTry(null);
      return;
    }
    try {
      const response = await fetch("/api/recipes/" + selectedRecipe.id + "/next-try");
      if (!response.ok) {
        setNextTry(null);
        return;
      }
      const data = await response.json();
      setNextTry(data.nextTry ?? null);
    } catch {
      setNextTry(null);
    }
  }, [selectedRecipe]);

  useEffect(() => {
    void loadNextTry();
  }, [loadNextTry, versionTimelineKey]);

  // Clear the just-created flag once we navigate away from the freshly
  // created recipe, so selecting it again later doesn't re-trigger the
  // auto-focus + select-all on the title.
  useEffect(() => {
    if (
      justCreatedRecipeId != null &&
      selectedRecipe &&
      selectedRecipe.id !== justCreatedRecipeId
    ) {
      clearJustCreated();
    }
  }, [justCreatedRecipeId, selectedRecipe, clearJustCreated]);

  // Draft model (F1): empty recipes are no longer silently deleted when the
  // user navigates away. They persist as drafts (status='draft' on the row,
  // tucked into the Drafts sidebar section). The user can manually delete
  // them from the recipe page, or let them sit until they come back to
  // finish the capture. This removes the biggest friction point in the
  // "capture first, structure later" input flow.

  // Auto-promote a draft to active once it has ANY signal of real intent.
  // Rule: a draft becomes "active" (and moves from the Drafts section into
  // the main recipe list) as soon as EITHER a non-placeholder title is set
  // OR at least one ingredient or instruction is added. Either signal is
  // enough — if the user typed a title, they meant to save a recipe; if
  // they pasted ingredients, same thing. Drafts are reserved for the
  // fully-empty "clicked New Recipe by mistake" state. This client-side
  // effect is a fallback; the server also runs the same check on every
  // ingredient/instruction insert and PATCH to /api/recipes/:id.
  const selectedId = selectedRecipe?.id;
  const selectedStatus = selectedRecipe?.status;
  const selectedTitle = selectedRecipe?.title;
  const selectedIngredientCount = selectedRecipe?.ingredients?.length ?? 0;
  const selectedInstructionCount = selectedRecipe?.instructions?.length ?? 0;
  useEffect(() => {
    if (!selectedId || selectedStatus !== "draft") return;
    const hasRealTitle =
      !!selectedTitle &&
      selectedTitle.trim() !== "" &&
      selectedTitle !== "Untitled recipe";
    const hasContent = selectedIngredientCount > 0 || selectedInstructionCount > 0;
    if (!hasRealTitle && !hasContent) return;

    // Fire-and-forget PATCH. If it fails, the draft just stays a draft —
    // the effect re-fires when the user edits again.
    fetch(`/api/recipes/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "active" }),
    })
      .then((res) => {
        if (!res.ok) return;
        qc.invalidateQueries({ queryKey: ["recipes"] });
        qc.invalidateQueries({ queryKey: ["recipe", selectedId] });
        addToast("Draft saved as recipe", "success");
      })
      .catch(() => {
        /* silent */
      });
  }, [
    selectedId,
    selectedStatus,
    selectedTitle,
    selectedIngredientCount,
    selectedInstructionCount,
    qc,
    addToast,
  ]);

  const handleBlur = useCallback(
    async (field: "title" | "description" | "cuisine" | "prepTime" | "cookTime" | "yield", nextValue?: string) => {
      if (!selectedRecipe) return;

      const setters = {
        title: setSavingTitle,
        description: setSavingDescription,
        cuisine: setSavingCuisine,
        prepTime: setSavingPrepTime,
        cookTime: setSavingCookTime,
        yield: setSavingYield,
      };
      const values = { title, description, cuisine, prepTime, cookTime, yield: recipeYield };
      if (nextValue !== undefined) values[field] = nextValue;
      const originals = {
        title: selectedRecipe.title,
        description: selectedRecipe.description ?? "",
        cuisine: selectedRecipe.cuisine ?? "",
        prepTime: selectedRecipe.prepTime?.toString() ?? "",
        cookTime: selectedRecipe.cookTime?.toString() ?? "",
        yield: selectedRecipe.yield ?? "",
      };

      if (values[field] === originals[field]) return;

      setters[field](true);
      try {
        let updateValue: string | number | null = values[field] || null;
        if (field === "title" && !values[field].trim()) {
          updateValue = "Untitled recipe";
          setTitle("Untitled recipe");
        }
        
        // Convert time fields to numbers
        if (field === "prepTime" || field === "cookTime") {
          updateValue = values[field] ? parseInt(values[field], 10) : null;
        }

        await updateRecipe(selectedRecipe.id, {
          [field]: updateValue,
        } as Partial<Recipe>);
      } catch {
        addToast(`Failed to save ${field}`, "error");
      } finally {
        setters[field](false);
      }
    },
    [selectedRecipe, title, description, cuisine, prepTime, cookTime, recipeYield, updateRecipe, addToast]
  );

  // Library info autofill: drafts empty summary / dish style / timing /
  // yield from the recipe so nobody has to type them. Runs once per recipe
  // per device when its owner views it in reading mode (never mid-edit, so it
  // cannot race typing); "Fill empty fields" re-runs it on demand. The server
  // only writes columns that are still empty.
  const [autofilling, setAutofilling] = useState(false);
  const autofillTried = useRef<Set<number>>(new Set());
  const runAutofill = useCallback(
    async (recipeId: number, manual: boolean) => {
      setAutofilling(true);
      try {
        const res = await fetch(`/api/recipes/${recipeId}/autofill-details`, { method: "POST" });
        const data = (await res.json().catch(() => ({}))) as {
          filled?: Record<string, unknown>;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Could not fill the details");
        const labels: Record<string, string> = {
          description: "summary",
          cuisine: "dish style",
          prepTime: "prep time",
          cookTime: "cook time",
          yield: "yield",
        };
        const names = Object.keys(data.filled ?? {}).map((k) => labels[k] ?? k);
        if (names.length > 0) {
          await qc.invalidateQueries({ queryKey: ["recipe", recipeId] });
          await qc.invalidateQueries({ queryKey: ["recipes"] });
          addToast(`Filled in ${names.join(", ")}. Edit under Library info.`, "success");
        } else if (manual) {
          addToast("Nothing to fill from this recipe yet", "info");
        }
      } catch (err) {
        if (manual) addToast(err instanceof Error ? err.message : "Could not fill the details", "error");
      } finally {
        setAutofilling(false);
      }
    },
    [addToast, qc]
  );

  const autofillCandidateId =
    selectedRecipe &&
    user &&
    selectedRecipe.userId === user.id &&
    selectedRecipe.status !== "draft" &&
    !recipeEditMode &&
    selectedRecipe.ingredients.length > 0 &&
    selectedRecipe.instructions.length > 0 &&
    [
      selectedRecipe.description,
      selectedRecipe.cuisine,
      selectedRecipe.prepTime,
      selectedRecipe.cookTime,
      selectedRecipe.yield,
    ].some((v) => v === null || v === undefined || v === "")
      ? selectedRecipe.id
      : null;

  useEffect(() => {
    if (autofillCandidateId == null || autofillTried.current.has(autofillCandidateId)) return;
    autofillTried.current.add(autofillCandidateId);
    const key = `mychelin.autofill.v1.${autofillCandidateId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // storage blocked: the in-memory guard still limits it to once per visit
    }
    void runAutofill(autofillCandidateId, false);
  }, [autofillCandidateId, runAutofill]);

  const handleStorySave = useCallback(
    async (story: string) => {
      if (!selectedRecipe) return;
      await updateRecipe(selectedRecipe.id, { story: story || null });
    },
    [selectedRecipe, updateRecipe]
  );

  const handleCulturalSave = useCallback(
    async (field: string, value: string) => {
      if (!selectedRecipe) return;
      await updateRecipe(selectedRecipe.id, { [field]: value || null });
    },
    [selectedRecipe, updateRecipe]
  );

  const handleRatingSave = useCallback(
    async (field: "authenticityRating" | "tasteRating" | "nostalgiaRating", value: number | null) => {
      if (!selectedRecipe) return;
      await updateRecipe(selectedRecipe.id, { [field]: value });
    },
    [selectedRecipe, updateRecipe]
  );

  const handleToggleRecipeFlag = useCallback(async (flag: RecipeFlag) => {
    if (!selectedRecipe || savingRecipeFlag) return;
    const currentFlags = selectedRecipe.recipeFlags ?? [];
    const nextFlags = currentFlags.includes(flag)
      ? currentFlags.filter((item) => item !== flag)
      : [...currentFlags, flag];

    setSavingRecipeFlag(flag);
    try {
      const response = await fetch(`/api/recipes/${selectedRecipe.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeFlags: nextFlags }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error || "Failed to update recipe flag");
      }
      qc.setQueryData(["recipe", selectedRecipe.id], body);
      qc.invalidateQueries({ queryKey: ["recipes"] });
      qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to update recipe flag", "error");
    } finally {
      setSavingRecipeFlag(null);
    }
  }, [addToast, qc, savingRecipeFlag, selectedRecipe]);

  const handleScratchpadRecipeUpdate = useCallback(async (draft: ManualRecipeDraft) => {
    if (!selectedRecipe) return;

    const response = await fetch(`/api/recipes/${selectedRecipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, status: "active" }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Failed to save recipe notes");
    }

    qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
    qc.invalidateQueries({ queryKey: ["recipes"] });
    setRecipeEditMode(false);
    setShowScratchpadModal(false);
    void recordHistory(selectedRecipe.id);
    addToast("Recipe structured from notes", "success");
  }, [addToast, qc, recordHistory, selectedRecipe]);


  const handleVoiceSave = useCallback(
    async (blob: Blob, duration: number) => {
      if (!selectedRecipe) return;
      const formData = new FormData();
      formData.append("file", blob, `recording-${Date.now()}.webm`);
      formData.append("duration", String(duration));
      try {
        const res = await fetch(`/api/recipes/${selectedRecipe.id}/voice`, {
          method: "POST",
          body: formData,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          addToast(body.error || "Failed to save recording", "error");
          return;
        }
        addToast("Voice recording saved", "success");
        // Refresh recipe data
        qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
      } catch {
        addToast("Failed to save recording", "error");
      }
    },
    [selectedRecipe, addToast, qc]
  );

  const handleVoiceDelete = useCallback(
    async (id: string) => {
      if (!selectedRecipe) return;
      await fetch(`/api/recipes/${selectedRecipe.id}/voice/${id}`, {
        method: "DELETE",
      });
      qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
    },
    [selectedRecipe, qc]
  );

  const handlePhotoUpload = useCallback(
    async (file: File, onProgress?: (progress: number | null) => void) => {
      if (!selectedRecipe) return;
      const recipeId = selectedRecipe.id;
      const formData = new FormData();
      formData.append("file", file);
      try {
        onProgress?.(0);
        const body = await new Promise<NonNullable<import("@/store/RecipeStore").RecipeWithRelations["photos"]>[number]>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", `/api/recipes/${recipeId}/photos`);
          xhr.upload.onprogress = (event) => {
            if (!event.lengthComputable || event.total === 0) {
              onProgress?.(null);
              return;
            }
            onProgress?.(Math.min(95, Math.max(1, (event.loaded / event.total) * 95)));
          };
          xhr.onerror = () => reject(new Error("Photo upload failed. Please try again."));
          xhr.onabort = () => reject(new Error("Photo upload was cancelled."));
          xhr.onload = () => {
            const responseBody = (() => {
              try {
                return xhr.responseText ? JSON.parse(xhr.responseText) : {};
              } catch {
                return {};
              }
            })();

            if (xhr.status < 200 || xhr.status >= 300) {
              reject(new Error(responseBody.error || "Failed to upload photo"));
              return;
            }

            onProgress?.(100);
            resolve(responseBody);
          };
          xhr.send(formData);
        });
        qc.setQueryData<import("@/store/RecipeStore").RecipeWithRelations | null>(
          ["recipe", recipeId],
          (current) => {
            if (!current) return current;
            const nextPhotos = [...(current.photos ?? []), body];
            return {
              ...current,
              imageUrl: current.imageUrl || body.blobUrl,
              photos: nextPhotos,
            };
          }
        );
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["recipe", recipeId] }),
          qc.invalidateQueries({ queryKey: ["recipes"] }),
        ]);
        addToast("Photo uploaded", "success");
      } catch (err) {
        addToast(err instanceof Error ? err.message : "Failed to upload photo", "error");
        throw err;
      }
    },
    [selectedRecipe, addToast, qc]
  );

  const handlePhotoRemove = useCallback(
    async (photoId: string) => {
      if (!selectedRecipe) return;
      await fetch(`/api/recipes/${selectedRecipe.id}/photos/${photoId}`, {
        method: "DELETE",
      });
      qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
    },
    [selectedRecipe, qc]
  );

  const [beautifyingPhotoId, setBeautifyingPhotoId] = useState<string | null>(null);
  const handlePhotoBeautify = useCallback(
    async (photo: { id: string }) => {
      if (!selectedRecipe || beautifyingPhotoId) return;
      setBeautifyingPhotoId(photo.id);
      try {
        const response = await fetch(
          `/api/recipes/${selectedRecipe.id}/photos/${photo.id}/beautify`,
          { method: "POST" }
        );
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error || "Failed to beautify photo");
        }
        qc.setQueryData<import("@/store/RecipeStore").RecipeWithRelations | null>(
          ["recipe", selectedRecipe.id],
          (current) =>
            current
              ? { ...current, photos: [...(current.photos ?? []), body] }
              : current
        );
        addToast("Painterly version ready", "success");
      } catch (err) {
        addToast(err instanceof Error ? err.message : "Beautify failed", "error");
      } finally {
        setBeautifyingPhotoId(null);
      }
    },
    [selectedRecipe, beautifyingPhotoId, qc, addToast]
  );

  const handleDelete = useCallback(async () => {
    if (!selectedRecipe) return;
    const confirmed = await confirm({
      title: `Delete ${selectedRecipe.title || "this recipe"}?`,
      message: "This cannot be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await deleteRecipe(selectedRecipe.id);
      addToast("Recipe deleted", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to delete recipe", "error");
    }
  }, [selectedRecipe, deleteRecipe, addToast, confirm]);

  // ── Household share toggle (Slice 3) ─────────────────────
  // Reset the local override whenever the selected recipe changes.
  useEffect(() => {
    setHouseholdSharedOverride(null);
  }, [selectedRecipe?.id]);

  const isHouseholdShared = householdSharedOverride ?? Boolean(selectedRecipe?.sharedToHouseholdAt);

  const toggleHouseholdShare = useCallback(async () => {
    if (!selectedRecipe || shareHouseholdBusy) return;
    setShareHouseholdBusy(true);
    try {
      const res = await fetch(`/api/recipes/${selectedRecipe.id}/household-share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shared: !isHouseholdShared }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(data.error || "Failed to update household share", "error");
        return;
      }
      setHouseholdSharedOverride(data.shared === true);
      addToast(
        data.shared ? "Shared with household" : "No longer shared with household",
        "success"
      );
      qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
    } catch {
      addToast("Failed to update household share", "error");
    } finally {
      setShareHouseholdBusy(false);
    }
  }, [addToast, isHouseholdShared, qc, selectedRecipe, shareHouseholdBusy]);

  const handleBookChange = useCallback(
    async (bookId: number | null) => {
      if (!selectedRecipe) return;
      await updateRecipe(selectedRecipe.id, { bookId });
      await qc.invalidateQueries({ queryKey: booksQueryKey(user?.id ?? 0) });
    },
    [qc, selectedRecipe, updateRecipe, user?.id]
  );

  const flushEditableFields = useCallback(async ({
    blurActive = false,
    notify = false,
  }: { blurActive?: boolean; notify?: boolean } = {}) => {
    // Blur whatever is currently focused when the user explicitly locks the
    // recipe. Timed autosave should stay quiet and avoid stealing focus.
    if (blurActive) {
      const active = document.activeElement as HTMLElement | null;
      if (active && typeof active.blur === "function") active.blur();
    }

    await Promise.all([
      handleBlur("title"),
      handleBlur("description"),
      handleBlur("cuisine"),
      handleBlur("prepTime"),
      handleBlur("cookTime"),
      handleBlur("yield"),
    ]);
    if (notify) addToast("Changes saved", "success");
  }, [addToast, handleBlur]);

  useEffect(() => {
    if (!recipeEditMode) return;
    const interval = window.setInterval(() => {
      void flushEditableFields();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [flushEditableFields, recipeEditMode]);

  const handleSaveAndLock = async () => {
    await flushEditableFields({ blurActive: true, notify: true });
    setRecipeEditMode(false);
    if (selectedRecipe) void recordHistory(selectedRecipe.id);
  };


  // Modals — rendered outside early returns so they're always available
  const shareModalEl = showShareModal ? (
    <ShareModal
      resourceType={showShareModal.type}
      resourceId={showShareModal.id}
      resourceName={showShareModal.name}
      onClose={() => setShowShareModal(null)}
    />
  ) : null;

  const keepNextTry = useCallback(async () => {
    if (!selectedRecipe || !nextTry) return;
    setNextTryBusy("keep");
    try {
      const response = await fetch("/api/recipes/" + selectedRecipe.id + "/next-try/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Could not update the recipe");
      }
      setNextTry(null);
      setVersionTimelineKey((key) => key + 1);
      qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      addToast("Recipe updated. The old one is in History.", "success");
      promptVersionFeedback();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Could not update the recipe", "error");
    } finally {
      setNextTryBusy(null);
    }
  }, [addToast, nextTry, promptVersionFeedback, qc, selectedRecipe]);

  const dismissNextTry = useCallback(async () => {
    if (!selectedRecipe || !nextTry) return;
    setNextTryBusy("dismiss");
    try {
      const response = await fetch("/api/recipes/" + selectedRecipe.id + "/next-try", { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Failed to discard next try");
      }
      setNextTry(null);
      addToast("Next try discarded", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to discard next try", "error");
    } finally {
      setNextTryBusy(null);
    }
  }, [addToast, nextTry, selectedRecipe]);

  const createBookModalEl = showCreateBookModal ? (
    <CreateBookModal
      onClose={() => setShowCreateBookModal(false)}
      onCreateBook={handleCreateBook}
    />
  ) : null;

  // Surprise-me-by modal — extracted as a variable so it renders in
  // BOTH the card-grid return and the recipe-detail return.
  const surpriseByModal = (
    <Dialog
      open={surpriseByOpen}
      onClose={() => setSurpriseByOpen(false)}
      title="Surprise me by…"
      subtitle="Narrow the random pick by an ingredient, cuisine, or keyword."
      mobileFullHeight={false}
      footer={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => setSurpriseByOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            onClick={async () => {
              const q = surpriseByQuery.trim();
              if (!q) {
                if (recipes.length > 0) {
                  const r = recipes[Math.floor(Math.random() * recipes.length)];
                  selectRecipe(r.id);
                  setSurpriseByOpen(false);
                }
                return;
              }
              try {
                const res = await fetch(`/api/recipes/search?q=${encodeURIComponent(q)}`);
                if (!res.ok) throw new Error("Search failed");
                const data = (await res.json()) as { results: Array<{ recipe: { id: number } }> };
                const matches = data.results.map((r) => r.recipe);
                if (matches.length === 0) {
                  addToast(`No recipes match "${q}"`, "error");
                  return;
                }
                const pick = matches[Math.floor(Math.random() * matches.length)];
                selectRecipe(pick.id);
                setSurpriseByOpen(false);
              } catch {
                addToast("Search failed, try again", "error");
              }
            }}
          >
            <Shuffle className="h-4 w-4" />
            Pick one
          </Button>
        </div>
      }
    >
      <input
        type="text"
        autoFocus
        value={surpriseByQuery}
        onChange={(e) => setSurpriseByQuery(e.target.value)}
        placeholder="Search by ingredient, cuisine, or keyword…"
        aria-label="Narrow random pick by ingredient, cuisine, or keyword"
        className="w-full rounded-xl border border-ui-border-strong bg-ui-surface-subtle px-3 py-2.5 text-sm outline-none transition focus:border-ui-accent focus:bg-ui-surface-raised focus:ring-2 focus:ring-ui-focus-soft placeholder:text-ui-muted"
      />
    </Dialog>
  );

  // Keep the Library geometry stable while recipes load.
  if (loading && recipes.length === 0) {
    return (
      <div className="flex-1 overflow-hidden bg-ui-bg">
        <div
          className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6"
          role="status"
          aria-label="Loading recipe library"
        >
          <div className="border-b border-ui-border pb-5">
            <div className="h-9 w-44 animate-pulse rounded bg-ui-surface-subtle" />
            <div className="mt-2 h-4 w-32 animate-pulse rounded bg-ui-surface-subtle" />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="overflow-hidden rounded-xl border border-ui-border bg-ui-surface-raised"
              >
                <div className="h-28 animate-pulse bg-ui-surface-subtle sm:h-32" />
                <div className="space-y-2 p-3.5">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-ui-surface-subtle" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-ui-surface-subtle" />
                  <div className="h-3 w-full animate-pulse rounded bg-ui-surface-subtle" />
                </div>
              </div>
            ))}
          </div>
          <span className="sr-only">Loading recipes</span>
        </div>
        {createBookModalEl}
        {shareModalEl}
      </div>
    );
  }

  if (!selectedRecipe) {
    if (recipes.length === 0) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center-safe overflow-y-auto bg-ui-bg px-5 py-10 pb-28 text-ui-muted md:pb-10">
          <div className="mx-auto max-w-md text-center">
            <img
              src="/icons/icon-welcome.png"
              alt=""
              className="mx-auto mb-5 h-20 w-20"
            />
            <h2 className="app-editorial-title text-3xl leading-none text-ui-text sm:text-4xl">
              Start your recipe library
            </h2>
            <p className="mt-3 text-sm leading-6">
              Add a family recipe, a dish you want to try, or notes you already cook from.
            </p>
            <button
              type="button"
              onClick={onAddDish}
              className="mx-auto mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ui-action px-4 text-sm font-semibold text-ui-action-text transition-colors duration-150 hover:bg-ui-action-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add your first dish
            </button>
            {onShowStartOptions && (
              <button
                type="button"
                onClick={onShowStartOptions}
                className="mx-auto mt-3 flex min-h-11 items-center justify-center px-4 text-sm font-semibold text-ui-accent transition-colors duration-150 hover:text-ui-text"
              >
                Show start options
              </button>
            )}
          </div>
          {inHousehold && (
            <div className="mx-auto mt-10 w-full max-w-2xl text-left">
              <HouseholdSharedRecipes onCookRecipe={onCookRecipe} />
            </div>
          )}
          {createBookModalEl}
          {shareModalEl}
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto bg-ui-bg pb-28 md:pb-8">
        <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
          {activeBookId ? (() => {
            const activeBook = books.find((book) => book.id === activeBookId);
            return (
              <>
                <header className="mb-7 border-b border-ui-border pb-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCloseBook}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ui-muted transition-colors duration-150 hover:bg-ui-surface-subtle hover:text-ui-text"
                      aria-label="Back to recipe library"
                      title="Back to Library"
                    >
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <span className="shrink-0 text-2xl" aria-hidden="true">
                      {activeBook?.coverEmoji ?? "📚"}
                    </span>
                    <h2 className="app-editorial-title min-w-0 truncate text-3xl leading-none text-ui-text sm:text-4xl">
                      {activeBook?.title ?? "Book"}
                    </h2>
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-ui-muted">
                      {activeBookRecipes.length} recipe{activeBookRecipes.length === 1 ? "" : "s"}
                    </p>
                    <div className="flex items-center gap-2">
                      {activeBook && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowShareModal({
                              type: "book",
                              id: activeBook.id,
                              name: activeBook.title,
                            })
                          }
                          className="flex h-11 w-11 items-center justify-center rounded-full border border-ui-border-strong bg-ui-surface-raised text-ui-muted transition-colors duration-150 hover:bg-ui-surface-subtle hover:text-ui-accent"
                          aria-label={`Share ${activeBook.title}`}
                          title="Share book"
                        >
                          <Share2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      {activeBook?.isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(activeBook)}
                          className="flex h-11 w-11 items-center justify-center rounded-full border border-ui-border-strong bg-ui-surface-raised text-ui-muted transition-colors duration-150 hover:bg-ui-danger-soft hover:text-ui-danger"
                          aria-label={`Delete ${activeBook.title}`}
                          title="Delete book"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const response = await fetch("/api/recipes", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                title: "Untitled Recipe",
                                bookId: activeBookId,
                              }),
                            });
                            if (!response.ok) return;
                            const newRecipe = await response.json();
                            qc.invalidateQueries({ queryKey: ["recipes"] });
                            qc.invalidateQueries({ queryKey: booksQueryKey(user?.id ?? 0) });
                            selectRecipe(newRecipe.id);
                          } catch {}
                        }}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-ui-action px-4 text-sm font-semibold text-ui-action-text transition-colors duration-150 hover:bg-ui-action-hover"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add recipe
                      </button>
                    </div>
                  </div>
                </header>

                {loadingBookRecipes ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading recipes">
                    {[0, 1, 2].map((item) => (
                      <div
                        key={item}
                        className="overflow-hidden rounded-xl border border-ui-border bg-ui-surface-raised"
                      >
                        <div className="h-28 animate-pulse bg-ui-surface-subtle sm:h-32" />
                        <div className="space-y-2 p-3.5">
                          <div className="h-4 w-2/3 animate-pulse rounded bg-ui-surface-subtle" />
                          <div className="h-3 w-1/3 animate-pulse rounded bg-ui-surface-subtle" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : activeBookRecipes.length === 0 ? (
                  <div className="border-y border-ui-border py-12 text-center">
                    <BookOpen className="mx-auto h-7 w-7 text-ui-accent" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold text-ui-text">
                      No recipes in this book yet
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-ui-muted">
                      Add a recipe here or assign an existing recipe from its Library information.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {activeBookRecipes.map((recipe) => (
                      <RecipeLibraryCard
                        key={recipe.id}
                        recipe={recipe}
                        onSelect={() => selectRecipe(recipe.id)}
                        onCook={onCookRecipe ? () => onCookRecipe(recipe.id) : undefined}
                      />
                    ))}
                  </div>
                )}

                <section className="mt-10 border-t border-ui-border pt-7">
                  <div className="mb-4">
                    <h3 className="text-base font-semibold text-ui-text">
                      Cooking principles
                    </h3>
                    <p className="mt-1 text-sm text-ui-muted">
                      Shared cues and habits that apply across this book.
                    </p>
                  </div>
                  <CookingPrinciples
                    bookId={activeBookId}
                    canEdit={true}
                    isOwner={true}
                  />
                </section>
              </>
            );
          })() : (
            <>
              <header className="mb-7 border-b border-ui-border pb-5">
                <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <div className="min-w-0">
                    <h2 className="app-editorial-title text-3xl leading-none text-ui-text sm:text-4xl">
                      Your Recipes
                    </h2>
                    <p className="mt-1.5 text-sm text-ui-muted">
                      {recipes.length} dish{recipes.length === 1 ? "" : "es"} in your collection
                    </p>
                    {onShowStartOptions && recipes.every((recipe) => recipe.status === "draft") && (
                      <button
                        type="button"
                        onClick={onShowStartOptions}
                        className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-ui-accent transition-colors duration-150 hover:text-ui-text"
                      >
                        Show start options
                      </button>
                    )}
                  </div>
                  <div className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
                    <Menu.Root>
                      <Menu.Trigger>
                        <button
                          type="button"
                          data-comfort-hide
                          className="inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-full border border-ui-border-strong bg-ui-surface-raised px-3 text-sm font-semibold text-ui-text transition-colors duration-150 hover:bg-ui-surface-subtle"
                        >
                          <Shuffle className="h-4 w-4 shrink-0 text-ui-accent" aria-hidden="true" />
                          <span className="sm:hidden">Surprise</span>
                          <span className="hidden sm:inline">Surprise me</span>
                        </button>
                      </Menu.Trigger>
                      <Menu.Content>
                        <Menu.Item
                          onClick={() => {
                            const random = recipes[Math.floor(Math.random() * recipes.length)];
                            selectRecipe(random.id);
                          }}
                        >
                          <Shuffle className="h-4 w-4" />
                          Just surprise me
                        </Menu.Item>
                        <Menu.Item
                          onClick={() => {
                            setSurpriseByQuery("");
                            setSurpriseByOpen(true);
                          }}
                        >
                          <Target className="h-4 w-4" />
                          Surprise me by…
                        </Menu.Item>
                      </Menu.Content>
                    </Menu.Root>
                    <button
                      type="button"
                      onClick={onAddDish}
                      className="inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-ui-action px-3 text-sm font-semibold text-ui-action-text transition-colors duration-150 hover:bg-ui-action-hover"
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">Add a dish</span>
                    </button>
                  </div>
                </div>
              </header>

              <section className="mb-12">
                <DishCollection dishes={recipes} onSelect={selectRecipe} bookTitlesById={bookTitlesById} />
              </section>

              {books.length > 0 && (
                <section className="mb-8">
                  <div className="mb-3 flex items-center justify-between gap-3 border-b border-ui-border pb-2">
                    <h3 className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ui-muted">
                      <BookOpen className="h-4 w-4 shrink-0 text-ui-accent" aria-hidden="true" />
                      Books
                    </h3>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent("mychelin:create-book"))}
                      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-ui-accent transition-colors duration-150 hover:bg-ui-accent-muted"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Create book
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {books.map((book) => (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => handleOpenBook(book.id)}
                        className="group flex min-w-0 items-center gap-3 rounded-lg border border-ui-border bg-ui-surface-raised p-3 text-left transition-[border-color,background-color] duration-150 hover:border-ui-border-strong hover:bg-ui-surface-subtle"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ui-surface-subtle text-xl" aria-hidden="true">
                          {book.coverEmoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ui-text group-hover:text-ui-accent">
                            {book.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-ui-muted">
                            {book.recipeCount} recipe{book.recipeCount === 1 ? "" : "s"}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-ui-muted" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {inHousehold && (
                <section className="mb-8">
                  <HouseholdSharedRecipes onCookRecipe={onCookRecipe} />
                </section>
              )}
            </>
          )}
        </div>
        {createBookModalEl}
        {shareModalEl}
        {surpriseByModal}
      </div>
    );
  }

  const anyFieldSaving =
    savingTitle ||
    savingDescription ||
    savingCuisine ||
    savingPrepTime ||
    savingCookTime ||
    savingYield ||
    pendingStepSaves > 0 ||
    pendingIngredientSaves > 0;

  // Progressive disclosure — badges show how many fields in each collapsed
  // tier have content. Helps users see at a glance that there's data tucked
  // away without having to open the section.
  //
  // Library info (6 fields): summary, cuisine/style, prep time, cook time, yield, book
  const detailsFilled = [
    selectedRecipe.description,
    selectedRecipe.cuisine,
    selectedRecipe.prepTime,
    selectedRecipe.cookTime,
    selectedRecipe.yield,
    selectedRecipe.bookId,
  ].filter((v) => v !== null && v !== undefined && v !== "").length;

  // Heritage (9 fields): story, origin, spoken language, occasion, family source,
  // generation, authenticityRating, tasteRating, nostalgiaRating
  const heritageFilled = [
    selectedRecipe.story,
    selectedRecipe.origin,
    selectedRecipe.dialect,
    selectedRecipe.occasion,
    selectedRecipe.familyMember,
    selectedRecipe.generation,
    selectedRecipe.authenticityRating,
    selectedRecipe.tasteRating,
    selectedRecipe.nostalgiaRating,
  ].filter((v) => v !== null && v !== undefined && v !== "").length;

  return (
    <div className={`relative flex-1 overflow-y-auto bg-ui-bg ${showFab ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-5 py-4 md:gap-7 md:py-6">
        {/* ─── Core tier — always visible ──────────────── */}

        <PhotoUploadSection
          variant="cover"
          title={
            <RecipeTitleCard
              recipe={selectedRecipe}
              title={title}
              onTitleChange={setTitle}
              onBlur={() => handleBlur("title")}
              isSaving={savingTitle}
              autoFocusTitle={
                !!selectedRecipe && selectedRecipe.id === justCreatedRecipeId
              }
              readOnly={!recipeEditMode}
              variant="cover"
            />
          }
          subtitle={
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ui-night-text [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">
              {recipeEditMode ? (
                <>
                  <span className="rounded-full bg-ui-highlight px-2.5 py-1 text-xs font-semibold text-ui-action [text-shadow:none]">Editing</span>
                  <RecipeSaveStatus isSaving={anyFieldSaving} updatedAt={selectedRecipe.updatedAt} onPhoto />
                </>
              ) : (
                <span className="text-sm font-semibold text-ui-action-text">Reading mode</span>
              )}
              {(bookTitlesById[selectedRecipe.id] ?? []).length > 0 && (
                <span>In {bookTitlesById[selectedRecipe.id].join(" · ")}</span>
              )}
              {selectedRecipe.cuisine && <span>{selectedRecipe.cuisine}</span>}
              {(selectedRecipe.prepTime || selectedRecipe.cookTime) && (
                <span>{[selectedRecipe.prepTime ? selectedRecipe.prepTime + "m prep" : null, selectedRecipe.cookTime ? selectedRecipe.cookTime + "m cook" : null].filter(Boolean).join(" · ")}</span>
              )}
            </div>
          }
          actions={
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <RecipeFlagControls
                flags={selectedRecipe.recipeFlags ?? []}
                savingFlag={savingRecipeFlag}
                onToggle={handleToggleRecipeFlag}
              />
              <button
                type="button"
                onClick={() => setShowShareModal({ type: "recipe", id: selectedRecipe.id, name: selectedRecipe.title })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ui-surface-raised px-3 text-xs font-semibold text-ui-action shadow-sm transition hover:bg-ui-surface-raised"
                aria-label="Share recipe"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
              {recipeEditMode && (
                <button
                  type="button"
                  onClick={() => onEditPlate(recipes.find((recipe) => recipe.id === selectedRecipe.id) ?? selectedRecipe)}
                  aria-label="Plate"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ui-surface-raised px-3 text-xs font-semibold text-ui-action shadow-sm transition-colors duration-150 hover:bg-ui-surface-subtle"
                >
                  <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Plate</span>
                </button>
              )}
              {recipeEditMode ? (
                <button
                  type="button"
                  onClick={handleSaveAndLock}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ui-surface-raised px-3 text-xs font-semibold text-ui-action shadow-sm transition hover:bg-ui-surface-raised"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span className="sm:hidden">Save</span>
                  <span className="hidden sm:inline">Save and lock</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRecipeEditMode(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ui-surface-raised px-3 text-xs font-semibold text-ui-action shadow-sm transition hover:bg-ui-surface-raised"
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            </div>
          }
          photos={(selectedRecipe.photos ?? []).map((p) => ({
            id: String(p.id),
            url: p.blobUrl,
            sortOrder: p.sortOrder ?? 0,
            source: p.source,
            sourcePhotoId: p.sourcePhotoId,
          }))}
          coverUrl={selectedRecipe.imageUrl}
          onUpload={handlePhotoUpload}
          onRemove={handlePhotoRemove}
          onBeautify={handlePhotoBeautify}
          beautifyingId={beautifyingPhotoId}
          readOnly={!recipeEditMode}
          onSetCover={async (photoUrl) => {
            if (!selectedRecipe) return;
            const response = await fetch(`/api/recipes/${selectedRecipe.id}/photos`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ photoUrl }),
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) {
              addToast(body.error || "Failed to update cover photo", "error");
              return;
            }
            qc.setQueryData<import("@/store/RecipeStore").RecipeWithRelations | null>(
              ["recipe", selectedRecipe.id],
              (current) => current ? { ...current, imageUrl: photoUrl } : current
            );
            qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
            qc.invalidateQueries({ queryKey: ["recipes"] });
            addToast("Cover photo updated", "success");
          }}
        />

        {nextTry && (
          <NextTryPanel
            nextTry={nextTry}
            busy={nextTryBusy}
            onKeep={() => void keepNextTry()}
            onDismiss={dismissNextTry}
          />
        )}

        {/* Empty-state CTAs keep the three creation routes one tap away. */}
        {!selectedRecipeLoading &&
          (selectedRecipe.ingredients?.length ?? 0) === 0 &&
          (selectedRecipe.instructions?.length ?? 0) === 0 && (
            <div className="flex flex-col gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
              <button
                type="button"
                onClick={() => setShowScratchpadModal(true)}
                className="group flex w-full items-center gap-3 rounded-xl border border-ui-border bg-ui-surface-raised px-3 py-2.5 text-left transition-[border-color,box-shadow] hover:border-ui-border-strong hover:shadow-md sm:flex-col sm:items-start sm:gap-3 sm:rounded-2xl sm:p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ui-accent-muted text-ui-accent sm:h-10 sm:w-10 sm:rounded-xl">
                  <PencilLine className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 sm:block">
                    <span className="text-sm font-semibold text-ui-text">Write or paste recipe</span>
                    <span className="text-xs text-ui-muted sm:ml-0 sm:mt-2 sm:block">
                      Local
                    </span>
                  </span>
                  <span className="mt-0.5 hidden text-xs leading-relaxed text-ui-muted sm:block">
                    Type naturally, paste OCR text, or drop in rough notes.
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPasteMode("url");
                  setShowPasteModal(true);
                }}
                className="group flex w-full items-center gap-3 rounded-xl border border-ui-border bg-ui-surface-raised px-3 py-2.5 text-left transition-[border-color,box-shadow] hover:border-ui-border-strong hover:shadow-md sm:flex-col sm:items-start sm:gap-3 sm:rounded-2xl sm:p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ui-accent-muted text-ui-accent sm:h-10 sm:w-10 sm:rounded-xl">
                  <Link2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 sm:block">
                    <span className="text-sm font-semibold text-ui-text">Import from link</span>
                    <span className="text-xs text-ui-muted sm:ml-0 sm:mt-2 sm:block">
                      AI
                    </span>
                  </span>
                  <span className="mt-0.5 hidden text-xs leading-relaxed text-ui-muted sm:block">
                    Paste a recipe page, blog post, or video URL.
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowCaptureModal(true)}
                className="group flex w-full items-center gap-3 rounded-xl border border-ui-border bg-ui-surface-raised px-3 py-2.5 text-left transition-[border-color,box-shadow] hover:border-ui-border-strong hover:shadow-md sm:flex-col sm:items-start sm:gap-3 sm:rounded-2xl sm:p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ui-accent-muted text-ui-accent sm:h-10 sm:w-10 sm:rounded-xl">
                  <Mic2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 sm:block">
                    <span className="text-sm font-semibold text-ui-text">Live conversation</span>
                    <span className="text-xs text-ui-muted sm:ml-0 sm:mt-2 sm:block">
                      AI
                    </span>
                  </span>
                  <span className="mt-0.5 hidden text-xs leading-relaxed text-ui-muted sm:block">
                    Record how it is made. Mychelin writes the recipe after.
                  </span>
                </span>
              </button>
            </div>
          )}

        {/* Forked from badge */}
        {selectedRecipe.forkedFrom && (
          <ForkedFromBadge
            forkedFrom={selectedRecipe.forkedFrom}
            onNavigate={(id) => selectRecipe(id)}
          />
        )}

        {/* Source URL attribution */}
        {selectedRecipe.sourceUrl && (
          <div className="flex items-center gap-1.5 text-sm text-ui-text">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <span>Imported from{" "}</span>
            <a
              href={selectedRecipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-2 hover:text-ui-text"
            >
              {(() => { try { return new URL(selectedRecipe.sourceUrl).hostname.replace(/^www\./, ""); } catch { return selectedRecipe.sourceUrl; } })()}
            </a>
          </div>
        )}

        {/* Recipe / Cooking Card view toggle (kill switch: COOKING_CARD_ENABLED) */}
        {COOKING_CARD_ENABLED && !recipeEditMode && (
          <div className="flex justify-center">
            <div className="inline-flex rounded-lg bg-ui-surface-subtle p-1" role="tablist" aria-label="Recipe view mode">
              {(["recipe", "card"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                    viewMode === mode
                      ? "bg-ui-action text-ui-action-text shadow-sm"
                      : "text-ui-muted hover:text-ui-text"
                  }`}
                >
                  {mode === "recipe" ? "Recipe" : "Card"}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Serving Scaler */}
        <ServingScaler
          baseYield={selectedRecipe.yield ?? ""}
          onScaleChange={setIngredientScale}
        />

        {babyFit && (viewMode !== "card" || recipeEditMode) && <BabyFitNote fit={babyFit} />}
        {babyVersion && babyVersion.version.mode !== "fits" && babyFit && (viewMode !== "card" || recipeEditMode) && (
          <div className="space-y-3">
            <Button variant="quiet" className="min-h-11" aria-expanded={showBabyVersion} onClick={() => setShowBabyVersion((open) => !open)}>
              {showBabyVersion ? "Hide baby version" : "Show baby version"}
            </Button>
            {showBabyVersion && <BabyVersionPanel version={babyVersion.version} ageMonths={babyVersion.ageMonths} />}
          </div>
        )}

        {COOKING_CARD_ENABLED && viewMode === "card" && !recipeEditMode ? (
          <CookingCard
            recipe={selectedRecipe}
            scale={ingredientScale}
            onStartCooking={() => setShowCookWithMe(true)}
          />
        ) : (
          <>
            {/* Ingredients */}
            <IngredientList
              ingredients={selectedRecipe.ingredients ?? []}
              recipeId={selectedRecipe.id}
              onAdd={addIngredient}
              onUpdate={updateIngredient}
              onDelete={deleteIngredient}
              scale={ingredientScale}
              readOnly={!recipeEditMode}
              loading={selectedRecipeLoading}
              onPendingSavesChange={setPendingIngredientSaves}
            />

            {/* Steps */}
            <RecipeSteps
              instructions={selectedRecipe.instructions ?? []}
              recipeId={selectedRecipe.id}
              onAdd={addInstruction}
              onUpdate={updateInstruction}
              onDelete={deleteInstruction}
              ingredients={selectedRecipe.ingredients ?? []}
              readOnly={!recipeEditMode}
              loading={selectedRecipeLoading}
              onPendingSavesChange={setPendingStepSaves}
            />
          </>
        )}

        {/* Cooking log & history — the improvement loop sits directly after
            the core recipe so the next cook is one glance away. */}
        <div className="space-y-3" aria-labelledby="cooking-log-heading">
          <div className="space-y-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <h2 id="cooking-log-heading" className="text-base font-semibold text-ui-text">
                Cooking log & history
              </h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-0 sm:flex sm:shrink-0 sm:items-center sm:justify-end">
              <button
                onClick={() => setShowCookWithMe(true)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-ui-action px-3 text-xs font-semibold text-ui-action-text transition-colors hover:bg-ui-accent"
              >
                <ChefHat className="h-3.5 w-3.5" />
                Cook with me
              </button>
              <button
                onClick={() => setShowCookAlong(true)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-ui-border-strong bg-ui-surface-raised px-3 text-xs font-semibold text-ui-accent transition-colors hover:bg-ui-accent-muted"
              >
                <PencilLine className="h-3.5 w-3.5" />
                I cooked this
              </button>
            </div>
          </div>

          <AttemptHistory
            recipeId={selectedRecipe.id}
            refreshKey={versionTimelineKey}
            onNextTrySaved={() => {
              void loadNextTry();
              addToast("Saved to Try next time", "success");
            }}
            onSuggestTweaks={(attempt) =>
              setRefinementVersion({
                id: selectedRecipe.activeVersionId ?? 0,
                versionNumber: 0,
                versionLabel: null,
                captureMethod: "cook_along",
                closenessRating: null,
                closenessNotes: [attempt.notes, attempt.nextTime].filter(Boolean).join(". "),
                changeNote: null,
                notes: null,
                createdAt: attempt.cookedAt,
                ingredients: selectedRecipe.ingredients as unknown as RecipeVersion["ingredients"],
                instructions: selectedRecipe.instructions as unknown as RecipeVersion["instructions"],
                sourceVersionId: null,
              })
            }
            onPromoted={(changed) => {
              setVersionTimelineKey((k) => k + 1);
              qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
              qc.invalidateQueries({ queryKey: ["recipes"] });
              if (!changed) {
                addToast("That is already the recipe", "info");
                return;
              }
              addToast("Recipe updated to what you cooked. The old one is in History.", "success");
              promptVersionFeedback();
            }}
          />

          <VersionTimeline
            key={versionTimelineKey}
            recipeId={selectedRecipe.id}
            onRestored={() => {
              qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
              qc.invalidateQueries({ queryKey: ["recipes"] });
              void loadNextTry();
              addToast("Recipe restored. The one it replaced is in History.", "success");
            }}
            onCompare={(baseId, compareId) =>
              setCompareVersions({ base: baseId, compare: compareId })
            }
            onVersionSelect={(version) => setViewingVersion(version)}
          />
        </div>

        {/* ─── Library info tier — collapsed by default ───── */}
        <CollapsibleSection
          title="Library info"
          subtitle="Short summary, dish style, timing, yield, book"
          badge={`${detailsFilled}/6`}
        >
          <div className="grid gap-4">
            <RecipeDetailsCard
              description={description}
              onDescriptionChange={setDescription}
              cuisine={cuisine}
              onCuisineChange={setCuisine}
              prepTime={prepTime}
              onPrepTimeChange={setPrepTime}
              cookTime={cookTime}
              onCookTimeChange={setCookTime}
              recipeYield={recipeYield}
              onYieldChange={setRecipeYield}
              onBlur={handleBlur}
              savingDescription={savingDescription}
              savingCuisine={savingCuisine}
              savingPrepTime={savingPrepTime}
              savingCookTime={savingCookTime}
              savingYield={savingYield}
              onAutofill={
                user && selectedRecipe.userId === user.id
                  ? () => void runAutofill(selectedRecipe.id, true)
                  : undefined
              }
              autofilling={autofilling}
            />
            {selectedRecipe && (
              <DishTypeEditor recipeId={selectedRecipe.id} editable={recipeEditMode} />
            )}
            <BookSelector
              currentBookId={selectedRecipe.bookId ?? null}
              onSave={handleBookChange}
            />
          </div>
        </CollapsibleSection>

        {/* ─── Heritage & Family tier — collapsed by default ── */}
        <CollapsibleSection
          title="Heritage & Family"
          subtitle="Family story, source, language, voice, ratings"
          badge={`${heritageFilled}/9`}
        >
          <div className="grid gap-4">
            <StorySection
              story={selectedRecipe.story ?? ""}
              onSave={handleStorySave}
            />

            <CulturalContextCard
              origin={selectedRecipe.origin ?? ""}
              dialect={selectedRecipe.dialect ?? ""}
              occasion={selectedRecipe.occasion ?? ""}
              familyMember={selectedRecipe.familyMember ?? ""}
              generation={selectedRecipe.generation ?? ""}
              onSave={handleCulturalSave}
            />

            <VoiceRecording
              recordings={(selectedRecipe.voiceRecordings ?? []).map((v) => ({
                id: String(v.id),
                url: v.blobUrl,
                duration: v.duration,
                label: v.label ?? undefined,
                createdAt: v.createdAt,
              }))}
              onSaveRecording={handleVoiceSave}
              onDeleteRecording={handleVoiceDelete}
            />

            <RatingSection
              authenticityRating={selectedRecipe.authenticityRating ?? null}
              tasteRating={selectedRecipe.tasteRating ?? null}
              nostalgiaRating={selectedRecipe.nostalgiaRating ?? null}
              onSave={handleRatingSave}
            />
          </div>
        </CollapsibleSection>

        {/* Share + Delete */}
        <div className="border-t border-ui-border pt-6 pb-28 md:pb-6 space-y-3">
          {/* Fork button — shown when current user is not the owner */}
          {user && selectedRecipe.userId !== user.id && (
            <RecipeForkButton
              recipeId={selectedRecipe.id}
              recipeTitle={selectedRecipe.title}
              onForked={(id) => {
                qc.invalidateQueries({ queryKey: ["recipes"] });
                selectRecipe(id);
              }}
            />
          )}
          <button
            onClick={() => setShowShareModal({ type: "recipe", id: selectedRecipe.id, name: selectedRecipe.title })}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-ui-border bg-ui-surface-raised px-4 py-3 text-sm font-medium text-ui-text transition-colors hover:border-ui-border-strong hover:bg-ui-accent-muted"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            Share Recipe
          </button>
          {HOUSEHOLDS_ENABLED && user && selectedRecipe.userId === user.id && (
            <button
              onClick={() => void toggleHouseholdShare()}
              disabled={shareHouseholdBusy}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-ui-border bg-ui-surface-raised px-4 py-3 text-sm font-medium text-ui-text transition-colors hover:border-ui-border-strong hover:bg-ui-accent-muted disabled:opacity-50"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              {isHouseholdShared ? "Shared with household — tap to unshare" : "Share with household"}
            </button>
          )}
          <button
            onClick={handleDelete}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-ui-border bg-ui-danger-soft px-4 py-3 text-sm font-medium text-ui-danger transition-colors hover:bg-ui-danger-soft"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            Delete Recipe
          </button>
        </div>
      </div>

      {/* Add to Book Modal */}
      {showAddToBookModal && selectedRecipe && (
        <AddToBookModal
          recipeId={selectedRecipe.id}
          recipeName={selectedRecipe.title}
          onClose={() => setShowAddToBookModal(false)}
        />
      )}

      {createBookModalEl}
      {shareModalEl}

      {/* Version modals */}
      {showCookWithMe && selectedRecipe && (
        <CookWithMeSession
          recipe={selectedRecipe}
          nextTry={
            nextTry
              ? {
                  notes: nextTry.notes,
                  ingredientCount: nextTry.ingredients.length,
                  stepCount: nextTry.instructions.length,
                }
              : null
          }
          onClose={() => setShowCookWithMe(false)}
          onComplete={() => {
            setVersionTimelineKey((k) => k + 1);
            qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
            qc.invalidateQueries({ queryKey: ["recipes"] });
            addToast("Saved to your Cooking log", "success");
          }}
        />
      )}

      {showCookAlong && selectedRecipe && (
        <CookAlongCapture
          recipeId={selectedRecipe.id}
          recipeTitle={selectedRecipe.title}
          onClose={() => setShowCookAlong(false)}
          onComplete={() => {
            setVersionTimelineKey((k) => k + 1);
            qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
            qc.invalidateQueries({ queryKey: ["recipes"] });
            addToast("Saved to your Cooking log", "success");
          }}
        />
      )}

      {compareVersions && selectedRecipe && (
        <VersionCompare
          recipeId={selectedRecipe.id}
          baseVersionId={compareVersions.base}
          compareVersionId={compareVersions.compare}
          onClose={() => setCompareVersions(null)}
        />
      )}

      {refinementVersion && selectedRecipe && (
        <RefinementPanel
          recipeId={selectedRecipe.id}
          recipeTitle={selectedRecipe.title}
          version={refinementVersion}
          onClose={() => setRefinementVersion(null)}
          onComplete={() => {
            setVersionTimelineKey((k) => k + 1);
            addToast("Saved to Try next time", "success");
          }}
        />
      )}

      {viewingVersion && (
        <VersionDetailsModal
          version={viewingVersion}
          onClose={() => setViewingVersion(null)}
          onRefine={() => {
            setRefinementVersion(viewingVersion);
            setViewingVersion(null);
          }}
        />
      )}

      {/* Live conversation modal — opened from the empty-state CTA above.
          Records the chat, turns it into text the user can correct, then
          PATCHes this recipe after review. */}
      {showCaptureModal && selectedRecipe && (
        <ConversationCapture
          recipeId={selectedRecipe.id}
          onClose={() => setShowCaptureModal(false)}
          onRecipeUpdated={() => {
            qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
            qc.invalidateQueries({ queryKey: ["recipes"] });
            addToast("Recipe updated from conversation!", "success");
          }}
        />
      )}

      {/* Link/text import modal — fetches a URL or extracts copied text, then PATCHes the current recipe. */}
      {showPasteModal && selectedRecipe && (
        <PasteRecipeModal
          recipeId={selectedRecipe.id}
          onClose={() => setShowPasteModal(false)}
          initialMode={pasteMode}
          keepTitle={!isPlaceholderTitle(selectedRecipe.title)}
          onRecipeUpdated={() => {
            qc.invalidateQueries({ queryKey: ["recipe", selectedRecipe.id] });
            qc.invalidateQueries({ queryKey: ["recipes"] });
            addToast(pasteMode === "url" ? "Recipe imported from link!" : "Recipe extracted from pasted text!", "success");
          }}
        />
      )}

      {showScratchpadModal && selectedRecipe && (
        <ManualRecipeScratchpadModal
          initialTitle={selectedRecipe.title === "Untitled recipe" ? "" : selectedRecipe.title}
          saveLabel="Save to recipe"
          onClose={() => setShowScratchpadModal(false)}
          onCreateRecipe={handleScratchpadRecipeUpdate}
        />
      )}

      {showVersionFeedback && (
        <PilotFeedbackPrompt
          stage="first_version"
          source="recipe_attempt_promotion"
          onClose={() => setShowVersionFeedback(false)}
        />
      )}

      {surpriseByModal}
    </div>
  );
}
