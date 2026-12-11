const CHAT_SCROLL_SELECTOR = "[data-testid='agent-chat-scroll']";

const ENTER_TAKING_SELECTOR = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "[contenteditable='true']",
  "[role='button']",
  "[role='link']",
  "[role='tab']",
  "[role='menuitem']",
  "[role='option']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='radio']",
].join(",");

function findChatScrollNear(input: Element): HTMLElement | null {
  for (let node = input.parentElement; node; node = node.parentElement) {
    const chat = node.querySelector(CHAT_SCROLL_SELECTOR);
    if (chat instanceof HTMLElement) return chat;
  }
  return null;
}

/**
 * Moves focus out of the message input to the chat it belongs to, so J and K scroll that chat
 * and Enter comes back. Returns false when there is no input to leave.
 */
export function leaveMessageInput(input: unknown): boolean {
  if (typeof document === "undefined" || !(input instanceof Element)) return false;
  const chat = findChatScrollNear(input);
  if (chat) {
    chat.focus({ preventScroll: true });
  } else if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  return true;
}

/** Whether Enter already means something for the focused element, such as pressing a button. */
export function focusedElementTakesEnter(): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement;
  if (!active || active === document.body || active === document.documentElement) return false;
  if (active.closest(ENTER_TAKING_SELECTOR)) return true;
  return active instanceof HTMLElement && active.tabIndex >= 0;
}
