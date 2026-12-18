import { describe, expect, it } from "vitest";
import { moveTabIdWithWrap } from "./workspace-tab-reorder";

describe("moveTabIdWithWrap", () => {
  const ids = ["a", "b", "c", "d"];

  it("swaps a middle tab with its left neighbour", () => {
    expect(moveTabIdWithWrap(ids, "c", "left")).toEqual(["a", "c", "b", "d"]);
  });

  it("swaps a middle tab with its right neighbour", () => {
    expect(moveTabIdWithWrap(ids, "b", "right")).toEqual(["a", "c", "b", "d"]);
  });

  it("wraps the first tab to the end when moving left", () => {
    expect(moveTabIdWithWrap(ids, "a", "left")).toEqual(["b", "c", "d", "a"]);
  });

  it("wraps the last tab to the start when moving right", () => {
    expect(moveTabIdWithWrap(ids, "d", "right")).toEqual(["d", "a", "b", "c"]);
  });

  it("swaps the two tabs of a two-tab pane either way", () => {
    expect(moveTabIdWithWrap(["a", "b"], "a", "left")).toEqual(["b", "a"]);
    expect(moveTabIdWithWrap(["a", "b"], "a", "right")).toEqual(["b", "a"]);
  });

  it("returns null when there is nothing to move", () => {
    expect(moveTabIdWithWrap(["a"], "a", "left")).toBeNull();
    expect(moveTabIdWithWrap(ids, "z", "right")).toBeNull();
    expect(moveTabIdWithWrap([], "a", "right")).toBeNull();
  });

  it("does not mutate its input", () => {
    const input = ["a", "b", "c"];
    moveTabIdWithWrap(input, "a", "left");
    expect(input).toEqual(["a", "b", "c"]);
  });
});
