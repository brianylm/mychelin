"use client";
import { Baby } from "lucide-react";
import { BABY_FOODS_ENABLED } from "@/lib/feature-flags";
import { useBabyFoods } from "@/components/baby/useBabyFoods";
import { useBabyGuidanceOn } from "@/components/baby/useBabyGuidance";

// Header switch: baby guidance on every page, or cooking for adults only.
export function BabyGuidanceToggle() {
  const { data } = useBabyFoods();
  const [on, setOn] = useBabyGuidanceOn();
  if (!BABY_FOODS_ENABLED || !data?.profile?.enabled) return null;
  return (
    <button
      type="button"
      onClick={() => setOn(!on)}
      aria-pressed={on}
      aria-label={on ? "Baby guidance on. Tap to cook for adults only" : "Adults only. Tap to show baby guidance"}
      title={on ? "Baby guidance is on" : "Cooking for adults only"}
      className={`flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
        on ? "bg-ui-accent-muted text-ui-accent hover:bg-ui-accent-muted" : "text-ui-muted hover:bg-ui-surface-subtle"
      }`}
    >
      <span className="relative flex h-[18px] w-[18px] items-center justify-center">
        <Baby className="h-[18px] w-[18px]" aria-hidden="true" />
        {!on && <span className="absolute h-[2px] w-[22px] rotate-45 rounded bg-current" aria-hidden="true" />}
      </span>
      <span className="hidden sm:inline">{on ? "Baby on" : "Adults only"}</span>
    </button>
  );
}
