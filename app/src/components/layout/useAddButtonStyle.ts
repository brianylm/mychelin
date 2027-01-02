"use client";
import { useCallback, useSyncExternalStore } from "react";

// The round "Add recipe" button is a photographed tableware disc
// (public/buttons, from B's Google Flow sheet of 2027-01-02). Per device,
// like Comfort view.
export const ADD_BUTTON_STYLES = ["bluewhite", "oxblood", "enamel", "brass"] as const;
export type AddButtonStyle = (typeof ADD_BUTTON_STYLES)[number];

export const ADD_BUTTON_NAMES: Record<AddButtonStyle, string> = {
  bluewhite: "Blue and white porcelain",
  oxblood: "Oxblood glaze",
  enamel: "Kopitiam enamel",
  brass: "Hammered brass",
};

const KEY = "mychelin.addButton";
const EVENT = "mychelin:add-button";

function read(): AddButtonStyle {
  try {
    const value = window.localStorage.getItem(KEY);
    return (ADD_BUTTON_STYLES as readonly string[]).includes(value ?? "") ? (value as AddButtonStyle) : "bluewhite";
  } catch {
    return "bluewhite";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function addButtonImage(style: AddButtonStyle): string {
  return `/buttons/${style}.webp`;
}

export function useAddButtonStyle(): [AddButtonStyle, (style: AddButtonStyle) => void] {
  const style = useSyncExternalStore(subscribe, read, () => "bluewhite" as AddButtonStyle);
  const setStyle = useCallback((next: AddButtonStyle) => {
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // Storage blocked: the choice resets on reload.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [style, setStyle];
}
