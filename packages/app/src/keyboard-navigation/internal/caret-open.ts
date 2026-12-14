/** Caret mode moves a DOM selection, so native has none. */
export function startCaretMode(_mode: "visual" | "visual-line"): boolean {
  return false;
}
