// The paste an editing element is about to receive is plain text (#1849): set by the Ctrl/Cmd+Shift+V
// binding (extensions/paste-plain.ts), read once by the view's paste, and dropped by the next key.

const plainNext = new WeakSet<HTMLElement>();

/** The next paste into `element` is plain text. */
export function markPlainPaste(element: HTMLElement): void {
  plainNext.add(element);
}

/** Forget a pending plain paste on `element`. */
export function clearPlainPaste(element: HTMLElement): void {
  plainNext.delete(element);
}

/** Whether the coming paste into `element` is plain text; reading it clears it. */
export function takePlainPaste(element: HTMLElement): boolean {
  return plainNext.delete(element);
}
