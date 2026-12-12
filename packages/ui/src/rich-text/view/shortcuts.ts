// ── Shortcuts ─────────────────────────────────────────────────────
// What the editor's keymap says it does (#1871), read from the labels its extensions gave their
// bindings (`shortcut()` in state/plugin.ts): the rows of the shortcuts dialog, and the shortcut a
// toolbar button names. Nothing here is a list of keys: an extension added or removed changes both.

import { shortcutLabels, type Keymap, type ShortcutGroup } from '../state/plugin.js';
import { formatKey, hasModifier } from './keys.js';

/** The dialog's groups, in its order. */
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = ['text', 'blocks', 'lists', 'editing'];

/** One row of the dialog: a `rich-text` string key, its group, and the keys that do it, in keymap order. */
export interface ShortcutRow {
  readonly label: string;
  readonly group: ShortcutGroup;
  readonly keys: readonly string[];
}

/** The rows of `keymap`, by group and then in the order the keymap declares them. */
export function shortcutRows(keymap: Readonly<Keymap>): ShortcutRow[] {
  const rows = new Map<string, { label: string; group: ShortcutGroup; keys: string[] }>();
  for (const [key, fn] of Object.entries(keymap)) {
    for (const { label, group } of shortcutLabels(fn)) {
      const row = rows.get(label) ?? { label, group, keys: [] };
      row.keys.push(key);
      rows.set(label, row);
    }
  }
  const all = [...rows.values()];
  return SHORTCUT_GROUPS.flatMap((group) => all.filter((row) => row.group === group));
}

/**
 * The shortcut of the action named `label`, written for the platform, or null: the first key held with
 * Ctrl, Cmd, Alt or Meta the keymap binds to it. A key without one (Tab, Shift+Tab, Enter) does its own
 * work where it applies, and on a toolbar button it moves the focus: it is not the button's shortcut.
 */
export function shortcutFor(keymap: Readonly<Keymap>, label: string): string | null {
  for (const [key, fn] of Object.entries(keymap)) {
    if (hasModifier(key) && shortcutLabels(fn).some((l) => l.label === label)) return formatKey(key);
  }
  return null;
}
