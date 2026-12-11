export type ScrollStep = "down" | "up" | "half-page-down" | "half-page-up" | "top" | "bottom";

/** Native views scroll by touch; keyboard scrolling exists only on web. */
export function scrollActiveView(_step: ScrollStep): boolean {
  return false;
}
