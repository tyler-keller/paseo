/** Native keeps Escape in the message input for interrupting the agent. */
export function leaveMessageInput(_input: unknown): boolean {
  return false;
}

export function focusedElementTakesEnter(): boolean {
  return false;
}
