"use client";
import { useCallback, useSyncExternalStore } from "react";

// "Cooking for adults only" switch. Per device, not shared with the
// household: it hides baby guidance (labels, Baby version, Cook with me
// banners, meal ideas on Plan) without turning off the baby profile.
const KEY = "mychelin.babyGuidance";
const EVENT = "mychelin:baby-guidance";

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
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

export function useBabyGuidanceOn(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => true);
  const setOn = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      // Storage blocked: the switch resets on reload.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, setOn];
}
