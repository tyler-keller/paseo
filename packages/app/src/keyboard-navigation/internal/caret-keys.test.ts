import { describe, expect, it } from "vitest";
import { resolveCaretKey } from "./caret-keys";

describe("resolveCaretKey", () => {
  it("maps vim motions to selection moves", () => {
    expect(resolveCaretKey("j", false)).toEqual({
      kind: "move",
      direction: "forward",
      granularity: "line",
    });
    expect(resolveCaretKey("b", false)).toEqual({
      kind: "move",
      direction: "backward",
      granularity: "word",
    });
    expect(resolveCaretKey("$", false)).toEqual({
      kind: "move",
      direction: "forward",
      granularity: "lineboundary",
    });
  });

  it("needs two g presses to jump to the start", () => {
    expect(resolveCaretKey("g", false)).toEqual({ kind: "pending" });
    expect(resolveCaretKey("g", true)).toEqual({ kind: "edge", edge: "start" });
    expect(resolveCaretKey("G", false)).toEqual({ kind: "edge", edge: "end" });
  });

  it("maps mode keys and ignores the rest", () => {
    expect(resolveCaretKey("v", false)).toEqual({ kind: "toggle-visual" });
    expect(resolveCaretKey("y", false)).toEqual({ kind: "copy" });
    expect(resolveCaretKey("Escape", false)).toEqual({ kind: "exit" });
    expect(resolveCaretKey("q", false)).toEqual({ kind: "ignore" });
  });
});
