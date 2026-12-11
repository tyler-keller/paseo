import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useOverlayRegistration, type KeyboardInputEvent } from "@/keyboard";
import { applyHintKey, generateHintLabels } from "./hint-labels";
import { setKeyboardHintsOpen, useKeyboardHintsOpen } from "./hints-store";

/** Above every dialog and menu: hints label what is on screen, whatever is open. */
const HINTS_LAYER = 1_000_000;
const MIN_TARGET_SIZE_PX = 3;
const CLICKABLE_SELECTOR = [
  "a[href]",
  "button",
  "input:not([type='hidden'])",
  "select",
  "textarea",
  "summary",
  "label[for]",
  "[contenteditable='true']",
  "[role='button']",
  "[role='link']",
  "[role='tab']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='option']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='radio']",
  "[role='treeitem']",
  "[role='combobox']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");
const DISABLED_SELECTOR = "[disabled], [aria-disabled='true']";
const TEXT_ENTRY_SELECTOR =
  "textarea, select, [contenteditable='true'], input:not([type='button']):not([type='submit']):not([type='reset']):not([type='checkbox']):not([type='radio']):not([type='file']):not([type='image'])";

interface HintTarget {
  element: HTMLElement;
  label: string;
  /** Built once per opening, so rendering creates no style objects. */
  style: CSSProperties;
}

interface ClippedRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function clipToViewport(rect: DOMRect): ClippedRect | null {
  const clipped = {
    left: Math.max(rect.left, 0),
    top: Math.max(rect.top, 0),
    right: Math.min(rect.right, window.innerWidth),
    bottom: Math.min(rect.bottom, window.innerHeight),
  };
  if (
    clipped.right - clipped.left < MIN_TARGET_SIZE_PX ||
    clipped.bottom - clipped.top < MIN_TARGET_SIZE_PX
  ) {
    return null;
  }
  return clipped;
}

/** An element without a role that the app made clickable shows a pointer its parent does not. */
function startsPointerCursor(element: HTMLElement): boolean {
  if (window.getComputedStyle(element).cursor !== "pointer") return false;
  const parent = element.parentElement;
  return !parent || window.getComputedStyle(parent).cursor !== "pointer";
}

function isTransparent(element: HTMLElement): boolean {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (window.getComputedStyle(node).opacity === "0") return true;
  }
  return false;
}

/** Whether a click at the element's visible area would reach it, not something drawn over it. */
function isReachable(element: HTMLElement, rect: ClippedRect): boolean {
  const inset = 2;
  const points: [number, number][] = [
    [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2],
    [rect.left + inset, rect.top + inset],
    [rect.right - inset, rect.top + inset],
    [rect.left + inset, rect.bottom - inset],
    [rect.right - inset, rect.bottom - inset],
  ];
  return points.some(([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    return hit !== null && (hit === element || element.contains(hit));
  });
}

function sameBox(a: ClippedRect, b: ClippedRect): boolean {
  const tolerance = 4;
  return (
    Math.abs(a.left - b.left) <= tolerance &&
    Math.abs(a.top - b.top) <= tolerance &&
    Math.abs(a.right - b.right) <= tolerance &&
    Math.abs(a.bottom - b.bottom) <= tolerance
  );
}

/** Every element on screen a mouse click would act on, in document order. */
function collectHintTargets(): HintTarget[] {
  const found: { element: HTMLElement; rect: ClippedRect }[] = [];
  const rects = new Map<Element, ClippedRect>();
  for (const node of document.body.querySelectorAll("*")) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.closest("[data-keyboard-hints]")) continue;
    const rect = clipToViewport(node.getBoundingClientRect());
    if (!rect) continue;
    if (!node.matches(CLICKABLE_SELECTOR) && !startsPointerCursor(node)) continue;
    if (node.matches(DISABLED_SELECTOR)) continue;
    if (!isReachable(node, rect) || isTransparent(node)) continue;
    // A wrapper and the control it wraps are one target; keep the outer one.
    let duplicate = false;
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const parentRect = rects.get(parent);
      if (parentRect) {
        duplicate = sameBox(parentRect, rect);
        break;
      }
    }
    if (duplicate) continue;
    rects.set(node, rect);
    found.push({ element: node, rect });
  }
  const labels = generateHintLabels(found.length);
  return found.map(({ element, rect }, index) => ({
    element,
    label: labels[index] ?? "",
    style: Object.assign({}, LABEL_STYLE, { left: rect.left, top: rect.top }),
  }));
}

/** Presses the element the way a mouse would, so press handlers that wait for pointer events run. */
function clickLikeMouse(element: HTMLElement): void {
  if (element.matches(TEXT_ENTRY_SELECTOR)) {
    element.focus();
    return;
  }
  const rect = element.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;
  const base = { bubbles: true, cancelable: true, composed: true, clientX, clientY, view: window };
  const pointer = { ...base, pointerId: 1, pointerType: "mouse", isPrimary: true };
  element.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, button: 0, buttons: 1 }));
  element.dispatchEvent(new MouseEvent("mousedown", { ...base, button: 0, buttons: 1 }));
  element.dispatchEvent(new PointerEvent("pointerup", { ...pointer, button: 0, buttons: 0 }));
  element.dispatchEvent(new MouseEvent("mouseup", { ...base, button: 0, buttons: 0 }));
  element.dispatchEvent(new MouseEvent("click", { ...base, button: 0, buttons: 0 }));
  // A pressed button that keeps focus would take the next Enter; hand it back to the page.
  const active = document.activeElement;
  if (
    active instanceof HTMLElement &&
    element.contains(active) &&
    !active.matches(TEXT_ENTRY_SELECTOR)
  ) {
    active.blur();
  }
}

const CONTAINER_STYLE: CSSProperties = {
  position: "fixed",
  inset: 0,
  pointerEvents: "none",
  zIndex: 2147483647,
};

const LABEL_STYLE: CSSProperties = {
  position: "absolute",
  padding: "1px 4px",
  borderRadius: 3,
  border: "1px solid #c38a22",
  background: "linear-gradient(to bottom, #fff785 0%, #ffc542 100%)",
  boxShadow: "0 2px 4px rgba(0, 0, 0, 0.3)",
  color: "#302505",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 11,
  fontWeight: 700,
  lineHeight: "14px",
  letterSpacing: 0.5,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
};

const TYPED_STYLE: CSSProperties = { color: "#d4ac3a" };

/**
 * Vimium-style link hints: F labels everything clickable on screen, and typing a label clicks
 * that element. Escape or any modified key closes them.
 */
export function KeyboardHintsHost() {
  const open = useKeyboardHintsOpen();
  const [targets, setTargets] = useState<HintTarget[] | null>(null);
  const [typed, setTyped] = useState("");

  useLayoutEffect(() => {
    if (!open) {
      setTargets(null);
      setTyped("");
      return;
    }
    const collected = collectHintTargets();
    if (collected.length === 0) {
      setKeyboardHintsOpen(false);
      return;
    }
    setTargets(collected);
    setTyped("");
  }, [open]);

  const close = useCallback(() => setKeyboardHintsOpen(false), []);

  // Labels are placed for one layout, so close when the user moves it. A streaming agent scrolls
  // its chat on its own, so listen for the wheel rather than for scroll.
  useEffect(() => {
    if (!targets) return;
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    window.addEventListener("wheel", close, { capture: true, passive: true });
    window.addEventListener("pointerdown", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
      window.removeEventListener("wheel", close, true);
      window.removeEventListener("pointerdown", close, true);
    };
  }, [targets, close]);

  const onKeyDown = useCallback(
    (event: KeyboardInputEvent): boolean => {
      if (!targets) return false;
      if (event.metaKey || event.ctrlKey || event.altKey) {
        close();
        return false;
      }
      event.preventDefault();
      if (event.key === "Escape") {
        close();
        return true;
      }
      if (event.key === "Backspace") {
        setTyped((current) => current.slice(0, -1));
        return true;
      }
      if (event.key.length !== 1) return true;
      const result = applyHintKey(
        targets.map((target) => target.label),
        typed,
        event.key,
      );
      if (result.kind === "pending") setTyped(result.typed);
      if (result.kind === "chosen") {
        const target = targets[result.index];
        close();
        if (target?.element.isConnected) clickLikeMouse(target.element);
      }
      return true;
    },
    [targets, typed, close],
  );

  useOverlayRegistration({
    active: targets !== null,
    layer: HINTS_LAYER,
    keys: [],
    manageFocus: false,
    name: "paseo/keyboard-hints",
    onKeyDown,
  });

  if (!targets || typeof document === "undefined") return null;
  return createPortal(
    <div data-keyboard-hints="" style={CONTAINER_STYLE}>
      {targets
        .filter((target) => target.label.startsWith(typed))
        .map((target) => (
          <div key={target.label} style={target.style}>
            <span style={TYPED_STYLE}>{typed}</span>
            {target.label.slice(typed.length)}
          </div>
        ))}
    </div>,
    document.body,
  );
}
