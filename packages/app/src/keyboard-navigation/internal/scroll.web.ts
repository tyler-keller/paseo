import { getKeyboardScrollTargetHooks } from "./scroll-targets";
import type { ScrollStep } from "./scroll";

export type { ScrollStep } from "./scroll";

const LINE_STEP_PX = 80;
const SCROLLABLE_OVERFLOW = new Set(["auto", "scroll", "overlay"]);

function isScrollable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element.scrollHeight <= element.clientHeight + 1) return false;
  return SCROLLABLE_OVERFLOW.has(window.getComputedStyle(element).overflowY);
}

function visibleArea(element: Element): number {
  const rect = element.getBoundingClientRect();
  const width = Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0);
  const height = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
  return width > 0 && height > 0 ? width * height : 0;
}

function scrollableAncestorOrSelf(element: Element | null): HTMLElement | null {
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    if (isScrollable(node)) return node;
  }
  return null;
}

function largestScrollableIn(root: Element): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestArea = 0;
  for (const element of root.querySelectorAll("*")) {
    if (!isScrollable(element)) continue;
    const area = visibleArea(element);
    if (area > bestArea) {
      best = element;
      bestArea = area;
    }
  }
  return best;
}

/**
 * The view a keyboard scroll moves: the scroller around the focused element, else the biggest
 * scroller in the focused pane, else the biggest one on screen.
 */
export function findKeyboardScrollTarget(): HTMLElement | null {
  const active = document.activeElement;
  if (active && active !== document.body && active !== document.documentElement) {
    const around = scrollableAncestorOrSelf(active);
    if (around) return around;
  }
  const focusedPane = document.querySelector("[data-pane-focused='true']");
  if (focusedPane) {
    const inPane = largestScrollableIn(focusedPane);
    if (inPane) return inPane;
  }
  return largestScrollableIn(document.body);
}

function isUpward(step: ScrollStep): boolean {
  return step === "up" || step === "half-page-up" || step === "top";
}

export function scrollActiveView(step: ScrollStep): boolean {
  if (typeof document === "undefined") return false;
  const target = findKeyboardScrollTarget();
  if (!target) return false;
  const hooks = getKeyboardScrollTargetHooks(target);
  const upward = isUpward(step);
  if (upward) hooks?.onUpwardInput();
  const halfPage = Math.max(LINE_STEP_PX, Math.round(target.clientHeight / 2));
  switch (step) {
    case "down":
      target.scrollBy({ top: LINE_STEP_PX });
      break;
    case "up":
      target.scrollBy({ top: -LINE_STEP_PX });
      break;
    case "half-page-down":
      target.scrollBy({ top: halfPage });
      break;
    case "half-page-up":
      target.scrollBy({ top: -halfPage });
      break;
    case "top":
      target.scrollTo({ top: 0 });
      break;
    case "bottom":
      target.scrollTo({ top: target.scrollHeight });
      break;
  }
  // Report again once the view has moved, so a view that reached its top can load what is above.
  if (upward) hooks?.onUpwardInput();
  return true;
}
