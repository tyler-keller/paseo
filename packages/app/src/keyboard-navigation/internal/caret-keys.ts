export type CaretMode = "caret" | "visual" | "visual-line";

export type CaretDirection = "forward" | "backward";
export type CaretGranularity = "character" | "word" | "line" | "lineboundary" | "paragraph";

export type CaretCommand =
  | { kind: "move"; direction: CaretDirection; granularity: CaretGranularity }
  | { kind: "edge"; edge: "start" | "end" }
  | { kind: "toggle-visual" }
  | { kind: "visual-line" }
  | { kind: "caret" }
  | { kind: "swap-ends" }
  | { kind: "copy" }
  | { kind: "exit" }
  | { kind: "pending" }
  | { kind: "ignore" };

const MOVES: Record<string, [CaretDirection, CaretGranularity]> = {
  h: ["backward", "character"],
  l: ["forward", "character"],
  j: ["forward", "line"],
  k: ["backward", "line"],
  w: ["forward", "word"],
  e: ["forward", "word"],
  b: ["backward", "word"],
  "0": ["backward", "lineboundary"],
  "^": ["backward", "lineboundary"],
  $: ["forward", "lineboundary"],
  "}": ["forward", "paragraph"],
  "{": ["backward", "paragraph"],
  ArrowLeft: ["backward", "character"],
  ArrowRight: ["forward", "character"],
  ArrowDown: ["forward", "line"],
  ArrowUp: ["backward", "line"],
};

/**
 * What an unmodified key does in caret or visual mode, Vimium-style. `pendingG` is whether the
 * previous key was a lone `g`, so `g g` jumps to the start.
 */
export function resolveCaretKey(key: string, pendingG: boolean): CaretCommand {
  if (key === "g") return pendingG ? { kind: "edge", edge: "start" } : { kind: "pending" };
  if (key === "G") return { kind: "edge", edge: "end" };
  const move = MOVES[key];
  if (move) return { kind: "move", direction: move[0], granularity: move[1] };
  switch (key) {
    case "v":
      return { kind: "toggle-visual" };
    case "V":
      return { kind: "visual-line" };
    case "c":
      return { kind: "caret" };
    case "o":
      return { kind: "swap-ends" };
    case "y":
      return { kind: "copy" };
    case "Escape":
      return { kind: "exit" };
    default:
      return { kind: "ignore" };
  }
}
