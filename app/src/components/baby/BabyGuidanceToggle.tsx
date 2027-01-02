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
      className={`group flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-1.5 text-xs font-semibold transition-colors duration-150 ${
        on ? "text-ui-accent" : "text-ui-muted"
      }`}
    >
      {/* On: filled tinted circle, the same size as the profile circle. Off (adults only): plain faded icon. */}
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-full transition duration-150 ${
          on ? "bg-ui-accent-muted" : "opacity-60 group-hover:bg-ui-surface-subtle group-hover:opacity-100"
        }`}
      >
        <Baby className="h-[18px] w-[18px]" strokeWidth={on ? 2.25 : 1.75} aria-hidden="true" />
      </span>
      <span className="hidden sm:inline">{on ? "Baby on" : "Adults only"}</span>
    </button>
  );
}
