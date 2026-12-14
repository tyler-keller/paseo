import { findKeyboardScrollTarget } from "./scroll.web";
import { getKeyboardScrollTargetHooks } from "./scroll-targets";
import type { CaretDirection, CaretGranularity } from "./caret-keys";

const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable='true']";
const REVEAL_MARGIN_PX = 24;

interface TextPoint {
  node: Text;
  offset: number;
}

function isInsideEditable(node: Node | null): boolean {
  const element = node instanceof Element ? node : (node?.parentElement ?? null);
  return element?.closest(EDITABLE_SELECTOR) != null;
}

/** The text selection the user already made outside text fields, if any. */
export function existingPageSelection(): Selection | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  if (isInsideEditable(selection.anchorNode) || isInsideEditable(selection.focusNode)) return null;
  return selection;
}

/** Text nodes with something besides whitespace that a person could select. */
function textWalker(root: Element): TreeWalker {
  return document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!/\S/.test(node.textContent ?? "")) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent || parent.closest(EDITABLE_SELECTOR)) return NodeFilter.FILTER_REJECT;
      if (window.getComputedStyle(parent).userSelect === "none") return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
}

function firstNonSpace(node: Text): number {
  return Math.max(0, (node.textContent ?? "").search(/\S/));
}

function visibleBox(root: Element): { top: number; bottom: number } {
  const rect = root.getBoundingClientRect();
  return { top: Math.max(rect.top, 0), bottom: Math.min(rect.bottom, window.innerHeight) };
}

/** The first selectable text the user can see in the root. */
function firstVisibleTextPoint(root: Element): TextPoint | null {
  const box = visibleBox(root);
  const walker = textWalker(root);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.height === 0 || rect.bottom <= box.top) continue;
    if (rect.top >= box.bottom) return null;
    const text = node as Text;
    return { node: text, offset: firstNonSpace(text) };
  }
  return null;
}

/** The first or last selectable text in the root. */
export function edgeTextPoint(root: Element, edge: "start" | "end"): TextPoint | null {
  const walker = textWalker(root);
  let found: Text | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    found = node as Text;
    if (edge === "start") break;
  }
  if (!found) return null;
  return edge === "start"
    ? { node: found, offset: firstNonSpace(found) }
    : { node: found, offset: (found.textContent ?? "").trimEnd().length };
}

/**
 * Shows a caret at the point. A collapsed selection is invisible outside text fields, so caret
 * mode selects the one character after the caret, as Vimium does.
 */
export function showCaretAt(selection: Selection, node: Node, offset: number): void {
  selection.collapse(node, offset);
  selection.modify("extend", "forward", "character");
}

export function moveCaret(
  selection: Selection,
  direction: CaretDirection,
  granularity: CaretGranularity,
): void {
  const { anchorNode, anchorOffset } = selection;
  if (!anchorNode) return;
  selection.collapse(anchorNode, anchorOffset);
  selection.modify("move", direction, granularity);
  selection.modify("extend", "forward", "character");
}

/** Selects the whole lines between the selection's two ends. */
export function selectWholeLines(selection: Selection, direction: CaretDirection): void {
  const { anchorNode, anchorOffset } = selection;
  if (!anchorNode) return;
  const forward = direction === "forward";
  selection.collapse(anchorNode, anchorOffset);
  selection.modify("move", forward ? "backward" : "forward", "lineboundary");
  selection.modify("extend", direction, "lineboundary");
}

export function swapSelectionEnds(selection: Selection): void {
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  if (!anchorNode || !focusNode) return;
  selection.setBaseAndExtent(focusNode, focusOffset, anchorNode, anchorOffset);
}

function focusRect(selection: Selection): DOMRect | null {
  const { focusNode, focusOffset } = selection;
  if (!focusNode) return null;
  const range = document.createRange();
  range.setStart(focusNode, focusOffset);
  range.collapse(true);
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  if (rect.height > 0) return rect;
  const element = focusNode instanceof Element ? focusNode : focusNode.parentElement;
  return element?.getBoundingClientRect() ?? null;
}

/** Scrolls the root so the moving end of the selection stays on screen. */
export function revealSelectionFocus(root: Element, selection: Selection): void {
  const rect = focusRect(selection);
  if (!rect || !(root instanceof HTMLElement)) return;
  const box = visibleBox(root);
  if (rect.top < box.top) {
    getKeyboardScrollTargetHooks(root)?.onUpwardInput();
    root.scrollBy({ top: rect.top - box.top - REVEAL_MARGIN_PX });
  } else if (rect.bottom > box.bottom) {
    root.scrollBy({ top: rect.bottom - box.bottom + REVEAL_MARGIN_PX });
  }
}

/** Where caret mode works: the scroller the keyboard would scroll, usually the agent's chat. */
export function findCaretRoot(): HTMLElement | null {
  return findKeyboardScrollTarget();
}

/**
 * Puts a caret at the first text on screen, or keeps a selection the user already made.
 * Returns the mode it set up, or null when there is no text to select.
 */
export function prepareCaretSelection(
  root: Element,
  lines: boolean,
): "caret" | "visual" | "visual-line" | null {
  const selection = window.getSelection();
  if (!selection) return null;
  // Following the stream would scroll the caret away while it moves.
  getKeyboardScrollTargetHooks(root)?.onUpwardInput();
  if (existingPageSelection()) {
    if (!lines) return "visual";
    selectWholeLines(selection, "forward");
    return "visual-line";
  }
  const start = firstVisibleTextPoint(root);
  if (!start) return null;
  showCaretAt(selection, start.node, start.offset);
  if (!lines) return "caret";
  selectWholeLines(selection, "forward");
  return "visual-line";
}
