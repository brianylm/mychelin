"use client";

import { useState, useCallback, useEffect, useRef, type ComponentType, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { RecipeStoreProvider, useRecipeStore, type RecipeWithRelations } from "@/store/RecipeStore";
import type { OnboardingStart } from "@/components/onboarding/OnboardingFlow";
import { RecipeSidebar } from "@/components/layout/RecipeSidebar";
import { RecipeView } from "@/components/recipes/RecipeView";
import { Header } from "@/components/layout/Header";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { LoadingAnimation } from "@/components/ui/LoadingAnimation";
import { BottomNav, type AppView } from "@/components/layout/BottomNav";
import { addButtonImage, useAddButtonStyle } from "@/components/layout/useAddButtonStyle";
import { DesktopNav } from "@/components/layout/DesktopNav";
import { useToast } from "@/context/ToastContext";
import { FIRST_COOK_MISSION_ENABLED, HOUSEHOLDS_ENABLED } from "@/lib/feature-flags";
import { invalidatePlanCaches, prefetchViewData, viewCacheKey, viewUrls } from "@/lib/view-cache";
import { parseView, serializeView } from "@/lib/view-url";
import { afterLeftovers } from "@/lib/leftovers-prompt";
import { MealReviewController } from "@/components/planner/MealReviewController";
import { LeftoversPrompt } from "@/components/planner/LeftoversPrompt";
import { NextMealCard, loadNextMeal } from "@/components/planner/NextMealCard";
import { PlanBabyMealIdeas } from "@/components/baby/BabyMealIdeas";
import type { CollectionDish } from "@/components/collection/DishCollection";
import type { RecipeRoute } from "@/components/collection/PhotoDishFlow";
import { isPlaceholderTitle } from "@/lib/dish-name";
import { Camera, ChevronLeft, Link, Mic2, PencilLine, Sparkles } from "lucide-react";

// Household settings and the cooking log open from Profile rather than
// the main nav, so they carry a way back.
function ProfileSubpage({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="mx-auto w-full max-w-3xl px-4 pt-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ui-muted transition-colors duration-150 hover:bg-ui-surface-subtle hover:text-ui-text"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Profile
        </button>
      </div>
      {children}
    </div>
  );
}

const LazyPanelFallback = () => (
  <div className="flex flex-1 items-center justify-center bg-ui-bg">
    <LoadingAnimation />
  </div>
);

// Main tab views load as separate chunks, warmed in the background after
// the library renders (see the warm-up effect below). next/dynamic always
// suspends on first mount, even for a chunk that is already loaded, and
// React then holds the fallback for up to ~300ms; this wrapper renders
// synchronously once its chunk has loaded and falls back only before.
function preloadableView<P extends object>(loader: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const preload = () => {
    pending ??= loader().then((component) => (Loaded = component));
    return pending;
  };
  function PreloadableView(props: P) {
    const [Component, setComponent] = useState<ComponentType<P> | null>(() => Loaded);
    useEffect(() => {
      if (Component) return;
      let active = true;
      preload().then((component) => {
        if (active) setComponent(() => component);
      });
      return () => {
        active = false;
      };
    }, [Component]);
    return Component ? <Component {...props} /> : <LazyPanelFallback />;
  }
  return Object.assign(PreloadableView, { preload });
}

const MealPlanView = preloadableView(() =>
  import("@/components/planner/MealPlanView").then((mod) => mod.MealPlanView)
);
const ProfileView = dynamic(
  () => import("@/components/profile/ProfileView").then((mod) => mod.ProfileView),
  { loading: LazyPanelFallback }
);
const ActivityView = preloadableView(() =>
  import("@/components/activity/ActivityView").then((mod) => mod.ActivityView)
);
const DiscoverView = dynamic(
  () => import("@/components/discover/DiscoverView").then((mod) => mod.DiscoverView),
  { loading: LazyPanelFallback }
);
const FridgeView = preloadableView(() =>
  import("@/components/fridge/FridgeView").then((mod) => mod.FridgeView)
);
const ShoppingListView = preloadableView(() =>
  import("@/components/shopping/ShoppingListView").then((mod) => mod.ShoppingListView)
);
const HouseholdView = HOUSEHOLDS_ENABLED
  ? preloadableView(() =>
      import("@/components/household/HouseholdView").then((mod) => mod.HouseholdView)
    )
  : null;
const RecipeSearchModal = dynamic(
  () => import("@/components/search/RecipeSearchModal").then((mod) => mod.RecipeSearchModal)
);
const PasteRecipeModal = dynamic(
  () => import("@/components/capture/PasteRecipeModal").then((mod) => mod.PasteRecipeModal)
);
const ConversationCapture = dynamic(
  () => import("@/components/capture/ConversationCapture").then((mod) => mod.ConversationCapture)
);
const PhotoDishFlow = dynamic(
  () => import("@/components/collection/PhotoDishFlow").then((mod) => mod.PhotoDishFlow)
);
const AiDraftRecipeModal = dynamic(
  () => import("@/components/capture/AiDraftRecipeModal").then((mod) => mod.AiDraftRecipeModal)
);
const ManualRecipeScratchpadModal = dynamic(
  () => import("@/components/capture/ManualRecipeScratchpadModal").then((mod) => mod.ManualRecipeScratchpadModal)
);
const OnboardingFlow = dynamic(
  () => import("@/components/onboarding/OnboardingFlow").then((mod) => mod.OnboardingFlow),
  { loading: LazyPanelFallback }
);
const CookWithMeSession = dynamic(
  () => import("@/components/recipes/CookWithMeSession").then((mod) => mod.CookWithMeSession)
);
const MultiCookWithMeSession = dynamic(
  () => import("@/components/recipes/MultiCookWithMeSession").then((mod) => mod.MultiCookWithMeSession)
);
const PilotFeedbackPrompt = dynamic(
  () => import("@/components/pilot/PilotFeedbackPrompt").then((mod) => mod.PilotFeedbackPrompt)
);
const FirstCookMissionCard = dynamic(
  () => import("@/components/mission/FirstCookMissionCard").then((mod) => mod.FirstCookMissionCard),
  { loading: () => null }
);
const FirstCookMissionFlow = dynamic(
  () => import("@/components/mission/FirstCookMissionFlow").then((mod) => mod.FirstCookMissionFlow),
  { loading: LazyPanelFallback }
);

type PilotFeedbackStage = "first_capture" | "first_cook" | "first_version" | "pilot_general";

export function RecipeWorkspace() {
  const { user, loading } = useAuth();
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [currentView, setCurrentViewState] = useState<AppView>("recipes");

  // Keep ?view= in the URL so a refresh keeps the tab and Back steps
  // through tabs. Other query params and the hash are preserved. Skips the
  // history write when the URL would not change (e.g. "recipes" while a
  // recipe is open: RecipeStore owns that entry).
  const setCurrentView = useCallback(
    (view: AppView, opts?: { replace?: boolean }) => {
      setCurrentViewState(view);
      if (typeof window === "undefined") return;
      const next = serializeView(view, window.location);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (next === current) return;
      if (opts?.replace) window.history.replaceState(window.history.state, "", next);
      else window.history.pushState(window.history.state, "", next);
    },
    []
  );

  // Read the URL after mount (not in the initial state) to avoid a
  // hydration mismatch, and follow Back/Forward.
  useEffect(() => {
    const sync = () => setCurrentViewState(parseView(window.location.search));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [onboardingStart, setOnboardingStart] = useState<OnboardingStart>(null);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    fetch("/api/user/preferences")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const pendingSignup =
          window.localStorage.getItem("mychelin_onboarding_pending") === "1";
        const createdAt = data.createdAt ? Date.parse(data.createdAt) : 0;
        const rolloutAt = Date.parse("2026-06-06T00:00:00.000Z");
        const newSinceRollout = Number.isFinite(createdAt) && createdAt >= rolloutAt;
        setOnboardingCompleted(data.onboardingCompleted === true);
        setShowOnboarding(
          data.onboardingCompleted !== true && (pendingSignup || newSinceRollout)
        );
      })
      .catch(() => {
        if (!cancelled) setShowOnboarding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ui-bg">
        <LoadingAnimation />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (showOnboarding) {
    return (
      <OnboardingFlow
        userName={user.name}
        onComplete={(start) => {
          setOnboardingStart(start);
          setOnboardingCompleted(true);
          setShowOnboarding(false);
        }}
      />
    );
  }

  return (
    <RecipeStoreProvider>
      <RecipeWorkspaceContent
        currentView={currentView}
        setCurrentView={setCurrentView}
        isSidebarOpen={isSidebarOpen}
        setSidebarOpen={setSidebarOpen}
        onboardingCompleted={onboardingCompleted}
        onboardingStart={onboardingStart}
        onShowStartOptions={() => {
          // A fresh pick must run again, so clear the previous one.
          setOnboardingStart(null);
          setShowOnboarding(true);
        }}
      />
    </RecipeStoreProvider>
  );
}

function RecipeWorkspaceContent({
  currentView,
  setCurrentView,
  isSidebarOpen,
  setSidebarOpen,
  onboardingCompleted,
  onboardingStart,
  onShowStartOptions
}: {
  currentView: AppView;
  setCurrentView: (view: AppView, opts?: { replace?: boolean }) => void;
  isSidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  onboardingCompleted: boolean;
  onboardingStart: OnboardingStart;
  onShowStartOptions: () => void;
}) {
  const { recipes, selectRecipe, selectedRecipeId } = useRecipeStore();
  const qc = useQueryClient();
  const { addToast } = useToast();
  const { user } = useAuth();

  // Selecting a recipe must always reveal it. The sidebar is available
  // over every view (e.g. the planner), and its onSelect only updates
  // store state — without this, tapping a recipe in the panel while on
  // the Plan view closed the drawer but left the calendar on screen.
  // Only react to the selection *changing* — otherwise navigating to
  // Plan with a recipe already selected would be forced straight back
  // to the recipes view.
  const prevSelectedIdRef = useRef(selectedRecipeId);
  useEffect(() => {
    const previousId = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedRecipeId;
    if (
      selectedRecipeId !== null &&
      selectedRecipeId !== previousId &&
      currentView !== "recipes"
    ) {
      setCurrentView("recipes", { replace: true });
    }
  }, [selectedRecipeId, currentView, setCurrentView]);

  // Once the library has had a moment to render, warm the other tabs:
  // their code chunks (otherwise fetched on first click behind a loading
  // animation) and their data, so switching tabs paints immediately.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const timer = window.setTimeout(() => {
      void MealPlanView.preload();
      void ShoppingListView.preload();
      void FridgeView.preload();
      void ActivityView.preload();
      void HouseholdView?.preload();
      prefetchViewData(qc, userId, HOUSEHOLDS_ENABLED);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [qc, userId]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [shoppingDateRange, setShoppingDateRange] = useState<{ start: string; end: string } | undefined>();
  const [manualScratchpadOpen, setManualScratchpadOpen] = useState(false);
  const [activeCookMeal, setActiveCookMeal] = useState<{
    recipe: RecipeWithRelations;
    mealPlanId?: number;
    // Practice mode when the cook does not own the recipe (household-shared).
    ephemeral?: boolean;
  } | null>(null);
  const [activeCookBatch, setActiveCookBatch] = useState<Array<{
    recipe: RecipeWithRelations;
    mealPlanId?: number;
  }> | null>(null);
  const nextMealShortcutHandledRef = useRef(false);
  const [pilotFeedbackStage, setPilotFeedbackStage] = useState<PilotFeedbackStage | null>(null);

  // ── First Recipe Guided Mission ──────────────────────────
  const [missionOpen, setMissionOpen] = useState(false);
  const [missionPhase, setMissionPhase] = useState<"flow" | "completion">("flow");
  const [missionRecipeId, setMissionRecipeId] = useState<number | null>(null);
  const [missionRecipeTitle, setMissionRecipeTitle] = useState<string | null>(null);
  const [missionDismissed, setMissionDismissed] = useState(false);
  const [hasAttemptedAny, setHasAttemptedAny] = useState<boolean | null>(null);
  // True only between "start cook from the mission" and the completion
  // screen — so a later unrelated cook never re-opens the mission.
  const missionActiveRef = useRef(false);

  const fetchMissionState = useCallback(() => {
    fetch("/api/notifications/rhythm")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.hasAttemptedAny === "boolean") {
          setHasAttemptedAny(data.hasAttemptedAny);
        }
      })
      .catch(() => {
        /* best-effort — the card simply stays hidden if unknown */
      });
  }, []);

  useEffect(() => {
    fetchMissionState();
  }, [fetchMissionState]);

  const promptPilotFeedback = useCallback((stage: PilotFeedbackStage) => {
    if (typeof window === "undefined") return;
    const key = "mychelin_pilot_feedback_prompted_" + stage;
    if (window.localStorage.getItem(key) === "1") return;

    const showPrompt = () => {
      if (window.localStorage.getItem(key) === "1") return;
      window.localStorage.setItem(key, "1");
      afterLeftovers(() => setPilotFeedbackStage(stage));
    };

    if (stage === "first_capture") {
      const pendingKey = key + "_pending";
      if (window.localStorage.getItem(pendingKey) === "1") return;
      window.localStorage.setItem(pendingKey, "1");
      window.setTimeout(() => {
        window.localStorage.removeItem(pendingKey);
        showPrompt();
      }, 10 * 60 * 1000);
      return;
    }

    window.setTimeout(showPrompt, 600);
  }, []);

  const handleNavigateToRecipe = useCallback((recipeId: number) => {
    // Always refresh the list — a navigation often follows a fork/create
    // from elsewhere in the app, and the sidebar list is cached.
    qc.invalidateQueries({ queryKey: ["recipes"] });
    selectRecipe(recipeId);
    setCurrentView("recipes", { replace: true });
  }, [qc, selectRecipe, setCurrentView]);

  const handleViewChange = useCallback((view: AppView) => {
    // When clicking "Recipes" tab, go to card grid (deselect recipe)
    if (view === "recipes") {
      selectRecipe(null);
    }
    setSidebarOpen(false);
    setCurrentView(view);
  }, [selectRecipe, setCurrentView, setSidebarOpen]);

  const openProfile = useCallback(() => handleViewChange("profile"), [handleViewChange]);
  const openHousehold = useCallback(() => handleViewChange("household"), [handleViewChange]);

  const startCookSession = useCallback(
    async (recipeId: number, mealPlanId?: number, keepCurrentView = false) => {
      if (!keepCurrentView) {
        selectRecipe(recipeId);
        setCurrentView("recipes", { replace: true });
      }
      try {
        const response = await fetch(`/api/recipes/${recipeId}`);
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || "Failed to load recipe");
        }
        const recipe = (await response.json()) as RecipeWithRelations;
        setActiveCookMeal({
          recipe,
          mealPlanId,
          // Household-shared recipes the cook doesn't own run as an
          // ephemeral practice cook — nothing is persisted.
          ephemeral: recipe.userId != null && recipe.userId !== user?.id,
        });
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : "Couldn't start cooking session",
          "error"
        );
      }
    },
    [addToast, selectRecipe, setCurrentView, user]
  );

  const handleCookMealPlan = useCallback(
    (recipeId: number, mealPlanId: number) => {
      void startCookSession(recipeId, mealPlanId, true);
    },
    [startCookSession]
  );

  const handleCookMealBatch = useCallback(
    async (meals: Array<{ recipeId: number; mealPlanId: number }>) => {
      if (meals.length === 0) return;
      try {
        const loadedMeals = await Promise.all(
          meals.map(async (meal) => {
            const response = await fetch("/api/recipes/" + meal.recipeId);
            if (!response.ok) {
              const body = await response.json().catch(() => ({}));
              throw new Error(body.error || "Failed to load recipe");
            }
            return {
              recipe: (await response.json()) as RecipeWithRelations,
              mealPlanId: meal.mealPlanId,
            };
          })
        );
        setActiveCookMeal(null);
        setActiveCookBatch(loadedMeals);
        // Keep the planner visible under the batch cooking modal.
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : "Couldn't start batch cooking session",
          "error"
        );
      }
    },
    [addToast]
  );

  useEffect(() => {
    if (nextMealShortcutHandledRef.current) return;
    nextMealShortcutHandledRef.current = true;
    const url = new URL(window.location.href);
    if (url.searchParams.get("start") !== "next-meal") return;

    url.searchParams.delete("start");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    void loadNextMeal().then((meal) => {
      if (meal?.toCook.length) {
        void handleCookMealBatch(meal.toCook);
      } else {
        setCurrentView("plan", { replace: true });
      }
    });
  }, [handleCookMealBatch, setCurrentView]);

  const handleCookRecipe = useCallback(
    (recipeId: number) => {
      void startCookSession(recipeId);
    },
    [startCookSession]
  );

  const handleCookMealComplete = useCallback(async () => {
    if (!activeCookMeal) return;

    qc.invalidateQueries({ queryKey: ["recipe", activeCookMeal.recipe.id] });
    const userId = user?.id;
    if (userId) qc.removeQueries({ queryKey: viewCacheKey(userId, viewUrls.activity) });

    // If this cook came from the First Recipe Guided Mission, reopen it at
    // the completion screen now that the first attempt is recorded.
    if (missionActiveRef.current) {
      missionActiveRef.current = false;
      fetchMissionState();
      setMissionPhase("completion");
      afterLeftovers(() => setMissionOpen(true));
    }

    const ephemeral = Boolean(activeCookMeal.ephemeral);

    if (activeCookMeal.mealPlanId == null) {
      addToast(
        ephemeral
          ? "Practice cook finished — nothing was saved"
          : "Cooking session saved",
        "success"
      );
      if (!ephemeral) promptPilotFeedback("first_cook");
      return;
    }

    const response = await fetch(`/api/meal-plans/${activeCookMeal.mealPlanId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookedAt: new Date().toISOString() }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Cooking session saved, but meal was not marked cooked");
    }

    // The planner cell and the Next meal card read this plan row.
    invalidatePlanCaches(qc, userId);

    addToast(
      ephemeral
        ? "Practice cook finished — meal marked cooked"
        : "Cooking session saved and meal marked cooked",
      "success"
    );
    if (!ephemeral) promptPilotFeedback("first_cook");
  }, [activeCookMeal, addToast, fetchMissionState, promptPilotFeedback, qc, user?.id]);


  const handleCookBatchComplete = useCallback(async (mealPlanIds: number[]) => {
    if (!activeCookBatch) return;

    for (const meal of activeCookBatch) {
      qc.invalidateQueries({ queryKey: ["recipe", meal.recipe.id] });
    }
    const userId = user?.id;
    if (userId) qc.removeQueries({ queryKey: viewCacheKey(userId, viewUrls.activity) });

    try {
      for (const mealPlanId of mealPlanIds) {
        const response = await fetch("/api/meal-plans/" + mealPlanId, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cookedAt: new Date().toISOString() }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || "Attempts saved, but one meal was not marked cooked");
        }
      }
    } finally {
      // Some rows may be marked cooked even if a later PATCH failed.
      invalidatePlanCaches(qc, userId);
    }

    addToast("Batch cooking attempts saved", "success");
    promptPilotFeedback("first_cook");
  }, [activeCookBatch, addToast, promptPilotFeedback, qc, user?.id]);

  // ── FAB speed-dial state ─────────────────────────────────
  const [fabOpen, setFabOpen] = useState(false);
  const [pasteRecipeId, setPasteRecipeId] = useState<number | null>(null);
  const [pasteMode, setPasteMode] = useState<"paste" | "url">("paste");
  const [conversationRecipeId, setConversationRecipeId] = useState<number | null>(null);
  const [aiDraftOpen, setAiDraftOpen] = useState(false);
  const [photoFlow, setPhotoFlow] = useState<{ existing: CollectionDish | null } | null>(null);
  const captureCommittedRef = useRef(false);
  const conversationCommittedRef = useRef(false);
  const fabRef = useRef<HTMLDivElement>(null);

  // Close speed-dial on outside tap
  useEffect(() => {
    if (!fabOpen) return;
    const handler = (e: MouseEvent) => {
      if (fabRef.current && !fabRef.current.contains(e.target as Node)) {
        setFabOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [fabOpen]);

  // Close speed-dial on Escape
  useEffect(() => {
    if (!fabOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFabOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [fabOpen]);

  const handleFromScratch = useCallback(() => {
    setFabOpen(false);
    setSidebarOpen(false);
    setCurrentView("recipes", { replace: true });
    setManualScratchpadOpen(true);
  }, [setCurrentView, setSidebarOpen]);

  // ── First Recipe Guided Mission ──────────────────────────
  // Handlers live after their dependencies (startCookSession,
  // handleFromScratch, handleNavigateToRecipe) to avoid TDZ on the
  // useCallback dep arrays. fetchMissionState itself sits at the top.
  const openMission = useCallback(() => {
    setMissionPhase("flow");
    setMissionOpen(true);
  }, []);

  const closeMission = useCallback(() => {
    setMissionOpen(false);
    if (missionPhase === "completion") {
      // Mission finished — drop the completion context so a future cook
      // does not re-open it. hasAttemptedAny is true by now, so the card
      // stays hidden on its own.
      missionActiveRef.current = false;
      setMissionRecipeId(null);
      setMissionRecipeTitle(null);
      setMissionPhase("flow");
    }
  }, [missionPhase]);

  const startMissionCook = useCallback(
    (recipeId: number, recipeTitle: string, mealPlanId?: number) => {
      missionActiveRef.current = true;
      setMissionRecipeId(recipeId);
      setMissionRecipeTitle(recipeTitle);
      setMissionOpen(false);
      void (async () => {
        // The wizard's saved plan may have been deleted in the planner since;
        // a stale id would make the attempt save point at a missing meal.
        let planId = mealPlanId;
        if (planId != null) {
          try {
            const response = await fetch(`/api/meal-plans/${planId}`);
            if (!response.ok) planId = undefined;
          } catch {
            planId = undefined;
          }
        }
        await startCookSession(recipeId, planId);
      })();
    },
    [startCookSession]
  );

  const missionHandoff = useCallback(
    (view: AppView) => {
      setMissionOpen(false);
      setSidebarOpen(false);
      setCurrentView(view);
    },
    [setCurrentView, setSidebarOpen]
  );

  const openMissionCreate = useCallback(() => {
    setMissionOpen(false);
    handleFromScratch();
  }, [handleFromScratch]);

  const openMissionRecipe = useCallback(
    (recipeId: number) => {
      setMissionOpen(false);
      handleNavigateToRecipe(recipeId);
    },
    [handleNavigateToRecipe]
  );

  const createDraftForCapture = useCallback(async (mode: "paste" | "url") => {
    setFabOpen(false);
    try {
      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled recipe", status: "draft" }),
      });
      if (!res.ok) throw new Error("Failed to create recipe");
      const recipe = await res.json();
      qc.invalidateQueries({ queryKey: ["recipes"] });
      selectRecipe(recipe.id);
      captureCommittedRef.current = false;
      setPasteMode(mode);
      setPasteRecipeId(recipe.id);
    } catch (err) {
      console.error("Recipe capture failed:", err);
    }
  }, [qc, selectRecipe]);


  // ── Photo-first dish ─────────────────────────────────────
  const openPhotoDish = useCallback(() => {
    setFabOpen(false);
    setSidebarOpen(false);
    setCurrentView("recipes", { replace: true });
    setPhotoFlow({ existing: null });
  }, [setCurrentView, setSidebarOpen]);

  const openPlateEditor = useCallback((dish: CollectionDish) => setPhotoFlow({ existing: dish }), []);

  const handlePhotoDishSaved = useCallback((recipeId: number) => {
    qc.invalidateQueries({ queryKey: ["recipes"] });
    qc.invalidateQueries({ queryKey: ["recipe", recipeId] });
  }, [qc]);

  const handlePhotoDishRecipe = useCallback((recipeId: number, route: RecipeRoute) => {
    setPhotoFlow(null);
    selectRecipe(recipeId);
    if (route === "voice") {
      conversationCommittedRef.current = false;
      setConversationRecipeId(recipeId);
      return;
    }
    captureCommittedRef.current = false;
    setPasteMode(route === "url" ? "url" : "paste");
    setPasteRecipeId(recipeId);
  }, [selectRecipe]);

  const handleImportUrl = useCallback(() => {
    createDraftForCapture("url");
  }, [createDraftForCapture]);

  const createDraftForConversation = useCallback(async () => {
    setFabOpen(false);
    try {
      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled recipe", status: "draft" }),
      });
      if (!res.ok) throw new Error("Failed to create recipe");
      const recipe = await res.json();
      qc.invalidateQueries({ queryKey: ["recipes"] });
      selectRecipe(recipe.id);
      setCurrentView("recipes", { replace: true });
      setSidebarOpen(false);
      conversationCommittedRef.current = false;
      setConversationRecipeId(recipe.id);
    } catch (err) {
      console.error("Conversation capture failed:", err);
      addToast("Could not start conversation capture", "error");
    }
  }, [addToast, qc, selectRecipe, setCurrentView, setSidebarOpen]);

  const handleConversationClose = useCallback(async () => {
    const abandonedRecipeId = conversationRecipeId;
    setConversationRecipeId(null);

    if (!abandonedRecipeId || conversationCommittedRef.current) return;

    // Keep the empty recipe as a draft (F1 draft model): it stays in the
    // sidebar so the user can come back to it.
    selectRecipe(abandonedRecipeId);
    qc.invalidateQueries({ queryKey: ["recipes"] });
    addToast("Saved as a draft", "info");
  }, [addToast, conversationRecipeId, qc, selectRecipe]);

  const handleConversationDone = useCallback(() => {
    conversationCommittedRef.current = true;
    qc.invalidateQueries({ queryKey: ["recipes"] });
    if (conversationRecipeId) {
      qc.invalidateQueries({ queryKey: ["recipe", conversationRecipeId] });
    }
    setConversationRecipeId(null);
    addToast("Recipe captured from conversation", "success");
    promptPilotFeedback("first_capture");
  }, [addToast, conversationRecipeId, promptPilotFeedback, qc]);

  const handleCreateManualRecipe = useCallback(async (draft: {
    title: string;
    ingredients: Array<{
      name: string;
      quantity?: number | null;
      unit?: string | null;
      approximate?: boolean;
      quantityText?: string | null;
      notes?: string;
    }>;
    instructions: Array<{ content: string; tip?: string }>;
  }) => {
    const response = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, status: "active" }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Failed to create recipe");
    }
    const recipe = await response.json();
    qc.invalidateQueries({ queryKey: ["recipes"] });
    qc.invalidateQueries({ queryKey: ["recipe", recipe.id] });
    selectRecipe(recipe.id);
    setCurrentView("recipes", { replace: true });
    setSidebarOpen(false);
    setManualScratchpadOpen(false);
    addToast("Recipe created", "success");
    promptPilotFeedback("first_capture");
  }, [addToast, promptPilotFeedback, qc, selectRecipe, setCurrentView, setSidebarOpen]);

  const handleCreateAiDraft = useCallback(async (draft: {
    title: string;
    description?: string;
    cuisine?: string;
    yield?: string;
    prepTime?: number | null;
    cookTime?: number | null;
    story?: string;
    ingredients: Array<{
      name: string;
      quantity?: number | null;
      unit?: string | null;
      approximate?: boolean;
      quantityText?: string | null;
      notes?: string;
    }>;
    instructions: Array<{ content: string; tip?: string }>;
  }) => {
    const response = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, status: "draft" }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || "Failed to save draft recipe");
    }
    const recipe = await response.json();
    qc.invalidateQueries({ queryKey: ["recipes"] });
    selectRecipe(recipe.id);
    setCurrentView("recipes", { replace: true });
    setSidebarOpen(false);
    setFabOpen(false);
    addToast("Draft recipe created", "success");
    promptPilotFeedback("first_capture");
  }, [addToast, promptPilotFeedback, qc, selectRecipe, setCurrentView, setSidebarOpen]);

  const handlePasteModalClose = useCallback(async () => {
    const abandonedRecipeId = pasteRecipeId;
    setPasteRecipeId(null);

    if (!abandonedRecipeId || captureCommittedRef.current) return;

    // Keep the empty recipe as a draft (F1 draft model).
    selectRecipe(abandonedRecipeId);
    qc.invalidateQueries({ queryKey: ["recipes"] });
    addToast("Saved as a draft", "info");
  }, [addToast, pasteRecipeId, qc, selectRecipe]);

  const handlePasteModalDone = useCallback(() => {
    captureCommittedRef.current = true;
    qc.invalidateQueries({ queryKey: ["recipes"] });
    if (pasteRecipeId) {
      qc.invalidateQueries({ queryKey: ["recipe", pasteRecipeId] });
    }
    setPasteRecipeId(null);
    promptPilotFeedback("first_capture");
  }, [pasteRecipeId, promptPilotFeedback, qc]);

  // Take the user straight to what they chose in onboarding. Runs once:
  // the choice only exists for the session that just finished onboarding.
  const onboardingStartHandledRef = useRef(false);
  useEffect(() => {
    if (!onboardingStart) {
      // Cleared when the welcome choices are re-opened: allow the next pick.
      onboardingStartHandledRef.current = false;
      return;
    }
    if (onboardingStartHandledRef.current) return;
    onboardingStartHandledRef.current = true;
    // The starter dish was saved before this workspace existed.
    qc.invalidateQueries({ queryKey: ["recipes"] });
    if (onboardingStart === "photo") openPhotoDish();
    else if (onboardingStart === "voice") void createDraftForConversation();
    else if (onboardingStart === "url") void createDraftForCapture("url");
    else if (onboardingStart === "paste") void createDraftForCapture("paste");
    else openMission();
    if (onboardingStart !== "starter") {
      void fetch("/api/usage-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventName: "onboarding_tool_opened", properties: { option: onboardingStart } }),
      }).catch(() => {
        /* analytics are best-effort */
      });
    }
  }, [createDraftForCapture, createDraftForConversation, onboardingStart, openMission, openPhotoDish, qc]);

  // "Add recipe" is on every tab (B, 2027-01-02); the add flows switch to the
  // library themselves. RecipeView only uses this for its bottom padding.
  const showFab = !isSidebarOpen;
  const [addButtonStyle] = useAddButtonStyle();

  // First Recipe Guided Mission card: post-onboarding, before the first
  // attempt, and not dismissed this session.
  const showMissionCard =
    FIRST_COOK_MISSION_ENABLED &&
    onboardingCompleted &&
    hasAttemptedAny === false &&
    !missionDismissed &&
    // An empty library has its own "add your first recipe" prompt.
    recipes.length > 0;

  return (
    <div className="mychelin-app-shell min-h-[100dvh]">
      {/* Next-visit review of meals whose serving time has passed. */}
      <MealReviewController enabled={Boolean(user)} />
      {/* After a cook is saved: offer to keep leftovers as Ready meals. */}
      <LeftoversPrompt />
      <Header
        onMenuClick={() => setSidebarOpen(true)}
        onProfileClick={() => handleViewChange("profile")}
        onLogoClick={() => handleViewChange("recipes")}
        onSearchClick={() => setSearchOpen(true)}
        profileActive={
          currentView === "profile" || currentView === "household" || currentView === "activity"
        }
      >
        <DesktopNav current={currentView} onChange={handleViewChange} />
      </Header>

      {searchOpen && (
        <RecipeSearchModal
          onClose={() => setSearchOpen(false)}
          onPickRecipe={(recipeId) => handleNavigateToRecipe(recipeId)}
        />
      )}

      <div className="flex h-[calc(100dvh-68px)] min-w-0 w-full bg-transparent text-ui-text">
        {currentView !== "recipes" && isSidebarOpen && (
          <RecipeSidebar
            mobileOnly
            isOpen={isSidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onWriteOrPaste={handleFromScratch}
            onImportUrl={handleImportUrl}
            onCookRecipe={handleCookRecipe}
            onCaptureConversation={createDraftForConversation}
            onAiDraft={() => setAiDraftOpen(true)}
            onPhotoDish={openPhotoDish}
            onManualRecipe={handleFromScratch}
          />
        )}
        {currentView === "recipes" && (
          <>
            <RecipeSidebar
              isOpen={isSidebarOpen}
              onClose={() => setSidebarOpen(false)}
              onWriteOrPaste={handleFromScratch}
              onImportUrl={handleImportUrl}
              onCookRecipe={handleCookRecipe}
              onCaptureConversation={createDraftForConversation}
              onAiDraft={() => setAiDraftOpen(true)}
            onPhotoDish={openPhotoDish}
              onManualRecipe={handleFromScratch}
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <NextMealCard onStartPrep={(dishes) => void handleCookMealBatch(dishes)} />
              {showMissionCard && (
                <FirstCookMissionCard
                  hasRecipe={recipes.some((recipe) => recipe.status === "active")}
                  onStart={openMission}
                  onDismiss={() => setMissionDismissed(true)}
                />
              )}
              <RecipeView
                showFab={showFab}
                onCookRecipe={handleCookRecipe}
                onShowStartOptions={onShowStartOptions}
                onAddDish={openPhotoDish}
                onEditPlate={openPlateEditor}
              />
            </div>
          </>
        )}
        {currentView === "activity" && (
          <ProfileSubpage onBack={openProfile}>
            <ActivityView onNavigateToRecipe={handleNavigateToRecipe} />
          </ProfileSubpage>
        )}
        {currentView === "fridge" && <FridgeView onOpenHousehold={openHousehold} />}
        {currentView === "shopping" && (
          <ShoppingListView initialDateRange={shoppingDateRange} onOpenHousehold={openHousehold} />
        )}
        {currentView === "plan" && (
          <div className="flex min-w-0 flex-1 flex-col">
            <NextMealCard onStartPrep={(dishes) => void handleCookMealBatch(dishes)} />
            <MealPlanView
              renderHeader={({ reloadPlans }) => <PlanBabyMealIdeas onPlanned={reloadPlans} />}
              onCookMeal={handleCookMealPlan}
              onCookMeals={handleCookMealBatch}
              onOpenShoppingList={(range) => {
                setShoppingDateRange(range);
                setCurrentView("shopping");
              }}
              onOpenHousehold={openHousehold}
            />
          </div>
        )}
        {currentView === "discover" && <DiscoverView onNavigateToRecipe={handleNavigateToRecipe} />}
        {currentView === "household" && HouseholdView && (
          <ProfileSubpage onBack={openProfile}>
            <HouseholdView onOpenLibrary={() => handleViewChange("recipes")} />
          </ProfileSubpage>
        )}
        {currentView === "profile" && (
          <ProfileView
            onOpenHousehold={HOUSEHOLDS_ENABLED ? openHousehold : undefined}
            onOpenActivity={() => handleViewChange("activity")}
          />
        )}
      </div>

      {/* ── Mobile FAB speed-dial ─────────────────────────────
          Entry routes: import from link, write or paste, conversation, or Ask Mychelin.
          On every tab and screen size, hidden when
          the sidebar drawer is open. */}
      {showFab && (
        <>
          {/* Scrim behind speed-dial when open */}
          {fabOpen && (
            <button
              type="button"
              aria-label="Close create recipe menu"
              className="fixed inset-0 z-40 bg-ui-scrim"
              onClick={() => setFabOpen(false)}
            />
          )}

          <div
            ref={fabRef}
            // In line with the floating nav on phones (same height and bottom
            // edge). Below dialogs and Cook with me (z-50) unless its menu is open.
            className={`fixed right-4 flex flex-col items-end gap-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] md:right-8 md:bottom-8 ${fabOpen ? "z-50" : "z-30"}`}
          >
            {/* Speed-dial options */}
            {fabOpen && (
              <div id="create-recipe-menu" className="mb-1 flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={openPhotoDish}
                  className="flex w-52 items-center gap-2.5 rounded-full bg-ui-surface-raised py-2 pl-4 pr-3 shadow-ui-raised ring-1 ring-ui-border transition-[transform,box-shadow] duration-150 hover:shadow-ui-overlay active:scale-[0.98]"
                >
                  <span className="flex-1 text-sm font-medium text-ui-text">
                    Photo of a dish
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
                    <Camera className="h-[18px] w-[18px]" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleImportUrl}
                  className="flex w-52 items-center gap-2.5 rounded-full bg-ui-surface-raised py-2 pl-4 pr-3 shadow-ui-raised ring-1 ring-ui-border transition-[transform,box-shadow] duration-150 hover:shadow-ui-overlay active:scale-[0.98]"
                >
                  <span className="flex-1 text-sm font-medium text-ui-text">
                    Import from link
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
                    <Link className="h-[18px] w-[18px]" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleFromScratch}
                  className="flex w-52 items-center gap-2.5 rounded-full bg-ui-surface-raised py-2 pl-4 pr-3 shadow-ui-raised ring-1 ring-ui-border transition-[transform,box-shadow] duration-150 hover:shadow-ui-overlay active:scale-[0.98]"
                >
                  <span className="flex-1 text-sm font-medium text-ui-text">
                    Write or paste recipe
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
                    <PencilLine className="h-[18px] w-[18px]" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={createDraftForConversation}
                  className="flex w-52 items-center gap-2.5 rounded-full bg-ui-surface-raised py-2 pl-4 pr-3 shadow-ui-raised ring-1 ring-ui-border transition-[transform,box-shadow] duration-150 hover:shadow-ui-overlay active:scale-[0.98]"
                >
                  <span className="flex-1 text-sm font-medium text-ui-text">
                    Live conversation
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
                    <Mic2 className="h-[18px] w-[18px]" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    setAiDraftOpen(true);
                  }}
                  className="flex w-52 items-center gap-2.5 rounded-full bg-ui-surface-raised py-2 pl-4 pr-3 shadow-ui-raised ring-1 ring-ui-border transition-[transform,box-shadow] duration-150 hover:shadow-ui-overlay active:scale-[0.98]"
                >
                  <span className="flex-1 text-sm font-medium text-ui-text">
                    Ask Mychelin
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent-muted text-ui-accent">
                    <Sparkles className="h-[18px] w-[18px]" />
                  </span>
                </button>
              </div>
            )}

            {/* Main FAB button */}
            <button
              type="button"
              onClick={() => setFabOpen((v) => !v)}
              aria-label={fabOpen ? "Close menu" : "Add recipe"}
              aria-expanded={fabOpen}
              className="relative h-16 w-16 rounded-full shadow-[0_8px_20px_-8px_rgb(40_20_20/0.55)] transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-2 active:scale-95"
            >
              {/* The tableware disc turns a quarter so its + reads as an x when the menu is open. */}
              <img
                src={addButtonImage(addButtonStyle)}
                alt=""
                aria-hidden="true"
                draggable={false}
                className={`h-full w-full select-none rounded-full object-contain transition-transform duration-200 ${fabOpen ? "rotate-45" : ""}`}
              />
            </button>
          </div>
        </>
      )}

      {conversationRecipeId != null && (
        <ConversationCapture
          recipeId={conversationRecipeId}
          onClose={handleConversationClose}
          onRecipeUpdated={handleConversationDone}
        />
      )}

      {photoFlow && (
        <PhotoDishFlow
          dishes={recipes.filter((recipe) => recipe.userId === user?.id)}
          existing={photoFlow.existing}
          onClose={() => setPhotoFlow(null)}
          onSaved={handlePhotoDishSaved}
          onAddRecipe={handlePhotoDishRecipe}
        />
      )}

      {manualScratchpadOpen && (
        <ManualRecipeScratchpadModal
          onClose={() => setManualScratchpadOpen(false)}
          onCreateRecipe={handleCreateManualRecipe}
        />
      )}

      {aiDraftOpen && (
        <AiDraftRecipeModal
          onClose={() => setAiDraftOpen(false)}
          onCreateDraft={handleCreateAiDraft}
        />
      )}

      {pilotFeedbackStage && (
        <PilotFeedbackPrompt
          stage={pilotFeedbackStage}
          source="milestone_prompt"
          onClose={() => setPilotFeedbackStage(null)}
        />
      )}

      {activeCookMeal && (
        <CookWithMeSession
          recipe={activeCookMeal.recipe}
          mealPlanId={activeCookMeal.mealPlanId}
          ephemeral={activeCookMeal.ephemeral}
          onClose={() => setActiveCookMeal(null)}
          onComplete={handleCookMealComplete}
        />
      )}

      {activeCookBatch && (
        <MultiCookWithMeSession
          meals={activeCookBatch}
          onClose={() => setActiveCookBatch(null)}
          onComplete={handleCookBatchComplete}
        />
      )}

      {/* Link/text import modal for the Import from link route. */}
      {pasteRecipeId != null && (
        <PasteRecipeModal
          recipeId={pasteRecipeId}
          onClose={handlePasteModalClose}
          onRecipeUpdated={handlePasteModalDone}
          initialMode={pasteMode}
          keepTitle={!isPlaceholderTitle(recipes.find((recipe) => recipe.id === pasteRecipeId)?.title)}
        />
      )}

      {missionOpen && (
        <FirstCookMissionFlow
          phase={missionPhase}
          recipeTitle={missionRecipeTitle}
          recipeId={missionRecipeId}
          onClose={closeMission}
          onStartCook={startMissionCook}
          onOpenPlanner={() => missionHandoff("plan")}
          onOpenShopping={() => missionHandoff("shopping")}
          onOpenCreate={openMissionCreate}
          onOpenRecipe={openMissionRecipe}
          onDone={closeMission}
        />
      )}

      <BottomNav current={currentView} onChange={handleViewChange} />
    </div>
  );
}
