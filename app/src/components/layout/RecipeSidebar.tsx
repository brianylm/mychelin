"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useRecipeStore } from "@/store/RecipeStore";
import { searchRecipes, type SearchableRecipe } from "@/lib/recipe-search";
import { RecipeSearchHeader } from "./sidebar/RecipeSearchHeader";
import { RecipeListItem } from "./sidebar/RecipeListItem";
import { SidebarToolbar } from "./sidebar/SidebarToolbar";
import { ShareModal } from "@/components/sharing/ShareModal";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useConfirm } from "@/context/ConfirmContext";
import { bookTitlesForRecipe, booksQueryKey, fetchBooks } from "@/lib/books-client";
import { useBabyFitMap } from "@/components/baby/useBabyFit";
import { babyFitCopy, isBabyFriendly } from "@/lib/baby-fit-copy";

interface BookRecipe {
  id: number;
  title: string;
}

interface RecipeSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onWriteOrPaste?: () => void;
  onImportUrl?: () => void;
  onCookRecipe?: (recipeId: number) => void;
  onCaptureConversation?: () => void;
  onAiDraft?: () => void;
  onPhotoDish?: () => void;
  onManualRecipe?: () => void;
  mobileOnly?: boolean;
}

export function RecipeSidebar({
  isOpen,
  onClose,
  onWriteOrPaste,
  onImportUrl,
  onCookRecipe,
  onCaptureConversation,
  onAiDraft,
  onPhotoDish,
  onManualRecipe,
  mobileOnly = false,
}: RecipeSidebarProps) {
  const { user } = useAuth();
  const babyFitMap = useBabyFitMap();
  const {
    recipes,
    loading,
    error,
    selectedRecipeId,
    selectRecipe,
    deleteRecipe,
  } = useRecipeStore();

  const { addToast } = useToast();
  const confirm = useConfirm();

  const handleDeleteRecipe = useCallback(
    async (id: number) => {
      const recipe = recipes.find((r) => r.id === id);
      const confirmed = await confirm({
        title: `Delete ${recipe?.title || "this recipe"}?`,
        message: "This cannot be undone.",
        confirmLabel: "Delete",
        destructive: true,
      });
      if (!confirmed) return;
      try {
        await deleteRecipe(id);
        addToast("Recipe deleted", "success");
      } catch (err) {
        addToast(err instanceof Error ? err.message : "Failed to delete recipe", "error");
      }
    },
    [recipes, confirm, deleteRecipe, addToast]
  );

  const [query, setQuery] = useState("");
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isRecipesOpen, setIsRecipesOpen] = useState(true);
  const [isBooksOpen, setIsBooksOpen] = useState(true);
  const [babyFriendlyOnly, setBabyFriendlyOnly] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [shareTarget, setShareTarget] = useState<{ id: number; name: string } | null>(null);

  // User-scoped query key prevents cached books crossing account sessions.
  const { data: books = [] } = useQuery({
    queryKey: booksQueryKey(user?.id ?? 0),
    queryFn: fetchBooks,
    enabled: Boolean(user?.id),
    staleTime: 60_000,
  });
  const [expandedBooks, setExpandedBooks] = useState<Set<number>>(new Set());
  const [bookRecipes, setBookRecipes] = useState<Record<number, BookRecipe[]>>({});
  const booksMembershipSignature = books
    .map((book) => `${book.id}:${book.recipeIds.join(",")}`)
    .join("|");
  const previousBooksMembershipSignature = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen || !window.matchMedia("(max-width: 767px)").matches) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      const closeButton = sidebarRef.current?.querySelector<HTMLButtonElement>(
        'button[aria-label="Close library panel"]'
      );
      (closeButton ?? sidebarRef.current)?.focus();
    }, 50);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [isOpen]);

  const handleManualRecipe = useCallback(() => {
    onManualRecipe?.();
    onClose();
  }, [onClose, onManualRecipe]);

  // Listen for create-recipe event from mobile "New" button
  useEffect(() => {
    const handler = () => {
      handleManualRecipe();
    };
    window.addEventListener("mychelin:create-recipe", handler);
    return () => window.removeEventListener("mychelin:create-recipe", handler);
  }, [handleManualRecipe]);

  const fetchBookRecipes = useCallback((bookId: number) => {
    fetch(`/api/books/${bookId}/recipes`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setBookRecipes((prev) => ({ ...prev, [bookId]: data }));
      })
      .catch(() => {});
  }, []);

  const toggleBook = useCallback((bookId: number) => {
    const isOpening = !expandedBooks.has(bookId);
    setExpandedBooks((prev) => {
      const next = new Set(prev);
      if (next.has(bookId)) next.delete(bookId);
      else next.add(bookId);
      return next;
    });
    if (isOpening && !bookRecipes[bookId]) fetchBookRecipes(bookId);
  }, [bookRecipes, expandedBooks, fetchBookRecipes]);

  // The expanded-book list is fetched lazily. Refresh any open book when the
  // shared membership summary changes so it cannot stay stale after edits.
  useEffect(() => {
    const previous = previousBooksMembershipSignature.current;
    previousBooksMembershipSignature.current = booksMembershipSignature;
    if (previous === null || previous === booksMembershipSignature) return;

    setBookRecipes({});
    for (const bookId of expandedBooks) fetchBookRecipes(bookId);
  }, [booksMembershipSignature, expandedBooks, fetchBookRecipes]);

  // Local, typo-tolerant matches from the store show instantly. The server
  // search is a secondary source for recipes not in the local list; stale
  // responses are dropped via AbortController plus a request-id guard.
  const [serverResults, setServerResults] = useState<
    Array<{ recipe: typeof recipes[number]; matchedIngredient: string | null }>
  >([]);
  const [searching, setSearching] = useState(false);
  const searchRequestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = query.trim();
    const requestId = ++searchRequestIdRef.current;
    if (!trimmed) {
      setServerResults([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/recipes/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as {
          results: Array<{
            recipe: typeof recipes[number];
            matchedIngredient: string | null;
          }>;
        };
        if (requestId !== searchRequestIdRef.current) return;
        setServerResults(data.results ?? []);
      } catch {
        if (requestId !== searchRequestIdRef.current) return;
        setServerResults([]);
      } finally {
        if (requestId === searchRequestIdRef.current) setSearching(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [query]);

  const searchResults = useMemo(() => {
    const local = searchRecipes(
      recipes as unknown as SearchableRecipe[],
      query
    ).map((hit) => ({
      recipe: hit.recipe as unknown as typeof recipes[number],
      matchedIngredient: hit.matchedIngredient,
    }));
    const seen = new Set(local.map((r) => r.recipe.id));
    return [...local, ...serverResults.filter((r) => !seen.has(r.recipe.id))];
  }, [recipes, query, serverResults]);

  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    if (hasQuery) setIsRecipesOpen(true);
  }, [hasQuery]);

  const filteredRecipes = hasQuery
    ? searchResults.map((r) => r.recipe)
    : recipes;
  const matchedIngredientById = new Map<number, string>();
  for (const r of searchResults) {
    if (r.matchedIngredient)
      matchedIngredientById.set(r.recipe.id, r.matchedIngredient);
  }

  // Split drafts from active recipes. Drafts get their own collapsible
  // section above "All Recipes" so in-progress captures don't pollute
  // the main list. When the user is searching, skip the split — search
  // results appear as a flat list regardless of status.
  const draftRecipes = hasQuery
    ? []
    : filteredRecipes.filter((r) => r.status === "draft");
  const activeRecipes = hasQuery
    ? filteredRecipes
    : filteredRecipes.filter((r) => r.status !== "draft");
  const visibleDraftRecipes = babyFriendlyOnly ? draftRecipes.filter((r) => isBabyFriendly(babyFitMap.fits[r.id])) : draftRecipes;
  const visibleActiveRecipes = babyFriendlyOnly ? activeRecipes.filter((r) => isBabyFriendly(babyFitMap.fits[r.id])) : activeRecipes;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <button
          type="button"
          aria-label="Close library panel"
          className="fixed inset-0 z-30 bg-ui-scrim md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={sidebarRef}
        tabIndex={-1}
        aria-label="Recipe library"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[85vw] max-w-sm flex-col border-r border-ui-border bg-ui-surface-raised shadow-ui-overlay transition-[transform,visibility] duration-200 ease-out focus:outline-none",
          mobileOnly ? "md:hidden" : "md:static md:z-auto md:h-full md:w-72 md:translate-x-0 md:shadow-none lg:w-80",
          isOpen
            ? "visible translate-x-0"
            : "invisible pointer-events-none -translate-x-full md:visible md:pointer-events-auto"
        )}
      >
        {/* Header + search + toolbar */}
        <div className="space-y-3 border-b border-ui-border bg-ui-surface-raised px-5 py-3">
          <RecipeSearchHeader
            query={query}
            onQueryChange={setQuery}
            isExpanded={isSearchExpanded}
            onExpandToggle={setIsSearchExpanded}
            onClose={onClose}
          />

          {(loading || error) && (
            <div className="rounded-xl border border-ui-border bg-ui-accent-muted px-3 py-2 text-xs text-ui-text">
              {loading ? "Loading recipes…" : error}
            </div>
          )}

          <SidebarToolbar
            onCreateOpen={handleManualRecipe}
            onWriteOrPaste={onWriteOrPaste}
            onImportUrl={onImportUrl}
            onCaptureConversation={onCaptureConversation}
            onAiDraft={onAiDraft}
            onPhotoDish={onPhotoDish}
          />
        </div>

        {/* Recipe list + Books: peer sections under Create recipe. */}
        <div className="flex-1 overflow-y-auto px-2 py-3">
          <section className="mb-4">
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left transition-colors hover:bg-ui-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-1"
              aria-expanded={isRecipesOpen}
              onClick={() => setIsRecipesOpen((value) => !value)}
            >
              <span className="text-xs font-semibold text-ui-accent">
                {hasQuery ? "Search results" : "Recipe library"}
              </span>
              <span className="flex items-center gap-2">
                {!hasQuery && filteredRecipes.length > 0 && (
                  <span className="rounded-full bg-ui-accent-muted px-1.5 text-[10px] font-medium text-ui-accent">
                    {filteredRecipes.length}
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-ui-accent transition-transform",
                    isRecipesOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </span>
            </button>

            {isRecipesOpen && draftRecipes.length > 0 && (
              <div className="mb-3">
                <div className="flex items-center justify-between px-3 pb-1.5">
                  <span className="text-xs font-semibold text-ui-muted">
                    Drafts
                  </span>
                  <span className="rounded-full bg-ui-accent-muted px-1.5 text-[10px] font-medium text-ui-accent">
                    {draftRecipes.length}
                  </span>
                </div>
                <ul className="space-y-0.5">
                  {visibleDraftRecipes.map((recipe) => (
                    <RecipeListItem
                      key={recipe.id}
                      recipe={recipe}
                      isSelected={selectedRecipeId === recipe.id}
                      onSelect={(id) => {
                        selectRecipe(id);
                        onClose();
                      }}
                      onShare={(r) => setShareTarget({ id: r.id, name: r.title })}
                      onDelete={handleDeleteRecipe}
                      onCook={onCookRecipe}
                      matchedIngredient={matchedIngredientById.get(recipe.id)}
                      bookTitles={bookTitlesForRecipe(books, recipe.id)}
                      babyFitShort={babyFitMap.enabled && babyFitMap.fits[recipe.id] ? babyFitCopy(babyFitMap.fits[recipe.id]).short : undefined}
                    />
                  ))}
                </ul>
              </div>
            )}

            {babyFitMap.enabled && (
              <button type="button" aria-pressed={babyFriendlyOnly} onClick={() => setBabyFriendlyOnly((value) => !value)} className={`mb-2 ml-3 min-h-9 rounded-full border px-3 text-xs font-medium ${babyFriendlyOnly ? "border-ui-accent bg-ui-accent-muted text-ui-accent" : "border-ui-border text-ui-muted hover:bg-ui-surface-subtle"}`}>
                Baby-friendly
              </button>
            )}

            {isRecipesOpen && (visibleActiveRecipes.length === 0 && !loading && !searching ? (
              <p className="px-3 py-6 text-center text-sm text-ui-muted">
                {query
                  ? "No recipes match your search."
                  : babyFriendlyOnly
                    ? "No baby-friendly recipes match this view."
                  : draftRecipes.length > 0
                    ? "All your recipes are drafts. Add ingredients or steps to save them as complete recipes."
                    : "No recipes yet. Use Create recipe above to start one."}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {visibleActiveRecipes.map((recipe) => (
                  <RecipeListItem
                    key={recipe.id}
                    recipe={recipe}
                    isSelected={selectedRecipeId === recipe.id}
                    onSelect={(id) => {
                      selectRecipe(id);
                      onClose();
                    }}
                    onShare={(r) => setShareTarget({ id: r.id, name: r.title })}
                    onDelete={handleDeleteRecipe}
                    onCook={onCookRecipe}
                    matchedIngredient={matchedIngredientById.get(recipe.id)}
                    bookTitles={bookTitlesForRecipe(books, recipe.id)}
                    babyFitShort={babyFitMap.enabled && babyFitMap.fits[recipe.id] ? babyFitCopy(babyFitMap.fits[recipe.id]).short : undefined}
                  />
                ))}
              </ul>
            ))}
          </section>

          <section className="border-t border-ui-border pt-3">
            <div className="flex items-center justify-between gap-2 px-3 pb-1.5">
              <button
                type="button"
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left transition-colors hover:text-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-1"
                aria-expanded={isBooksOpen}
                onClick={() => setIsBooksOpen((value) => !value)}
              >
                <span className="text-xs font-semibold text-ui-accent">
                  Books
                </span>
                {books.length > 0 && (
                  <span className="rounded-full bg-ui-accent-muted px-1.5 text-[10px] font-medium text-ui-accent">
                    {books.length}
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "ml-auto h-4 w-4 shrink-0 text-ui-accent transition-transform",
                    isBooksOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent("mychelin:create-book"));
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ui-border text-ui-accent transition-colors hover:border-ui-border-strong hover:bg-ui-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-1"
                aria-label="Create book"
                title="Create book"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {isBooksOpen && (books.length > 0 ? (
              <ul className="space-y-0.5">
                {books.map((book) => (
                  <li key={book.id}>
                    <button
                      type="button"
                      onClick={() => toggleBook(book.id)}
                      aria-expanded={expandedBooks.has(book.id)}
                      className={cn(
                        "flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors hover:bg-ui-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-1",
                        expandedBooks.has(book.id) && "bg-ui-accent-muted text-ui-text"
                      )}
                    >
                      <ChevronRight
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 text-ui-muted transition-transform",
                          expandedBooks.has(book.id) && "rotate-90"
                        )}
                        aria-hidden="true"
                      />
                      <span>{book.coverEmoji}</span>
                      <span className="truncate font-medium text-ui-text">
                        {book.title}
                      </span>
                      <span className="ml-auto shrink-0 text-[10px] text-ui-muted">
                        {book.recipeCount}
                      </span>
                    </button>
                    {expandedBooks.has(book.id) && (
                      <ul className="ml-5 space-y-0.5 border-l border-ui-border py-1 pl-3">
                        {!bookRecipes[book.id] ? (
                          <li className="px-2 py-1.5 text-xs text-ui-muted">
                            Loading...
                          </li>
                        ) : bookRecipes[book.id].length === 0 ? (
                          <li className="px-2 py-1.5 text-xs text-ui-muted">
                            No recipes in this book
                          </li>
                        ) : (
                          bookRecipes[book.id].map((r) => (
                            <li key={r.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  selectRecipe(r.id);
                                  onClose();
                                }}
                                className={cn(
                                  "min-h-11 w-full truncate rounded-md px-2 text-left text-sm transition-colors hover:bg-ui-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-1",
                                  selectedRecipeId === r.id
                                    ? "bg-ui-accent-muted font-medium text-ui-text"
                                    : "text-ui-text"
                                )}
                              >
                                {r.title}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-2 text-xs text-ui-muted">
                No books yet. Use books later to organize recipes into collections.
              </p>
            ))}
          </section>
        </div>
      </aside>

      {shareTarget && (
        <ShareModal
          resourceType="recipe"
          resourceId={shareTarget.id}
          resourceName={shareTarget.name}
          onClose={() => setShareTarget(null)}
        />
      )}
    </>
  );
}
