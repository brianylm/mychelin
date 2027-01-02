"use client";

import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CalendarDays,
  Refrigerator,
  ShoppingBasket,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AppView =
  | "recipes"
  | "activity"
  | "fridge"
  | "shopping"
  | "plan"
  | "household"
  | "discover"
  | "profile";

interface BottomNavProps {
  current: AppView;
  onChange: (view: AppView) => void;
}

// Daily loop only: plan → shop → stock. Activity (cooking log) and the
// household settings live in Profile; shared household recipes in Library.
const tabs: { id: AppView; label: string; icon: LucideIcon }[] = [
  { id: "recipes", label: "Library", icon: BookOpen },
  { id: "plan", label: "Plan", icon: CalendarDays },
  { id: "shopping", label: "Shopping", icon: ShoppingBasket },
  { id: "fridge", label: "Inventory", icon: Refrigerator },
];

export function BottomNav({ current, onChange }: BottomNavProps) {
  // A floating pill above the bottom edge (and the phone's gesture bar).
  return (
    <nav
      // Leaves room on the right for the round Add recipe button (64 px + gap).
      className="fixed left-4 right-[5.5rem] z-30 flex h-16 items-center justify-around rounded-full border border-ui-border bg-ui-surface-raised/95 px-2 shadow-ui-raised backdrop-blur md:hidden"
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
      aria-label="Primary"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = current === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-150",
              active ? "text-ui-accent" : "text-ui-muted hover:text-ui-text"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150",
                active ? "bg-ui-accent-muted" : "group-hover:bg-ui-surface-subtle"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="max-w-full truncate text-[11px] font-medium">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
