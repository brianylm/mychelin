"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChefHat,
  ShoppingBasket,
  ChevronLeft,
  ChevronRight,
  Dices,
  Ban,
  Plus,
  Undo2,
  UtensilsCrossed,
  X,
  Sunrise,
  Sun,
  Moon,
  Cookie,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { currentWeekRange, onPlansChangedElsewhere, readViewCache, useViewCacheMirror, viewUrls, writeViewCache } from "@/lib/view-cache";
import { useToast } from "@/context/ToastContext";
import { CalendarExport } from "@/components/CalendarExport";
import { SharedHouseholdChip } from "@/components/household/SharedHouseholdChip";
import {
  Button,
  EmptyState,
  FilterBar,
  IconButton,
  RecipeResultRow,
  type FilterOption,
} from "@/components/ui";
import { getMealDateTime, getDefaultMealEndTime, CalendarEvent } from "@/lib/calendar";
import { recipeFlagShortLabel, type RecipeFlag } from "@/lib/recipe-flags";
import {
  mergeLoggedAttempts,
  type LoggedAttempt,
} from "@/lib/planner-logged-meals";
import {
  pickRecipesForSlots,
  findFillableSlots,
  type SlotRef,
} from "@/lib/planner-randomize";
import {
  blockCoversSlot,
  blockedMembersForSlot,
  expandBlocksToSlots,
  type HouseholdBlockScope,
  type HouseholdMemberBlockView,
} from "@/lib/household-blocking";
import {
  formatServingLabel,
  parseYieldServings,
  scaleServingsForEaters,
} from "@/lib/household-portions";
import { mondayOfWeek } from "@/lib/household-blocking";
import { RandomizeReviewDialog } from "./RandomizeReviewDialog";
import { MealComposerDialog, type MealComposerRecipe } from "./MealComposerDialog";
import { MealGroupCard } from "./MealGroupCard";
import { useMealPilotPlanner } from "./useMealPilotPlanner";
import type { MealGroupView, MealType } from "@/lib/meal-pilot/types";
import type { DishType } from "@/lib/dish-type";
import { DishTypeBadges } from "@/components/recipes/DishTypeBadges";

interface MealPlan {
  id: number;
  date: string;
  mealType: string;
  recipeId: number;
  servings: number;
  notes: string | null;
  cookedAt: string | null;
  // Set when this dish belongs to a multi-dish meal; the meal card renders
  // it, so the slot's loose list skips it.
  mealGroupId?: number | null;
  recipe?: { id: number; title: string; yield: string | null };
  // Household ghost copies (Slice 2): display snapshot captured when the
  // recipe's owner left the household — the slot keeps rendering even if
  // the recipe later becomes inaccessible.
  ghostTitle?: string | null;
  ghostYield?: string | null;
  ghostedAt?: string | null;
  // Household shared plan: who added this slot (null for solo plans).
  addedByName?: string | null;
  // True when this entry comes from a logged cook attempt rather than a
  // planned meal. Logged entries are read-only in the calendar.
  loggedAttempt?: boolean;
}

// Slot display title: the live recipe wins; the ghost snapshot is the
// fallback for departed members' recipes.
function planTitle(plan: MealPlan): string {
  return plan.recipe?.title || plan.ghostTitle || "Unknown recipe";
}

// Household summary returned by GET /api/meal-plans when the user is in
// a household — the plan is then shared across all members.
interface PlanHousehold {
  id: number;
  name: string;
  memberCount: number;
}

// A blocked meal slot ("eating out / something else"), as returned by
// GET /api/meal-plans.
interface MealPlanBlock {
  id: number;
  date: string;
  mealType: string;
  note: string | null;
}

interface Recipe {
  id: number;
  title: string;
  description?: string | null;
  cuisine?: string | null;
  ingredients?: string[];
  lastCookedAt?: string | null;
  recipeFlags?: RecipeFlag[];
  yield?: string | null;
  prepTime?: number | null;
  cookTime?: number | null;
  dishTypes?: DishType[];
}

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

const MEAL_ICONS = {
  breakfast: Sunrise,
  lunch: Sun,
  dinner: Moon,
  snack: Cookie,
} as const;

function MealLabel({ mealType }: { mealType: string }) {
  const Icon = MEAL_ICONS[mealType as keyof typeof MEAL_ICONS];
  return (
    <span className="inline-flex items-center gap-1 text-ui-muted">
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {MEAL_LABELS[mealType] ?? mealType}
    </span>
  );
}

// One marker colour: the meal label carries the meaning, not the colour.
const MEAL_COLORS: Record<string, string> = {
  breakfast: "bg-ui-accent",
  lunch: "bg-ui-accent",
  dinner: "bg-ui-accent",
  snack: "bg-ui-accent",
};

type ViewType = "week" | "month";

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function getLocalTodayKey(): string {
  return toDateKey(new Date());
}

function dateFromKey(dateKey: string): Date {
  return new Date(dateKey + "T00:00:00");
}

function getWeekDates(offset: number, anchorDateKey = getLocalTodayKey()): string[] {
  // Sunday belongs to the week that started the Monday before, not the next one.
  const monday = dateFromKey(mondayOfWeek(anchorDateKey));
  monday.setDate(monday.getDate() + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toDateKey(d);
  });
}

function getMonthDates(offset: number, anchorDateKey = getLocalTodayKey()): string[][] {
  const now = dateFromKey(anchorDateKey);
  const targetMonth = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const firstDay = new Date(targetMonth);

  // Start from the Monday of the week containing the first day
  const startDate = dateFromKey(mondayOfWeek(toDateKey(firstDay)));

  const weeks: string[][] = [];
  const currentDate = new Date(startDate);

  while (weeks.length < 6) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(toDateKey(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    weeks.push(week);

    // Stop if we've covered the entire month and the first day of next week is in next month
    if (currentDate.getMonth() !== targetMonth.getMonth() && week.some(date => {
      const d = new Date(date + "T00:00:00");
      return d.getMonth() === targetMonth.getMonth();
    })) {
      break;
    }
  }

  return weeks;
}

function formatDate(dateStr: string, todayKey = getLocalTodayKey()) {
  const d = new Date(dateStr + "T00:00:00");
  return {
    day: d.toLocaleDateString("en-SG", { weekday: "short" }),
    date: d.getDate(),
    full: d.toLocaleDateString("en-SG", { day: "numeric", month: "short" }),
    isToday: dateStr === todayKey,
    month: d.getMonth(),
    year: d.getFullYear(),
  };
}

function getLastCookedLabel(lastCookedAt?: string | null): string {
  if (!lastCookedAt) return "Never cooked";

  const then = new Date(lastCookedAt).getTime();
  if (Number.isNaN(then)) return "Last cooked unknown";

  const days = Math.max(0, Math.floor((Date.now() - then) / (24 * 60 * 60 * 1000)));
  if (days === 0) return "Cooked today";
  if (days === 1) return "Cooked yesterday";
  if (days < 14) return `Cooked ${days} days ago`;

  return `Last cooked ${new Date(lastCookedAt).toLocaleDateString("en-SG", {
    day: "numeric",
    month: "short",
  })}`;
}

function getRecipeFlagPriority(recipe: Recipe): number {
  const flags = recipe.recipeFlags ?? [];
  if (flags.includes("newly_added")) return 1;
  return 0;
}

function getRecipeFlagBadges(recipe: Recipe): string[] {
  return (recipe.recipeFlags ?? []).map(recipeFlagShortLabel);
}

function getLastCookedSortValue(recipe: Recipe): number {
  if (!recipe.lastCookedAt) return 0;
  const timestamp = new Date(recipe.lastCookedAt).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getRecipeMatchEvidence(recipe: Recipe, query: string): string | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  const ingredientMatch = (recipe.ingredients ?? []).find((ingredient) =>
    ingredient.toLowerCase().includes(normalized)
  );
  if (ingredientMatch) return "Matched ingredient: " + ingredientMatch;

  if (recipe.cuisine?.toLowerCase().includes(normalized)) {
    return "Matched cuisine: " + recipe.cuisine;
  }

  if (recipe.title.toLowerCase().includes(normalized)) return "Matched title";
  if (recipe.description?.toLowerCase().includes(normalized)) return "Matched notes";

  return null;
}

interface PlanData {
  plans: MealPlan[];
  attempts: LoggedAttempt[];
  blocks: MealPlanBlock[];
  household: PlanHousehold | null;
  memberBlocks: HouseholdMemberBlockView[];
}

// GET /api/meal-plans body (or a cached copy of it) as view state.
// Tolerates the legacy bare-array response shape.
function parsePlanData(data: unknown): PlanData {
  if (Array.isArray(data)) {
    return { plans: data, attempts: [], blocks: [], household: null, memberBlocks: [] };
  }
  const body = (data ?? {}) as Partial<Record<keyof PlanData, unknown>>;
  return {
    plans: Array.isArray(body.plans) ? body.plans : [],
    attempts: Array.isArray(body.attempts) ? body.attempts : [],
    blocks: Array.isArray(body.blocks) ? body.blocks : [],
    household: (body.household as PlanHousehold | null | undefined) ?? null,
    memberBlocks: Array.isArray(body.memberBlocks) ? body.memberBlocks : [],
  };
}

interface MealPlanViewProps {
  renderHeader?: (helpers: { reloadPlans: () => void }) => React.ReactNode;
  onCookMeal?: (recipeId: number, mealPlanId: number) => void;
  onCookMeals?: (meals: Array<{ recipeId: number; mealPlanId: number }>) => void;
  onOpenShoppingList?: (range: { start: string; end: string }) => void;
  onOpenHousehold?: () => void;
}

export function MealPlanView({ renderHeader, onCookMeal, onCookMeals, onOpenShoppingList, onOpenHousehold }: MealPlanViewProps) {
  const { addToast } = useToast();
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id;
  const [viewType, setViewType] = useState<ViewType>("week");
  const [offset, setOffset] = useState(0);
  // Seed from the tab cache (this week, the default view) so a return
  // visit paints at once; the load effect below still refreshes.
  const [initialPlanUrl] = useState(() => {
    const week = currentWeekRange();
    return viewUrls.mealPlans(week.start, week.end);
  });
  const [initialPlan] = useState(() => {
    const cached = readViewCache<unknown>(qc, userId, initialPlanUrl);
    return cached === undefined ? null : parsePlanData(cached);
  });
  const [planDataUrl, setPlanDataUrl] = useState<string | null>(initialPlan ? initialPlanUrl : null);
  const [plans, setPlans] = useState<MealPlan[]>(initialPlan?.plans ?? []);
  const [attempts, setAttempts] = useState<LoggedAttempt[]>(initialPlan?.attempts ?? []);
  const [blocks, setBlocks] = useState<MealPlanBlock[]>(initialPlan?.blocks ?? []);
  // Household shared-plan state: present only when the user is in a
  // household. memberBlocks are per-member "I'm out" blocks visible to
  // everyone with attribution.
  const [household, setHousehold] = useState<PlanHousehold | null>(initialPlan?.household ?? null);
  const [memberBlocks, setMemberBlocks] = useState<HouseholdMemberBlockView[]>(
    initialPlan?.memberBlocks ?? []
  );
  const [blockMenuSlot, setBlockMenuSlot] = useState<{ date: string; mealType: string } | null>(null);
  const [randomizing, setRandomizing] = useState(false);
  const [review, setReview] = useState<{ slots: SlotRef[]; label: string } | null>(null);
  const [lastRandomized, setLastRandomized] = useState<{ planIds: number[]; label: string } | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>(
    () => readViewCache<Recipe[]>(qc, userId, viewUrls.plannerRecipes) ?? []
  );
  const [recipesLoaded, setRecipesLoaded] = useState(
    () => readViewCache(qc, userId, viewUrls.plannerRecipes) !== undefined
  );
  const recipesById = useMemo(
    () => new Map(recipes.map((recipe) => [recipe.id, recipe])),
    [recipes],
  );
  const [loading, setLoading] = useState(!initialPlan);
  // Bumped when a meal-group change alters the plan rows (fresh dishes are
  // meal_plans rows), so the plan list reloads.
  const [planReload, setPlanReload] = useState(0);
  const [addingSlot, setAddingSlot] = useState<{
    date: string;
    mealType: string;
  } | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<number | null>(null);
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [recipeQuery, setRecipeQuery] = useState("");
  const [cuisineFilter, setCuisineFilter] = useState("all");
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportEvents, setExportEvents] = useState<CalendarEvent[]>([]);
  const [exportTitle, setExportTitle] = useState("");
  const [todayKey, setTodayKey] = useState(getLocalTodayKey);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTodayKey((current) => {
        const next = getLocalTodayKey();
        return next === current ? current : next;
      });
    }, 60_000);

    return () => window.clearInterval(interval);
  }, []);

  // Get current date range based on view type
  const getCurrentDates = useCallback(() => {
    if (viewType === "week") {
      const weekDates = getWeekDates(offset, todayKey);
      return {
        dates: weekDates,
        startDate: weekDates[0],
        endDate: weekDates[6],
        title: `${new Date(weekDates[0] + "T00:00:00").toLocaleDateString("en-SG", {
          day: "numeric",
          month: "short",
        })} – ${new Date(weekDates[6] + "T00:00:00").toLocaleDateString("en-SG", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`,
      };
    } else {
      const monthWeeks = getMonthDates(offset, todayKey);
      const allDates = monthWeeks.flat();
      const startDate = allDates[0];
      const endDate = allDates[allDates.length - 1];
      const baseDate = dateFromKey(todayKey);
      const monthDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
      return {
        dates: allDates,
        weeks: monthWeeks,
        startDate,
        endDate,
        title: monthDate.toLocaleDateString("en-SG", { month: "long", year: "numeric" }),
      };
    }
  }, [viewType, offset, todayKey]);

  const currentDateRange = getCurrentDates();

  const planUrl = viewUrls.mealPlans(currentDateRange.startDate, currentDateRange.endDate);

  const reloadPlans = useCallback(() => setPlanReload((n) => n + 1), []);
  // The Next meal card reads the same plan rows; refresh it after any
  // plan change made here.
  const refreshNextMeal = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["meal-pilot", "next-meal"] });
  }, [qc]);

  // Changes made outside the planner (e.g. a cook marking meals cooked)
  // drop the cached plan ranges; reload the rows this view holds.
  useEffect(() => onPlansChangedElsewhere(reloadPlans), [reloadPlans]);
  const pilot = useMealPilotPlanner({
    startDate: currentDateRange.startDate,
    endDate: currentDateRange.endDate,
    enabled: Boolean(userId),
    onPlansChanged: reloadPlans,
  });

  const applyPlanData = useCallback((url: string, data: PlanData) => {
    setPlans(data.plans);
    setAttempts(data.attempts);
    setBlocks(data.blocks);
    setHousehold(data.household);
    setMemberBlocks(data.memberBlocks);
    setPlanDataUrl(url);
  }, []);

  // Fetch meal plans and logged cook attempts. A cached copy of the range
  // paints at once and the refresh stays silent; only an uncached range
  // shows the spinner.
  useEffect(() => {
    let cancelled = false;

    async function loadMealPlans() {
      const cached = readViewCache<unknown>(qc, userId, planUrl);
      if (cached !== undefined) applyPlanData(planUrl, parsePlanData(cached));
      else setLoading(true);
      try {
        const response = await fetch(planUrl);
        const data = await response.json();
        if (!cancelled) {
          if (response.ok) writeViewCache(qc, userId, planUrl, data);
          applyPlanData(planUrl, parsePlanData(data));
        }
      } catch {
        if (!cancelled && cached === undefined) {
          setPlans([]);
          setAttempts([]);
          setBlocks([]);
          setHousehold(null);
          setMemberBlocks([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadMealPlans();

    return () => {
      cancelled = true;
    };
  }, [qc, userId, planUrl, applyPlanData, planReload]);

  // Keep the cache in step with local edits (add/remove/block) so a
  // return visit does not flash pre-edit state.
  const cachedPlanData = useMemo<PlanData>(
    () => ({ plans, attempts, blocks, household, memberBlocks }),
    [plans, attempts, blocks, household, memberBlocks]
  );
  useViewCacheMirror(userId, planUrl, cachedPlanData, planDataUrl === planUrl && !loading);

  // Fetch recipes for the add dialog
  useEffect(() => {
    fetch(viewUrls.plannerRecipes)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        writeViewCache(qc, userId, viewUrls.plannerRecipes, list);
        setRecipes(list);
      })
      .catch(() => setRecipes([]))
      .finally(() => setRecipesLoaded(true));
  }, [qc, userId]);

  const cuisineOptions = useMemo(() => {
    return Array.from(
      new Set(
        recipes
          .map((recipe) => recipe.cuisine?.trim())
          .filter((cuisine): cuisine is string => Boolean(cuisine))
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [recipes]);

  const cuisineFilterOptions = useMemo<FilterOption[]>(() => {
    return [
      { label: "All", value: "all", count: recipes.length },
      ...cuisineOptions.map((cuisine) => ({
        label: cuisine,
        value: cuisine,
        count: recipes.filter((recipe) => recipe.cuisine === cuisine).length,
      })),
    ];
  }, [cuisineOptions, recipes]);

  const filteredRecipes = useMemo(() => {
    const query = recipeQuery.trim().toLowerCase();
    return recipes
      .filter((recipe) => {
        if (cuisineFilter !== "all" && recipe.cuisine !== cuisineFilter) return false;
        if (!query) return true;

        const searchable = [
          recipe.title,
          recipe.description ?? "",
          recipe.cuisine ?? "",
          ...(recipe.ingredients ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return searchable.includes(query);
      })
      .sort((a, b) =>
        getRecipeFlagPriority(b) - getRecipeFlagPriority(a) ||
        getLastCookedSortValue(a) - getLastCookedSortValue(b)
      );
  }, [cuisineFilter, recipeQuery, recipes]);

  const selectedRecipe = selectedRecipeId
    ? recipes.find((recipe) => recipe.id === selectedRecipeId) ?? null
    : null;

  const openAddDialog = useCallback((date: string, mealType: string) => {
    setAddingSlot({ date, mealType });
    setSelectedRecipeId(null);
    setRecipeQuery("");
    setCuisineFilter("all");
  }, []);

  const closeAddDialog = useCallback(() => {
    setAddingSlot(null);
    setSelectedRecipeId(null);
    setRecipeQuery("");
    setCuisineFilter("all");
  }, []);

  const addPlan = useCallback(async () => {
    if (!addingSlot || !selectedRecipeId) return;
    try {
      const res = await fetch("/api/meal-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: addingSlot.date,
          mealType: addingSlot.mealType,
          recipeId: selectedRecipeId,
          servings: 1,
        }),
      });
      const newPlan = await res.json();
      if (res.ok) {
        setPlans((prev) => [...prev, newPlan]);
        // Planning a meal lifts any block on the slot (server-side too).
        setBlocks((prev) =>
          prev.filter((b) => !(b.date === addingSlot.date && b.mealType === addingSlot.mealType))
        );
        setMemberBlocks((prev) =>
          prev.filter(
            (b) =>
              !(
                b.userId === user?.id &&
                b.scope === "slot" &&
                b.date === addingSlot.date &&
                b.mealType === addingSlot.mealType
              )
          )
        );
        closeAddDialog();
        refreshNextMeal();
        addToast("Meal added", "success");
      }
    } catch {
      addToast("Failed to add meal", "error");
    }
  }, [addingSlot, selectedRecipeId, closeAddDialog, addToast, user, refreshNextMeal]);

  const removePlan = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/meal-plans/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to remove meal");
        setPlans((prev) => prev.filter((p) => p.id !== id));
        refreshNextMeal();
        addToast("Meal removed", "success");
      } catch {
        addToast("Failed to remove meal", "error");
      }
    },
    [addToast, refreshNextMeal]
  );

  const getBlockForSlot = useCallback(
    (date: string, mealType: string) =>
      blocks.find((b) => b.date === date && b.mealType === mealType) ?? null,
    [blocks]
  );

  // ── Household shared plan ────────────────────────────────
  const getOutMembersForSlot = useCallback(
    (date: string, mealType: string) =>
      blockedMembersForSlot(memberBlocks, date, mealType),
    [memberBlocks]
  );

  // Slots the current member blocked stay out of time-frame randomize.
  const fillableBlocks = useMemo(() => {
    if (!household || !user) return blocks;
    return expandBlocksToSlots(memberBlocks, user.id, currentDateRange.dates, MEAL_TYPES);
  }, [household, user, blocks, memberBlocks, currentDateRange.dates]);

  // Per-member "I'm not eating" block at slot/day/week/month scope.
  const blockForMe = useCallback(
    async (date: string, mealType: string, scope: HouseholdBlockScope) => {
      try {
        const res = await fetch("/api/meal-plans/blocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, mealType, scope }),
        });
        const block = await res.json();
        if (!res.ok) throw new Error(block?.error || "Failed to block");
        setMemberBlocks((prev) => [
          ...prev.filter(
            (b) =>
              !(
                b.userId === block.userId &&
                b.scope === block.scope &&
                b.date === block.date &&
                b.mealType === block.mealType
              )
          ),
          block,
        ]);
        addToast("Marked you as out", "success");
      } catch {
        addToast("Failed to mark you as out", "error");
      }
    },
    [addToast]
  );

  const unblockForMe = useCallback(
    async (block: HouseholdMemberBlockView) => {
      try {
        await fetch("/api/meal-plans/blocks", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: block.date,
            mealType: block.mealType || undefined,
            scope: block.scope,
          }),
        });
        setMemberBlocks((prev) => prev.filter((b) => b.id !== block.id));
      } catch {
        addToast("Failed to unblock", "error");
      }
    },
    [addToast]
  );

  // Lifts every block of mine covering this slot (any scope).
  const unblockSlotForMe = useCallback(
    async (date: string, mealType: string) => {
      const mine = memberBlocks.filter(
        (b) => b.userId === user?.id && blockCoversSlot(b, date, mealType)
      );
      for (const block of mine) {
        await unblockForMe(block);
      }
    },
    [memberBlocks, user, unblockForMe]
  );

  // Display-side serving scale: recipe yield is the base for the full
  // household; it shrinks by the share of members still eating. Stored
  // quantities are never rewritten.
  const getServingLabel = useCallback(
    (plan: MealPlan, date: string, mealType: string): string | null => {
      if (!household) return null;
      const base = parseYieldServings(plan.recipe?.yield ?? plan.ghostYield);
      if (!base) return null;
      const blockedCount = getOutMembersForSlot(date, mealType).length;
      if (blockedCount === 0) return null;
      return formatServingLabel(
        scaleServingsForEaters({
          baseServings: base * (plan.servings || 1),
          memberCount: household.memberCount,
          blockedCount,
        })
      );
    },
    [household, getOutMembersForSlot]
  );

  // 🎲 Per-slot randomize: re-rolls that one slot with a weighted pick.
  const randomizeSlot = useCallback(
    async (date: string, mealType: string) => {
      const [pick] = pickRecipesForSlots({ recipes, count: 1 });
      if (!pick) {
        addToast("No recipes to pick from", "error");
        return;
      }
      try {
        const slotPlans = plans.filter(
          (p) => p.date === date && p.mealType === mealType
        );
        await Promise.all(
          slotPlans.map((p) => fetch(`/api/meal-plans/${p.id}`, { method: "DELETE" }))
        );
        const res = await fetch("/api/meal-plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, mealType, recipeId: pick.id, servings: 1 }),
        });
        const newPlan = await res.json();
        if (!res.ok) throw new Error(newPlan?.error || "Failed to plan meal");
        setPlans((prev) => [
          ...prev.filter((p) => !(p.date === date && p.mealType === mealType)),
          newPlan,
        ]);
        addToast(`${MEAL_LABELS[mealType]}: ${pick.title}`, "success");
      } catch {
        addToast("Failed to randomize meal", "error");
      } finally {
        refreshNextMeal();
      }
    },
    [recipes, plans, addToast, refreshNextMeal]
  );

  const blockSlot = useCallback(
    async (date: string, mealType: string) => {
      try {
        const res = await fetch("/api/meal-plans/blocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, mealType }),
        });
        const block = await res.json();
        if (!res.ok) throw new Error(block?.error || "Failed to block meal");
        setBlocks((prev) => [
          ...prev.filter((b) => !(b.date === date && b.mealType === mealType)),
          block,
        ]);
        // Blocking clears the slot's plans server-side too.
        setPlans((prev) => prev.filter((p) => !(p.date === date && p.mealType === mealType)));
        refreshNextMeal();
        addToast("Meal blocked — eating something else", "success");
      } catch {
        addToast("Failed to block meal", "error");
      }
    },
    [addToast, refreshNextMeal]
  );

  const unblockSlot = useCallback(
    async (date: string, mealType: string) => {
      try {
        await fetch("/api/meal-plans/blocks", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, mealType }),
        });
        setBlocks((prev) => prev.filter((b) => !(b.date === date && b.mealType === mealType)));
      } catch {
        addToast("Failed to unblock meal", "error");
      }
    },
    [addToast]
  );

  // Time-frame randomize goes through a review dialog first — the user
  // marks slots Fill vs Eating out before the roll.
  const openRandomizeReview = useCallback(
    (dates: string[], label: string) => {
      const slots = findFillableSlots({ dates, plans, blocks: fillableBlocks });
      if (slots.length === 0) {
        addToast("No empty slots to fill", "error");
        return;
      }
      setReview({ slots, label });
    },
    [plans, fillableBlocks, addToast]
  );

  const confirmRandomize = useCallback(
    async (fillSlots: SlotRef[], eatingOutSlots: SlotRef[]) => {
      const label = review?.label ?? "range";
      const picks = pickRecipesForSlots({ recipes, count: fillSlots.length });
      if (fillSlots.length > 0 && picks.length === 0) {
        addToast("No recipes to pick from", "error");
        return;
      }
      setRandomizing(true);
      try {
        // Mark eating-out slots as blocked. In a household this is a
        // per-member "I'm out" block (the shared slot's plans stay).
        for (const slot of eatingOutSlots) {
          const res = await fetch("/api/meal-plans/blocks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: slot.date, mealType: slot.mealType }),
          });
          const block = await res.json();
          if (res.ok) {
            if (household) {
              setMemberBlocks((prev) => [
                ...prev.filter(
                  (b) =>
                    !(
                      b.userId === block.userId &&
                      b.scope === block.scope &&
                      b.date === block.date &&
                      b.mealType === block.mealType
                    )
                ),
                block,
              ]);
            } else {
              setBlocks((prev) => [
                ...prev.filter((b) => !(b.date === slot.date && b.mealType === slot.mealType)),
                block,
              ]);
            }
          }
        }

        // One batch request: the server applies the same per-slot rules as
        // a manual add and logs a single "randomized" entry to the
        // household feed instead of one per meal.
        let newPlans: MealPlan[] = [];
        if (fillSlots.length > 0) {
          const res = await fetch("/api/meal-plans/randomise", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slots: fillSlots.map((slot, i) => ({
                date: slot.date,
                mealType: slot.mealType,
                recipeId: picks[i].id,
                servings: 1,
              })),
            }),
          });
          const data = await res.json().catch(() => null);
          newPlans = Array.isArray(data?.plans) ? data.plans : [];
          if (!res.ok && newPlans.length === 0) {
            throw new Error(data?.error || "Randomize failed");
          }
        }
        setPlans((prev) => [...prev, ...newPlans]);
        refreshNextMeal();
        setReview(null);
        if (newPlans.length > 0) {
          setLastRandomized({ planIds: newPlans.map((p) => p.id), label });
        }
        const parts = [`Planned ${newPlans.length} meal${newPlans.length === 1 ? "" : "s"}`];
        if (eatingOutSlots.length > 0) parts.push(`${eatingOutSlots.length} marked eating out`);
        addToast(parts.join(" · "), "success");
      } catch {
        addToast("Randomize failed partway — some slots may be filled", "error");
      } finally {
        setRandomizing(false);
      }
    },
    [review, recipes, addToast, household, refreshNextMeal]
  );

  // One-step undo for the last randomize roll. Optimistic: the rolled
  // meals leave the calendar at once; rows the server could not delete
  // come back.
  const undoRandomize = useCallback(async () => {
    if (!lastRandomized || undoing) return;
    const { planIds } = lastRandomized;
    const removedIds = new Set(planIds);
    const snapshot = plans.filter((p) => removedIds.has(p.id));
    setUndoing(true);
    setPlans((prev) => prev.filter((p) => !removedIds.has(p.id)));

    const restore = (ids: Set<number>) => {
      const back = snapshot.filter((p) => ids.has(p.id));
      if (back.length === 0) return;
      setPlans((prev) => {
        const present = new Set(prev.map((p) => p.id));
        return [...prev, ...back.filter((p) => !present.has(p.id))];
      });
    };

    try {
      const res = await fetch("/api/meal-plans/randomise/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: planIds }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data?.deleted)) throw new Error(data?.error || "Undo failed");
      const deleted = new Set<number>(data.deleted);
      const failed = new Set(planIds.filter((id) => !deleted.has(id)));
      restore(failed);
      if (failed.size === 0) {
        setLastRandomized(null);
        addToast("Randomize undone", "success");
      } else {
        // Keep the banner for whatever is left so Undo can be retried.
        setLastRandomized({ ...lastRandomized, planIds: [...failed] });
        addToast(`Undid ${deleted.size} of ${planIds.length}`, "error");
      }
    } catch {
      restore(removedIds);
      addToast("Undo failed — your meals are still planned", "error");
    } finally {
      setUndoing(false);
      refreshNextMeal();
    }
  }, [lastRandomized, undoing, plans, addToast, refreshNextMeal]);

  // The undo banner is only meaningful for the scope it was created in.
  useEffect(() => {
    setLastRandomized(null);
  }, [offset, viewType]);

  // Logged cook attempts become read-only calendar entries so the plan
  // shows what was actually cooked, not just what was planned. Merge
  // rules live in @/lib/planner-logged-meals (unit-tested there).
  const loggedEntries = useMemo<MealPlan[]>(
    () =>
      mergeLoggedAttempts({
        plans,
        attempts,
        visibleDates: currentDateRange.dates,
      }),
    [attempts, plans, currentDateRange.dates]
  );

  const allEntries = useMemo(
    () => [...plans, ...loggedEntries],
    [plans, loggedEntries]
  );

  const getPlansForSlot = (date: string, mealType: string) =>
    allEntries.filter((p) => p.date === date && p.mealType === mealType);

  const getPlansForDate = (date: string) =>
    allEntries.filter((p) => p.date === date);

  // Dishes that belong to a multi-dish meal are shown by its meal card.
  const getLoosePlansForSlot = (date: string, mealType: string) =>
    getPlansForSlot(date, mealType).filter((p) => p.mealGroupId == null);

  const composerRecipes = useMemo<MealComposerRecipe[]>(
    () =>
      recipes.map((r) => ({
        id: r.id,
        title: r.title,
        yield: r.yield ?? null,
        prepTime: r.prepTime ?? null,
        cookTime: r.cookTime ?? null,
      })),
    [recipes]
  );

  const confirmDeleteMeal = useCallback(
    async (meal: MealGroupView) => {
      const dishCount = meal.dishes.length;
      const ok = window.confirm(
        dishCount > 0
          ? `Delete this meal? Its ${dishCount === 1 ? "dish comes" : `${dishCount} dishes come`} off the plan, and any ready food goes back to your stock.`
          : "Delete this meal?"
      );
      if (!ok) return;
      const error = await pilot.deleteMeal(meal);
      addToast(error ?? "Meal deleted", error ? "error" : "success");
    },
    [pilot, addToast]
  );

  const cookFreshDishes = onCookMeals
    ? (dishes: { recipeId: number; mealPlanId: number }[]) =>
        onCookMeals(dishes.map((d) => ({ recipeId: d.recipeId, mealPlanId: d.mealPlanId })))
    : undefined;

  const renderMealGroups = (date: string, mealType: (typeof MEAL_TYPES)[number], compact: boolean) => {
    const groups = pilot.groupsForSlot(date, mealType);
    if (groups.length === 0) return null;
    return (
      <div className="mb-1.5 space-y-1.5">
        {groups.map((meal) => (
          <MealGroupCard
            key={meal.id}
            meal={meal}
            compact={compact}
            busy={pilot.composerBusy}
            onAddDish={(m) => pilot.openComposer({ purpose: "add-dish", date, mealType: mealType as MealType, meal: m })}
            onEdit={(m) => pilot.openComposer({ purpose: "edit", date, mealType: mealType as MealType, meal: m })}
            onDelete={(m) => void confirmDeleteMeal(m)}
            onCookFresh={cookFreshDishes}
          />
        ))}
      </div>
    );
  };

  const buildCalendarEvents = (mealPlans: MealPlan[]): CalendarEvent[] => {
    return mealPlans
      .filter((plan) => !plan.loggedAttempt)
      .map((plan) => {
        const start = getMealDateTime(plan.date, plan.mealType);
        const end = getDefaultMealEndTime(start);
        return {
          id: String(plan.id),
          title: `${plan.recipe?.title || "Meal"} (${plan.mealType})`,
          startDate: start,
          endDate: end,
          description: `Planned meal: ${plan.recipe?.title || "Meal"}`,
          recipeId: plan.recipeId,
        };
      });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-ui-bg pb-28 md:pb-6">
      <div className="mx-auto max-w-5xl px-4 py-6">
        {renderHeader?.({ reloadPlans })}
        {/* Header with view toggle and navigation */}
        <div className="mb-6">
          {/* View toggle */}
          <div className="mb-4 flex justify-center">
            <div className="inline-flex rounded-lg bg-ui-surface-subtle p-1">
              <button
                onClick={() => {
                  setViewType("week");
                  setOffset(0);
                }}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  viewType === "week"
                    ? "bg-ui-action text-ui-action-text shadow-sm"
                    : "text-ui-muted hover:text-ui-text"
                }`}
              >
                Week
              </button>
              <button
                onClick={() => {
                  setViewType("month");
                  setOffset(0);
                }}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  viewType === "month"
                    ? "bg-ui-action text-ui-action-text shadow-sm"
                    : "text-ui-muted hover:text-ui-text"
                }`}
              >
                Month
              </button>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-center gap-4">
            <IconButton
              variant="quiet"
              aria-label="Previous period"
              onClick={() => setOffset((o) => o - 1)}
            >
              <ChevronLeft className="h-[15px] w-[15px]" />
            </IconButton>

            <div className="min-w-[200px] text-center">
              <h2 className="text-base font-semibold">
                {currentDateRange.title}
              </h2>
              {household && (
                <SharedHouseholdChip name={household.name} onOpen={onOpenHousehold} />
              )}
              {offset !== 0 && (
                <button
                  onClick={() => setOffset(0)}
                  className="mt-1 text-xs text-ui-accent hover:underline"
                >
                  Back to {viewType === "week" ? "this week" : "this month"}
                </button>
              )}
            </div>

            <IconButton
              variant="quiet"
              aria-label="Next period"
              onClick={() => setOffset((o) => o + 1)}
            >
              <ChevronRight className="h-[15px] w-[15px]" />
            </IconButton>
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              variant="primary"
              data-comfort-hide
              disabled={randomizing || recipes.length === 0}
              onClick={() => openRandomizeReview(currentDateRange.dates, `this ${viewType}`)}
            >
              <Dices className="mr-1 h-4 w-4" />
              {randomizing ? "Randomizing…" : `Randomize ${viewType}`}
            </Button>
            {plans.length > 0 && onOpenShoppingList && (
              <Button
                variant="primary"
                onClick={() =>
                  onOpenShoppingList({
                    start: currentDateRange.startDate,
                    end: currentDateRange.endDate,
                  })
                }
              >
                <ShoppingBasket className="mr-1 h-4 w-4" />
                Generate shopping list
              </Button>
            )}
            {plans.length > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  setExportEvents(buildCalendarEvents(plans));
                  setExportTitle(currentDateRange.title);
                  setShowExportModal(true);
                }}
              >
                <span className="mr-1">📤</span>
                Send to Calendar
              </Button>
            )}
          </div>

          {lastRandomized && (
            <div data-comfort-hide className="mt-3 flex items-center justify-center gap-3 rounded-xl border border-ui-border bg-ui-accent-muted px-3 py-2 text-xs text-ui-text">
              <span role="status">
                {undoing
                  ? "Undoing…"
                  : `Planned ${lastRandomized.planIds.length} meal${lastRandomized.planIds.length === 1 ? "" : "s"} for ${lastRandomized.label}`}
              </span>
              <button
                type="button"
                onClick={undoRandomize}
                disabled={undoing}
                className="inline-flex items-center gap-1 font-semibold text-ui-accent hover:underline disabled:opacity-50"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setLastRandomized(null)}
                disabled={undoing}
                className="text-ui-muted hover:text-ui-muted"
                aria-label="Dismiss undo banner"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-ui-muted">
            Loading meal plans...
          </p>
        ) : viewType === "week" ? (
          /* Week View */
          <div className="space-y-3">
            {(currentDateRange.dates as string[]).map((date) => {
              const { day, date: num, isToday } = formatDate(date, todayKey);
              return (
                <div
                  key={date}
                  className={`rounded-2xl border bg-ui-surface-raised p-4 ${
                    isToday
                      ? "border-ui-accent ring-1 ring-ui-border"
                      : "border-ui-border"
                  }`}
                >
                  {/* Day header */}
                  <div className="mb-3 flex items-center gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${
                        isToday
                          ? "bg-ui-action text-ui-action-text"
                          : "bg-ui-surface-subtle text-ui-text"
                      }`}
                    >
                      {num}
                    </div>
                    <span className="text-sm font-medium text-ui-text">
                      {day}
                    </span>
                    {isToday && (
                      <span className="rounded-full bg-ui-accent-muted px-2 py-0.5 text-[10px] font-medium text-ui-accent">
                        Today
                      </span>
                    )}
                  </div>

                  {/* Meal slots */}
                  <div className="grid gap-2 sm:grid-cols-4">
                    {MEAL_TYPES.map((mealType) => {
                      const slotPlans = getLoosePlansForSlot(date, mealType);
                      const slotBlock = getBlockForSlot(date, mealType);
                      const outMembers = household ? getOutMembersForSlot(date, mealType) : [];
                      return (
                        <div
                          key={mealType}
                          className="space-y-2 py-2"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-ui-muted">
                              <MealLabel mealType={mealType} />
                            </p>
                            <span className="flex items-center gap-1">
                              {onCookMeals && slotPlans.filter((plan) => !plan.cookedAt).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onCookMeals(
                                      slotPlans
                                        .filter((plan) => !plan.cookedAt)
                                        .map((plan) => ({ recipeId: plan.recipeId, mealPlanId: plan.id }))
                                    )
                                  }
                                  className="inline-flex min-h-11 items-center gap-1 rounded-full bg-ui-action px-2.5 text-[10px] font-semibold text-ui-action-text transition hover:bg-ui-accent"
                                >
                                  <ChefHat className="h-3 w-3" />
                                  Cook together
                                </button>
                              )}
                              {!slotBlock && (
                                <>
                                  <button
                                    type="button"
                                    data-comfort-hide
                                    onClick={() => randomizeSlot(date, mealType)}
                                    disabled={recipes.length === 0}
                                    className="flex h-6 w-6 items-center justify-center rounded-md text-ui-muted transition-colors hover:bg-ui-surface-raised hover:text-ui-accent disabled:opacity-30"
                                    aria-label={`Randomize ${mealType}`}
                                    title={`Randomize ${mealType}`}
                                  >
                                    <Dices className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => household ? setBlockMenuSlot({ date, mealType }) : blockSlot(date, mealType)}
                                    className="flex h-6 w-6 items-center justify-center rounded-md text-ui-muted transition-colors hover:bg-ui-surface-raised hover:text-ui-text"
                                    aria-label={household ? `Mark me as not eating ${mealType}` : `Block ${mealType} — eating something else`}
                                    title={household ? "I'm not eating" : "Block — eating something else"}
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </span>
                          </div>
                          {slotBlock ? (
                            <div className="flex items-center justify-between gap-2 rounded-md border border-dashed border-ui-border-strong bg-ui-surface-raised px-2.5 py-2">
                              <span className="text-[11px] text-ui-muted">
                                {slotBlock.note || "Eating something else"}
                              </span>
                              <button
                                type="button"
                                onClick={() => unblockSlot(date, mealType)}
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ui-muted transition-colors hover:bg-ui-surface-raised hover:text-ui-text"
                                aria-label={`Unblock ${mealType}`}
                                title="Unblock"
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              {outMembers.length > 0 && (
                                <div className="mb-1.5 flex flex-wrap gap-1">
                                  {outMembers.map((m) => (
                                    <button
                                      key={m.userId}
                                      type="button"
                                      disabled={m.userId !== user?.id}
                                      onClick={() => unblockSlotForMe(date, mealType)}
                                      title={m.userId === user?.id ? "Tap to mark yourself back in" : undefined}
                                      className={`rounded-full bg-ui-border px-2 py-0.5 text-[10px] font-medium text-ui-muted ${
                                        m.userId === user?.id ? "transition hover:bg-ui-border-strong" : "cursor-default"
                                      }`}
                                    >
                                      Out: {m.userName ?? "member"}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {renderMealGroups(date, mealType, true)}
                              <div className="space-y-1.5">
                              {slotPlans.map((plan) => (
                                <div
                                  key={plan.id}
                                  className="group flex items-center gap-2 py-1 text-xs"
                                >
                                  <div className="min-w-0 flex-1">
                                    <span className={`block truncate text-ui-text ${plan.cookedAt ? "line-through decoration-ui-muted" : ""}`}>
                                      {planTitle(plan)}
                                    </span>
                                    {recipesById.get(plan.recipeId)?.dishTypes?.length ? (
                                      <DishTypeBadges types={recipesById.get(plan.recipeId)!.dishTypes!} />
                                    ) : null}
                                    {plan.cookedAt && (
                                      <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-ui-success">
                                        <CheckCircle2 className="h-3 w-3" />
                                        {plan.loggedAttempt ? "Logged" : "Cooked"}
                                      </span>
                                    )}
                                    {household && !plan.loggedAttempt && (() => {
                                      const servingLabel = getServingLabel(plan, date, mealType);
                                      if (!plan.addedByName && !servingLabel) return null;
                                      return (
                                        <span className="mt-0.5 block text-[10px] text-ui-muted">
                                          {[
                                            plan.addedByName ? `added by ${plan.addedByName}` : null,
                                            servingLabel,
                                          ].filter(Boolean).join(" · ")}
                                        </span>
                                      );
                                    })()}
                                  </div>
                                  {onCookMeal && !plan.cookedAt && (
                                    <button
                                      type="button"
                                      onClick={() => onCookMeal(plan.recipeId, plan.id)}
                                      className="flex min-h-11 items-center gap-1 rounded-full bg-ui-action px-2.5 text-[10px] font-semibold text-ui-action-text opacity-100 transition hover:bg-ui-accent sm:opacity-0 sm:group-hover:opacity-100"
                                      aria-label={`Cook ${plan.recipe?.title || "planned meal"}`}
                                    >
                                      <ChefHat className="h-3 w-3" />
                                      Cook
                                    </button>
                                  )}
                                  {!plan.loggedAttempt && (
                                    <IconButton
                                      variant="quiet"
                                      aria-label={`Remove ${plan.recipe?.title || "planned meal"}`}
                                      className="!h-4 !w-4 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                      onClick={() => removePlan(plan.id)}
                                    >
                                      <X className="h-3 w-3" />
                                    </IconButton>
                                  )}
                                </div>
                              ))}
                              </div>
                              <div className="mt-1 flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => openAddDialog(date, mealType)}
                                  aria-label={`Add a recipe to ${mealType}`}
                                  title="Add a recipe"
                                  className="flex min-h-8 flex-1 items-center justify-center gap-1 rounded-full border border-dashed border-ui-border text-[10px] text-ui-muted transition-colors hover:border-ui-border-strong hover:text-ui-accent"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => pilot.openComposer({ purpose: "create", date, mealType, meal: null })}
                                  aria-label={`Plan ${mealType} with several dishes or ready food`}
                                  title="Plan a meal: several dishes, ready food, diners and serving time"
                                  className="flex min-h-8 flex-1 items-center justify-center gap-1 rounded-full border border-dashed border-ui-border text-[10px] font-medium text-ui-muted transition-colors hover:border-ui-border-strong hover:text-ui-accent"
                                >
                                  <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
                                  Meal
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Month View */
          <div className="rounded-2xl border border-ui-border bg-ui-surface-raised">
            {/* Calendar header */}
            <div className="grid grid-cols-7 border-b border-ui-border bg-ui-surface-subtle">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div key={day} className="p-2 text-center">
                  <span className="text-xs font-medium text-ui-muted">
                    {day}
                  </span>
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            {currentDateRange.weeks?.map((week, weekIndex) => (
              <div key={weekIndex} className="grid grid-cols-7 border-b border-ui-border last:border-b-0">
                {week.map((date) => {
                  const { date: num, isToday, month } = formatDate(date, todayKey);
                  const dayPlans = getPlansForDate(date);
                  const dayBlocks = blocks.filter((b) => b.date === date);
                  const baseDate = dateFromKey(todayKey);
                  const currentMonth = new Date(
                    baseDate.getFullYear(),
                    baseDate.getMonth() + offset,
                    1
                  ).getMonth();
                  const isCurrentMonth = month === currentMonth;
                  const dotCount = dayPlans.length + dayBlocks.length;

                  return (
                    <button
                      key={date}
                      onClick={() => setSelectedDayDate(date)}
                      className={`min-h-[80px] p-2 text-left transition-colors hover:bg-ui-surface-subtle ${
                        isToday
                          ? "bg-ui-accent-muted"
                          : !isCurrentMonth
                            ? "bg-ui-surface-raised text-ui-muted"
                            : ""
                      } ${isToday ? "ring-1 ring-ui-border" : ""} border-r border-ui-border last:border-r-0`}
                    >
                      <div className="flex flex-col h-full">
                        <span
                          className={`mb-1 text-sm font-medium ${
                            isToday
                              ? "flex h-6 w-6 items-center justify-center rounded-full bg-ui-action text-ui-action-text"
                              : isCurrentMonth
                                ? "text-ui-text"
                                : "text-ui-muted"
                          }`}
                        >
                          {num}
                        </span>
                        <div className="flex-1 space-y-0.5">
                          {dayPlans.slice(0, 3).map((plan) => (
                            <div
                              key={plan.id}
                              className={`h-1.5 rounded-full ${MEAL_COLORS[plan.mealType]} opacity-80`}
                              title={`${MEAL_LABELS[plan.mealType]}: ${plan.recipe?.title}`}
                            />
                          ))}
                          {dayBlocks.slice(0, Math.max(0, 3 - dayPlans.length)).map((block) => (
                            <div
                              key={block.id}
                              className="h-1.5 rounded-full bg-ui-border-strong opacity-80"
                              title={`${MEAL_LABELS[block.mealType]}: blocked — eating something else`}
                            />
                          ))}
                          {dotCount > 3 && (
                            <div className="text-[9px] text-ui-muted">
                              +{dotCount - 3} more
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* Month day planner */}
        {selectedDayDate && !addingSlot && (
          <>
            <div
              className="fixed inset-0 z-30 bg-ui-scrim"
              onClick={() => setSelectedDayDate(null)}
            />
            <div className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-lg rounded-xl bg-ui-surface-raised p-5 shadow-xl md:bottom-auto md:top-1/2 md:-translate-y-1/2">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-ui-text">
                    Plan {formatDate(selectedDayDate, todayKey).full}
                  </h3>
                  <p className="mt-1 text-xs text-ui-muted">
                    Add meals without leaving month view.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      openRandomizeReview(
                        [selectedDayDate],
                        formatDate(selectedDayDate, todayKey).full
                      )
                    }
                    disabled={recipes.length === 0}
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-ui-border px-2 text-[11px] font-medium text-ui-muted transition hover:border-ui-border-strong hover:text-ui-accent disabled:opacity-40"
                  >
                    <Dices className="h-3 w-3" />
                    Randomize day
                  </button>
                  <IconButton
                    variant="quiet"
                    onClick={() => setSelectedDayDate(null)}
                    aria-label="Close day planner"
                  >
                    <X className="h-[15px] w-[15px]" />
                  </IconButton>
                </div>
              </div>
              <div className="space-y-2">
                {MEAL_TYPES.map((mealType) => {
                  const slotPlans = getLoosePlansForSlot(selectedDayDate, mealType);
                  const slotBlock = getBlockForSlot(selectedDayDate, mealType);
                  const outMembers = household ? getOutMembersForSlot(selectedDayDate, mealType) : [];

                  return (
                    <div
                      key={mealType}
                      className="rounded-lg border border-ui-border bg-ui-surface-raised p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ui-muted">
                          <MealLabel mealType={mealType} />
                        </p>
                        <div className="flex items-center gap-2">
                          {onCookMeals && slotPlans.filter((plan) => !plan.cookedAt).length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onCookMeals(
                                  slotPlans
                                    .filter((plan) => !plan.cookedAt)
                                    .map((plan) => ({ recipeId: plan.recipeId, mealPlanId: plan.id }))
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-full bg-ui-action px-2.5 text-[11px] font-semibold text-ui-action-text transition hover:bg-ui-accent"
                            >
                              <ChefHat className="h-3 w-3" />
                              Cook together
                            </button>
                          )}
                          {!slotBlock && (
                            <>
                              <button
                                type="button"
                                data-comfort-hide
                                onClick={() => randomizeSlot(selectedDayDate, mealType)}
                                disabled={recipes.length === 0}
                                className="inline-flex h-7 items-center gap-1 rounded-full border border-ui-border px-2 text-[11px] font-medium text-ui-muted transition hover:border-ui-border-strong hover:text-ui-accent disabled:opacity-40"
                              >
                                <Dices className="h-3 w-3" />
                                Random
                              </button>
                              <button
                                type="button"
                                onClick={() => openAddDialog(selectedDayDate, mealType)}
                                className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-ui-border-strong px-2.5 text-[11px] font-medium text-ui-muted transition hover:border-ui-border-strong hover:text-ui-accent"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                Add recipe
                              </button>
                              <button
                                type="button"
                                onClick={() => pilot.openComposer({ purpose: "create", date: selectedDayDate, mealType, meal: null })}
                                aria-label={`Plan ${mealType} with several dishes or ready food`}
                                className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-ui-border-strong px-2.5 text-[11px] font-medium text-ui-muted transition hover:border-ui-border-strong hover:text-ui-accent"
                              >
                                <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
                                Plan a meal
                              </button>
                              <button
                                type="button"
                                onClick={() => household ? setBlockMenuSlot({ date: selectedDayDate, mealType }) : blockSlot(selectedDayDate, mealType)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ui-muted transition hover:bg-ui-surface-subtle hover:text-ui-text"
                                aria-label={household ? `Mark me as not eating ${mealType}` : `Block ${mealType} — eating something else`}
                                title={household ? "I'm not eating" : "Block — eating something else"}
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {slotBlock ? (
                        <div className="flex items-center justify-between gap-2 rounded-md border border-dashed border-ui-border-strong bg-ui-surface-raised px-3 py-2">
                          <span className="text-xs text-ui-muted">
                            {slotBlock.note || "Eating something else"}
                          </span>
                          <button
                            type="button"
                            onClick={() => unblockSlot(selectedDayDate, mealType)}
                            className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-ui-muted transition hover:bg-ui-surface-raised hover:text-ui-text"
                          >
                            <Undo2 className="h-3 w-3" />
                            Unblock
                          </button>
                        </div>
                      ) : slotPlans.length === 0 && pilot.groupsForSlot(selectedDayDate, mealType).length === 0 ? (
                        <>
                          {outMembers.length > 0 && (
                            <div className="mb-1.5 flex flex-wrap gap-1">
                              {outMembers.map((m) => (
                                <button
                                  key={m.userId}
                                  type="button"
                                  disabled={m.userId !== user?.id}
                                  onClick={() => unblockSlotForMe(selectedDayDate, mealType)}
                                  title={m.userId === user?.id ? "Tap to mark yourself back in" : undefined}
                                  className={`rounded-full bg-ui-border px-2 py-0.5 text-[10px] font-medium text-ui-muted ${
                                    m.userId === user?.id ? "transition hover:bg-ui-border-strong" : "cursor-default"
                                  }`}
                                >
                                  Out: {m.userName ?? "member"}
                                </button>
                              ))}
                            </div>
                          )}
                          <p className="rounded-md bg-ui-surface-raised px-3 py-2 text-xs text-ui-muted">
                            No meal planned.
                          </p>
                        </>
                      ) : (
                        <div className="space-y-1.5">
                          {outMembers.length > 0 && (
                            <div className="mb-1.5 flex flex-wrap gap-1">
                              {outMembers.map((m) => (
                                <button
                                  key={m.userId}
                                  type="button"
                                  disabled={m.userId !== user?.id}
                                  onClick={() => unblockSlotForMe(selectedDayDate, mealType)}
                                  title={m.userId === user?.id ? "Tap to mark yourself back in" : undefined}
                                  className={`rounded-full bg-ui-border px-2 py-0.5 text-[10px] font-medium text-ui-muted ${
                                    m.userId === user?.id ? "transition hover:bg-ui-border-strong" : "cursor-default"
                                  }`}
                                >
                                  Out: {m.userName ?? "member"}
                                </button>
                              ))}
                            </div>
                          )}
                          {renderMealGroups(selectedDayDate, mealType, false)}
                          {slotPlans.map((plan) => (
                            <div
                              key={plan.id}
                              className="group flex items-center gap-2 rounded-md bg-ui-surface-raised px-3 py-2 text-xs shadow-sm"
                            >
                              <div className="min-w-0 flex-1">
                                <span
                                  className={
                                    "block truncate text-ui-text " +
                                    (plan.cookedAt
                                      ? "line-through decoration-ui-muted"
                                      : "")
                                  }
                                >
                                  {planTitle(plan)}
                                </span>
                                {recipesById.get(plan.recipeId)?.dishTypes?.length ? (
                                  <DishTypeBadges variant="icon" types={recipesById.get(plan.recipeId)!.dishTypes!} />
                                ) : null}
                                {plan.cookedAt && (
                                  <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-ui-success">
                                    <CheckCircle2 className="h-3 w-3" />
                                    {plan.loggedAttempt ? "Logged" : "Cooked"}
                                  </span>
                                )}
                                {household && !plan.loggedAttempt && (() => {
                                  const servingLabel = getServingLabel(plan, selectedDayDate, mealType);
                                  if (!plan.addedByName && !servingLabel) return null;
                                  return (
                                    <span className="mt-0.5 block text-[10px] text-ui-muted">
                                      {[
                                        plan.addedByName ? `added by ${plan.addedByName}` : null,
                                        servingLabel,
                                      ].filter(Boolean).join(" · ")}
                                    </span>
                                  );
                                })()}
                              </div>
                              {onCookMeal && !plan.cookedAt && (
                                <button
                                  type="button"
                                  onClick={() => onCookMeal(plan.recipeId, plan.id)}
                                  className="flex h-7 items-center gap-1 rounded-full bg-ui-action px-2.5 text-[10px] font-semibold text-ui-action-text transition hover:bg-ui-accent"
                                  aria-label={
                                    "Cook " + (plan.recipe?.title || "planned meal")
                                  }
                                >
                                  <ChefHat className="h-3 w-3" />
                                  Cook
                                </button>
                              )}
                              {!plan.loggedAttempt && (
                                <IconButton
                                  variant="quiet"
                                  aria-label={`Remove ${plan.recipe?.title || "planned meal"}`}
                                  className="!h-4 !w-4"
                                  onClick={() => removePlan(plan.id)}
                                >
                                  <X className="h-3 w-3" />
                                </IconButton>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Add meal dialog */}
        {addingSlot && (
          <>
            <div
              className="fixed inset-0 z-40 bg-ui-scrim"
              onClick={closeAddDialog}
            />
            <div className="fixed inset-x-3 bottom-16 z-50 mx-auto max-h-[82vh] max-w-2xl overflow-hidden rounded-xl bg-ui-surface-raised shadow-xl md:bottom-auto md:top-1/2 md:-translate-y-1/2">
              <div className="border-b border-ui-border p-5 pb-4">
                <h3 className="mb-1 text-sm font-semibold text-ui-text">
                  Add to meal plan
                </h3>
                <p className="text-xs text-ui-muted">
                  {formatDate(addingSlot.date, todayKey).full} - {MEAL_LABELS[addingSlot.mealType]}
                </p>
              </div>

              <div className="space-y-3 p-5">
                <FilterBar
                  id="planner-recipe-search"
                  label="Search recipes to add to the meal plan"
                  query={recipeQuery}
                  onQueryChange={setRecipeQuery}
                  placeholder="Search recipes, ingredients, notes"
                  filters={cuisineFilterOptions}
                  activeFilter={cuisineFilter}
                  onFilterChange={setCuisineFilter}
                  resultCount={filteredRecipes.length}
                  resultLabel={filteredRecipes.length === 1 ? "recipe" : "recipes"}
                />

                {selectedRecipe && (
                  <div className="rounded-lg border border-ui-border bg-ui-accent-muted px-3 py-2">
                    <p className="text-xs font-semibold text-ui-text">
                      {selectedRecipe.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ui-muted">
                      {[...getRecipeFlagBadges(selectedRecipe), getLastCookedLabel(selectedRecipe.lastCookedAt)].join(" · ")}
                    </p>
                  </div>
                )}

                <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-1">
                  {!recipesLoaded ? (
                    <div className="space-y-3 p-3" role="status" aria-label="Loading recipes">
                      <div className="h-5 animate-pulse rounded bg-ui-surface-subtle" />
                      <div className="h-5 animate-pulse rounded bg-ui-surface-subtle" />
                    </div>
                  ) : recipes.length === 0 ? (
                    <EmptyState
                      title="No recipes yet"
                      description="Create or capture a recipe first, then come back to add it to your plan."
                    />
                  ) : filteredRecipes.length === 0 ? (
                    <EmptyState
                      title="No recipes match"
                      description="Try another ingredient, recipe name, or category."
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        data-comfort-hide
                        onClick={() => {
                          const random =
                            filteredRecipes[
                              Math.floor(Math.random() * filteredRecipes.length)
                            ];
                          if (random) setSelectedRecipeId(random.id);
                        }}
                        className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-1 self-start text-left text-xs font-medium text-ui-muted underline-offset-2 transition-colors hover:text-ui-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-2"
                      >
                        <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Surprise me from these results</span>
                        <span className="text-[11px] text-ui-muted">
                          Flags first, then least recent
                        </span>
                      </button>

                      {filteredRecipes.map((recipe) => (
                        <RecipeResultRow
                          key={recipe.id}
                          title={recipe.title}
                          cuisine={recipe.cuisine}
                          ingredients={recipe.ingredients}
                          lastCookedLabel={getLastCookedLabel(recipe.lastCookedAt)}
                          badges={getRecipeFlagBadges(recipe)}
                          selected={selectedRecipeId === recipe.id}
                          matchEvidence={getRecipeMatchEvidence(recipe, recipeQuery)}
                          onSelect={() => setSelectedRecipeId(recipe.id)}
                        />
                      ))}
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-2 border-t border-ui-border p-5 pt-4">
                <Button
                  disabled={!selectedRecipeId}
                  onClick={addPlan}
                  className="flex-1"
                >
                  Add meal
                </Button>
                <Button
                  variant="secondary"
                  onClick={closeAddDialog}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </>
        )}
        {showExportModal && (
          <CalendarExport
            events={exportEvents}
            title={exportTitle}
            onClose={() => setShowExportModal(false)}
          />
        )}
        {/* Household per-member blocking: pick how long you're out.
            Only mounts for household members — solo users keep the
            one-tap slot block. */}
        {blockMenuSlot && (
          <>
            <div
              className="fixed inset-0 z-40 bg-ui-scrim"
              onClick={() => setBlockMenuSlot(null)}
            />
            <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-xl bg-ui-surface-raised p-5 shadow-xl md:bottom-auto md:top-1/2 md:-translate-y-1/2">
              <h3 className="text-sm font-semibold text-ui-text">
                I&rsquo;m not eating
              </h3>
              <p className="mt-1 text-xs text-ui-muted">
                {formatDate(blockMenuSlot.date, todayKey).full} · {MEAL_LABELS[blockMenuSlot.mealType]} — the plan stays for everyone else; you&rsquo;re just not counted in servings.
              </p>
              <div className="mt-4 space-y-2">
                {([
                  ["slot", "Just this meal"],
                  ["day", "This whole day"],
                  ["week", "This week"],
                  ["month", "This month"],
                ] as Array<[HouseholdBlockScope, string]>).map(([scope, label]) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => {
                      void blockForMe(blockMenuSlot.date, blockMenuSlot.mealType, scope);
                      setBlockMenuSlot(null);
                    }}
                    className="flex w-full items-center justify-between rounded-full border border-ui-border px-3 py-2.5 text-sm font-medium text-ui-text transition hover:border-ui-border-strong hover:text-ui-accent"
                  >
                    {label}
                    <Ban className="h-3.5 w-3.5 text-ui-muted" />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setBlockMenuSlot(null)}
                className="mt-3 w-full rounded-full py-2 text-center text-xs font-medium text-ui-muted transition hover:bg-ui-surface-subtle"
              >
                Cancel
              </button>
            </div>
          </>
        )}
        {pilot.composer && (
          <MealComposerDialog
            open
            purpose={pilot.composer.purpose}
            date={pilot.composer.date}
            mealType={pilot.composer.mealType}
            meal={pilot.composer.meal}
            recipes={composerRecipes}
            batches={pilot.batches}
            busy={pilot.composerBusy}
            error={pilot.composerError}
            onClose={pilot.closeComposer}
            onSubmit={pilot.submitComposer}
          />
        )}
        {review && (
          <RandomizeReviewDialog
            open
            onClose={() => setReview(null)}
            scopeLabel={review.label}
            slots={review.slots}
            busy={randomizing}
            onConfirm={confirmRandomize}
          />
        )}
      </div>
    </div>
  );
}
