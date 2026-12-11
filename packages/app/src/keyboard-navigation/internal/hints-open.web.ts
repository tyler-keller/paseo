import { setKeyboardHintsOpen } from "./hints-store";

export function showKeyboardHints(): boolean {
  if (typeof document === "undefined") return false;
  setKeyboardHintsOpen(true);
  return true;
}
