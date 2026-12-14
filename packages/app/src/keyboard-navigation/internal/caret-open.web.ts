import { findCaretRoot, prepareCaretSelection } from "./caret-dom.web";
import { setCaretModeRequest } from "./caret-store";

let caretRoot: HTMLElement | null = null;

/** The scroller the current caret session works in. */
export function getCaretRoot(): HTMLElement | null {
  return caretRoot;
}

/** Starts caret or visual mode in the view the keyboard scrolls; false when it has no text. */
export function startCaretMode(mode: "visual" | "visual-line"): boolean {
  if (typeof document === "undefined") return false;
  const root = findCaretRoot();
  if (!root) return false;
  const started = prepareCaretSelection(root, mode === "visual-line");
  if (!started) return false;
  caretRoot = root;
  setCaretModeRequest(started);
  return true;
}
