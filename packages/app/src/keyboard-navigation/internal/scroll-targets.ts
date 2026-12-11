/**
 * A scroller that needs to know about keyboard scrolling before it happens, such as the agent
 * chat, which stops following new output only when it sees the user move up.
 */
export interface KeyboardScrollTargetHooks {
  /** Called before and after a keyboard step that moves the view up. */
  onUpwardInput(): void;
}

const targets = new WeakMap<object, KeyboardScrollTargetHooks>();

export function registerKeyboardScrollTarget(
  element: object,
  hooks: KeyboardScrollTargetHooks,
): () => void {
  targets.set(element, hooks);
  return () => {
    if (targets.get(element) === hooks) targets.delete(element);
  };
}

export function getKeyboardScrollTargetHooks(element: object): KeyboardScrollTargetHooks | null {
  return targets.get(element) ?? null;
}
