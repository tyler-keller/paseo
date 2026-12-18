/**
 * Returns the pane's tab ids with `tabId` moved one place in `direction`. A tab at either end
 * wraps around to the other end (the rest keep their order), as in browser tab strips.
 * Returns null when there is nothing to move: an unknown tab or a pane with fewer than two tabs.
 */
export function moveTabIdWithWrap(
  tabIds: readonly string[],
  tabId: string,
  direction: "left" | "right",
): string[] | null {
  const index = tabIds.indexOf(tabId);
  if (index < 0 || tabIds.length < 2) {
    return null;
  }
  const rest = tabIds.filter((_, i) => i !== index);
  if (direction === "left") {
    if (index === 0) {
      return [...rest, tabId];
    }
    rest.splice(index - 1, 0, tabId);
    return rest;
  }
  if (index === tabIds.length - 1) {
    return [tabId, ...rest];
  }
  rest.splice(index + 1, 0, tabId);
  return rest;
}
