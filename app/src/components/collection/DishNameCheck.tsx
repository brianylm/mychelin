"use client";

import { useMemo } from "react";
import { findSimilarDishes, suggestDishNames } from "@/lib/dish-name";
import { resolvePlate } from "@/lib/plates";
import type { CollectionDish } from "./DishCollection";
import { DishOnPlate } from "./DishOnPlate";

interface DishNameCheckProps {
  title: string;
  dishes: CollectionDish[];
  excludeId?: number | null;
  familyMember?: string | null;
  onPickName: (name: string) => void;
}

// Shown under a name field when the user already has a dish with the same
// or a close name. It advises; it never blocks saving.
export function DishNameCheck({ title, dishes, excludeId, familyMember, onPickName }: DishNameCheckProps) {
  const similar = useMemo(() => findSimilarDishes(title, dishes, { excludeId }), [title, dishes, excludeId]);
  const names = useMemo(
    () => (similar.length > 0 ? suggestDishNames(title, dishes, { excludeId, familyMember }) : []),
    [similar.length, title, dishes, excludeId, familyMember]
  );

  return (
    <div aria-live="polite">
      {similar.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-ui-text">
            {similar[0].match === "same" ? "You already have a dish with this name" : "You have a dish with a similar name"}
          </p>
          <ul className="mt-2 flex flex-wrap gap-4">
            {similar.map(({ dish }) => {
              const { plate, framing } = resolvePlate(dish);
              return (
                <li key={dish.id} className="flex min-w-0 items-center gap-2 text-sm text-ui-muted">
                  <span className="block w-11 shrink-0">
                    <DishOnPlate plate={plate} photoUrl={dish.imageUrl} framing={framing} />
                  </span>
                  <span className="min-w-0 break-words">{dish.title}</span>
                </li>
              );
            })}
          </ul>
          {names.length > 0 && (
            <>
              <p className="mt-4 text-sm text-ui-muted">What makes this one different?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {names.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onPickName(name)}
                    className="min-h-11 rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 text-left text-sm text-ui-text transition-colors duration-150 hover:bg-ui-surface-subtle"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
