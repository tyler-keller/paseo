/** Home-row-first, like Vimium, so most hints are typed without leaving the home row. */
export const HINT_ALPHABET = "sadfjklewcmpgh";

/** Labels of one length, so no label is a prefix of another and every match is exact. */
export function generateHintLabels(count: number, alphabet: string = HINT_ALPHABET): string[] {
  if (count <= 0) return [];
  const base = alphabet.length;
  let length = 1;
  while (base ** length < count) length += 1;
  const labels: string[] = [];
  for (let index = 0; index < count; index += 1) {
    let rest = index;
    let label = "";
    for (let position = 0; position < length; position += 1) {
      label = alphabet[rest % base] + label;
      rest = Math.floor(rest / base);
    }
    labels.push(label);
  }
  return labels;
}

export type HintKeyResult =
  | { kind: "pending"; typed: string }
  | { kind: "chosen"; index: number }
  | { kind: "ignored" };

/** Applies one typed character to the labels: keeps narrowing, picks a label, or ignores it. */
export function applyHintKey(labels: readonly string[], typed: string, key: string): HintKeyResult {
  const next = typed + key.toLowerCase();
  const matches = labels.filter((label) => label.startsWith(next));
  if (matches.length === 0) return { kind: "ignored" };
  const exact = labels.indexOf(next);
  if (exact >= 0) return { kind: "chosen", index: exact };
  return { kind: "pending", typed: next };
}
