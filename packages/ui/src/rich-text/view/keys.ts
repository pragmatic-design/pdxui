// ── Keys ──────────────────────────────────────────────────────────
// The key of a key press, as a keymap names it (`Mod-Shift-z`), and how a key is written for the
// person reading it (`Ctrl+Shift+Z`, `⌘⇧Z`): the shortcuts dialog and the toolbar's names (#1871).
//
// `Mod` is Cmd on an Apple platform and Ctrl elsewhere. On a Mac, Ctrl is a key of its own (`Ctrl`),
// which moves the caret in a text field (Ctrl+F forward, Ctrl+B back); elsewhere the Windows key is
// `Meta`. A key press reads the character it types (`e.key`), except where that character is not the
// key: Ctrl+Shift+8 types «*» on a US layout and Option+0 «º» on a Mac, so the digit or letter is read
// from the key's code there. AltGr (Ctrl+Alt on Windows) keeps the character it types.

/** Whether the page runs on an Apple platform, where the shortcuts take Cmd. */
export const applePlatform = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

// Match: the code of a letter or digit key. Groups: [1]=the letter or digit
const CODE_CHAR = /^(?:Key([A-Z])|Digit(\d))$/;

/** The keymap's name for the key press `e`: `Mod-Shift-z`, `Alt-0`, `Shift-Enter`. */
export function keyString(e: KeyboardEvent, apple: boolean = applePlatform): string {
  const parts: string[] = [];
  const mod = apple ? e.metaKey : e.ctrlKey;
  if (apple && e.ctrlKey) parts.push('Ctrl');
  if (!apple && e.metaKey) parts.push('Meta');
  if (mod) parts.push('Mod');
  if (e.shiftKey) parts.push('Shift');
  if (e.altKey) parts.push('Alt');

  let key = e.key;
  const fromCode = CODE_CHAR.exec(e.code ?? '');
  // Option types a character on a Mac; Ctrl+Shift a shifted digit's character on most layouts.
  if (fromCode && ((apple && e.altKey) || (mod && e.shiftKey && !e.altKey && fromCode[2]))) {
    key = (fromCode[1] ?? fromCode[2]).toLowerCase();
  }
  if (key.length === 1) key = key.toLowerCase();
  if (key === ' ') key = 'Space';

  // A modifier pressed alone is not a key of its own.
  if (!['Control', 'Meta', 'Shift', 'Alt'].includes(key)) parts.push(key);
  return parts.join('-');
}

const MAC_MODIFIERS: Record<string, string> = { Mod: '⌘', Ctrl: '⌃', Shift: '⇧', Alt: '⌥', Meta: '⌘' };
const MODIFIERS: Record<string, string> = { Mod: 'Ctrl', Ctrl: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Meta: 'Win' };
const KEY_NAMES: Record<string, string> = {
  ArrowDown: '↓', ArrowUp: '↑', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Space: 'Space',
};

/**
 * Whether `key` is held with Ctrl, Cmd, Alt or Meta: a shortcut, not a key that does its own work
 * where it applies (Tab, Shift+Tab, Shift+Enter).
 */
export function hasModifier(key: string): boolean {
  return key.split('-').slice(0, -1).some((part) => part !== 'Shift' && part in MODIFIERS);
}

/** `key`, a keymap's name, written for the platform: `Ctrl+Shift+Z` or `⌘⇧Z`. */
export function formatKey(key: string, apple: boolean = applePlatform): string {
  const parts = key.split('-');
  const last = parts.pop() ?? '';
  const name = KEY_NAMES[last] ?? (last.length === 1 ? last.toUpperCase() : last);
  if (apple) return parts.map((p) => MAC_MODIFIERS[p] ?? p).join('') + name;
  return [...parts.map((p) => MODIFIERS[p] ?? p), name].join('+');
}
