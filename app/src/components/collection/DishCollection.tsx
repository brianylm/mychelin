"use client";

import { resolvePlate, type DishPlate } from "@/lib/plates";
import { DishOnPlate } from "./DishOnPlate";

export interface CollectionDish {
  id: number;
  title: string;
  hasRecipe?: boolean;
  imageUrl?: string | null;
  plate?: DishPlate | null;
}

// The library home: every dish on its plate, with only its name. Dishes
// with a photo come first so the collection never opens on empty plates.
export function DishCollection({
  dishes,
  onSelect,
}: {
  dishes: CollectionDish[];
  onSelect: (id: number) => void;
}) {
  const ordered = [...dishes.filter((d) => d.imageUrl), ...dishes.filter((d) => !d.imageUrl)];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4" aria-label="Your dishes">
      {ordered.map((dish) => {
        const { plate, framing } = resolvePlate(dish);
        return (
          <li key={dish.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(dish.id)}
              aria-label={`Open ${dish.title}`}
              className="group block w-full rounded-xl text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-4"
            >
              <DishOnPlate plate={plate} photoUrl={dish.imageUrl} framing={framing} />
              <span className="mt-2.5 line-clamp-2 break-words px-1 text-sm font-semibold leading-5 text-ui-text transition-colors duration-150 group-hover:text-ui-accent">
                {dish.title}
              </span>
              {dish.hasRecipe === false && (
                <span className="mt-0.5 block text-xs text-ui-muted">No recipe yet</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
