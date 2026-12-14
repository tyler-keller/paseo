import { useSyncExternalStore } from "react";
import type { CaretMode } from "./caret-keys";

/** The mode a key press asked to start in, or null when caret mode is off. */
let requested: CaretMode | null = null;
const listeners = new Set<() => void>();

export function setCaretModeRequest(next: CaretMode | null): void {
  if (requested === next) return;
  requested = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return requested;
}

export function useCaretModeRequest(): CaretMode | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
