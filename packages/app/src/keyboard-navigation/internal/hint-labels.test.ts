import { describe, expect, it } from "vitest";
import { applyHintKey, generateHintLabels, HINT_ALPHABET } from "./hint-labels";

describe("generateHintLabels", () => {
  it("uses single letters while they suffice", () => {
    expect(generateHintLabels(3)).toEqual(["s", "a", "d"]);
    expect(generateHintLabels(HINT_ALPHABET.length)).toEqual(HINT_ALPHABET.split(""));
  });

  it("gives every label the same length once one letter is not enough", () => {
    const labels = generateHintLabels(HINT_ALPHABET.length + 1);
    expect(new Set(labels.map((label) => label.length))).toEqual(new Set([2]));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("returns nothing for no targets", () => {
    expect(generateHintLabels(0)).toEqual([]);
  });
});

describe("applyHintKey", () => {
  const labels = generateHintLabels(20);

  it("narrows on a shared first letter", () => {
    expect(applyHintKey(labels, "", "s")).toEqual({ kind: "pending", typed: "s" });
  });

  it("chooses the label once it is typed in full", () => {
    expect(applyHintKey(labels, "s", "a")).toEqual({ kind: "chosen", index: labels.indexOf("sa") });
  });

  it("matches capitals as their lowercase letter", () => {
    expect(applyHintKey(labels, "s", "A")).toEqual({ kind: "chosen", index: labels.indexOf("sa") });
  });

  it("ignores a letter no label continues with", () => {
    expect(applyHintKey(labels, "", "z")).toEqual({ kind: "ignored" });
  });
});
