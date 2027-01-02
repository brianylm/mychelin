"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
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
  bookTitlesById = {},
}: {
  dishes: CollectionDish[];
  onSelect: (id: number) => void;
  // Book names per dish, shown under the name so a short dish name has context.
  bookTitlesById?: Record<number, string[]>;
}) {
  const [query, setQuery] = useState("");
  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? dishes.filter((d) =>
          d.title.toLowerCase().includes(q) ||
          (bookTitlesById[d.id] ?? []).some((book) => book.toLowerCase().includes(q))
        )
      : dishes;
    return [...matches.filter((d) => d.imageUrl), ...matches.filter((d) => !d.imageUrl)];
  }, [bookTitlesById, dishes, query]);
  return (
    <>
    {dishes.length > 0 && (
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-muted" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search dishes or books"
          aria-label="Search dishes"
          className="h-11 w-full rounded-xl border border-ui-border bg-ui-surface-raised pl-9 pr-10 text-sm text-ui-text outline-none transition placeholder:text-ui-muted focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-ui-muted hover:bg-ui-surface-subtle hover:text-ui-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    )}
    {query && ordered.length === 0 && (
      <p className="py-8 text-center text-sm text-ui-muted">No dishes match “{query.trim()}”.</p>
    )}
    <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-5" aria-label="Your dishes">
      {ordered.map((dish) => {
        const { plate, framing, shape } = resolvePlate(dish);
        return (
          <li key={dish.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(dish.id)}
              aria-label={`Open ${dish.title}`}
              className="group block w-full rounded-xl text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-4"
            >
              <DishOnPlate plate={plate} shape={shape} photoUrl={dish.imageUrl} framing={framing} />
              <span className="mt-2 line-clamp-2 break-words px-0.5 text-[13px] font-semibold leading-[1.15rem] text-ui-text transition-colors duration-150 group-hover:text-ui-accent">
                {dish.title}
              </span>
              {(bookTitlesById[dish.id] ?? []).length > 0 && (
                <span className="mt-0.5 block truncate px-0.5 text-[11px] text-ui-muted">
                  {bookTitlesById[dish.id].join(" · ")}
                </span>
              )}
              {dish.hasRecipe === false && (
                <span className="mt-0.5 block text-[11px] text-ui-muted">No recipe yet</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
    </>
  );
}
