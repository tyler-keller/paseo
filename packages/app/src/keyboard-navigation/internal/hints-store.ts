import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setKeyboardHintsOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return open;
}

export function useKeyboardHintsOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
