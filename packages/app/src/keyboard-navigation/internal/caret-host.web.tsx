import { useCallback, useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import * as Clipboard from "expo-clipboard";
import { useTranslation } from "react-i18next";
import { useToast } from "@/contexts/toast-context";
import { useOverlayRegistration, type KeyboardInputEvent } from "@/keyboard";
import { resolveCaretKey, type CaretCommand, type CaretMode } from "./caret-keys";
import {
  edgeTextPoint,
  moveCaret,
  revealSelectionFocus,
  selectWholeLines,
  showCaretAt,
  swapSelectionEnds,
} from "./caret-dom.web";
import { getCaretRoot } from "./caret-open.web";
import { setCaretModeRequest, useCaretModeRequest } from "./caret-store";

/** Above dialogs, below keyboard hints. */
const CARET_LAYER = 999_999;

const BADGE_STYLE: CSSProperties = {
  position: "fixed",
  right: 12,
  bottom: 12,
  zIndex: 2147483646,
  pointerEvents: "none",
  padding: "4px 8px",
  borderRadius: 4,
  border: "1px solid #c38a22",
  background: "linear-gradient(to bottom, #fff785 0%, #ffc542 100%)",
  boxShadow: "0 2px 4px rgba(0, 0, 0, 0.3)",
  color: "#302505",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 11,
  lineHeight: "14px",
};
const MODE_LABEL_KEYS: Record<CaretMode, string> = {
  caret: "settings.shortcuts.caret.caret",
  visual: "settings.shortcuts.caret.visual",
  "visual-line": "settings.shortcuts.caret.visualLine",
};
const MODE_STYLE: CSSProperties = { fontWeight: 700, textTransform: "uppercase", marginRight: 8 };

function exitCaretMode(clearSelection: boolean): void {
  if (clearSelection) window.getSelection()?.removeAllRanges();
  setCaretModeRequest(null);
}

/** Applies one command; returns the mode to switch to, or null to stay. */
function runCaretCommand(
  command: CaretCommand,
  mode: CaretMode,
  selection: Selection,
  root: HTMLElement,
): CaretMode | null {
  switch (command.kind) {
    case "move":
      if (mode === "caret") moveCaret(selection, command.direction, command.granularity);
      else selection.modify("extend", command.direction, command.granularity);
      if (mode === "visual-line") selection.modify("extend", command.direction, "lineboundary");
      return null;
    case "edge": {
      const point = edgeTextPoint(root, command.edge);
      if (!point) return null;
      if (mode === "caret") showCaretAt(selection, point.node, point.offset);
      else selection.extend(point.node, point.offset);
      return null;
    }
    case "toggle-visual":
      if (mode === "caret") return "visual";
      return backToCaret(selection);
    case "caret":
      return mode === "caret" ? null : backToCaret(selection);
    case "visual-line":
      selectWholeLines(selection, "forward");
      return "visual-line";
    case "swap-ends":
      if (mode !== "caret") swapSelectionEnds(selection);
      return null;
    default:
      return null;
  }
}

function backToCaret(selection: Selection): CaretMode {
  const { focusNode, focusOffset } = selection;
  if (focusNode) showCaretAt(selection, focusNode, focusOffset);
  return "caret";
}

/**
 * Vimium-style caret and visual mode for the agent transcript: v puts a caret on the first text on
 * screen, hjkl/w/b/0/$/gg/G move it, v starts a selection, y copies it, Escape leaves.
 */
export function KeyboardCaretHost() {
  const mode = useCaretModeRequest();
  const { t } = useTranslation();
  const toast = useToast();
  const pendingGRef = useRef(false);

  useEffect(() => {
    pendingGRef.current = false;
    if (!mode) return;
    const leave = () => exitCaretMode(false);
    const onSelectionChange = () => {
      if ((window.getSelection()?.rangeCount ?? 0) === 0) leave();
    };
    window.addEventListener("pointerdown", leave, true);
    window.addEventListener("blur", leave);
    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      window.removeEventListener("pointerdown", leave, true);
      window.removeEventListener("blur", leave);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  }, [mode]);

  const copySelection = useCallback(
    (selection: Selection) => {
      const text = selection.toString();
      exitCaretMode(true);
      if (!text) return;
      Clipboard.setStringAsync(text).then(
        () => toast.copied(),
        () => toast.error(t("workspace.tabs.toasts.copyFailed")),
      );
    },
    [toast, t],
  );

  const onKeyDown = useCallback(
    (event: KeyboardInputEvent): boolean => {
      if (!mode) return false;
      // Cmd+C and other shortcuts act on the selection as usual.
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      event.preventDefault();
      const selection = window.getSelection();
      const root = getCaretRoot();
      if (!selection || selection.rangeCount === 0 || !root?.isConnected) {
        exitCaretMode(false);
        return true;
      }
      const command = resolveCaretKey(event.key, pendingGRef.current);
      pendingGRef.current = command.kind === "pending";
      if (command.kind === "exit") {
        exitCaretMode(true);
        return true;
      }
      if (command.kind === "copy") {
        if (mode !== "caret") copySelection(selection);
        return true;
      }
      const next = runCaretCommand(command, mode, selection, root);
      if (command.kind === "move" || command.kind === "edge") revealSelectionFocus(root, selection);
      if (next && next !== mode) setCaretModeRequest(next);
      return true;
    },
    [mode, copySelection],
  );

  useOverlayRegistration({
    active: mode !== null,
    layer: CARET_LAYER,
    keys: [],
    manageFocus: false,
    name: "paseo/keyboard-caret",
    onKeyDown,
  });

  if (!mode || typeof document === "undefined") return null;
  const label = t(MODE_LABEL_KEYS[mode]);
  return createPortal(
    <div data-keyboard-hints="" style={BADGE_STYLE}>
      <span style={MODE_STYLE}>{label}</span>
      <span>
        {mode === "caret"
          ? t("settings.shortcuts.caret.caretHint")
          : t("settings.shortcuts.caret.visualHint")}
      </span>
    </div>,
    document.body,
  );
}
