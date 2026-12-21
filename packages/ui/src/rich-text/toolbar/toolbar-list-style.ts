// ── A list's style in the toolbar ─────────────────────────────────
// The list menu (#1856) ends, with the caret in a bullet or numbered list, with the styles of that list,
// the current one checked, and for a numbered list «Start at…». The `listStyle` button opens the same
// styles on their own, and is unavailable outside a list.

import type { EditorView } from '../view/view.js';
import type { EditorState, EditorTransaction } from '../state/state.js';
import type { CommandFn } from '../state/plugin.js';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import type { GridMenuItem } from '../../data-grid/grid-menu';
import { LIST_STYLES, listStyleOf } from '../model/list-style.js';
import { listAt, setListStyle } from '../commands/list-style.js';

/**
 * The numbering styles are named by what they draw, the same in every language; the bullets by their
 * shape, which an app translates.
 */
const NUMBERING: Readonly<Record<string, string>> = {
  decimal: '1, 2, 3', 'lower-alpha': 'a, b, c', 'upper-alpha': 'A, B, C', 'lower-roman': 'i, ii, iii', 'upper-roman': 'I, II, III',
};
const BULLET_KEYS: Readonly<Record<string, string>> = { disc: 'listDisc', circle: 'listCircle', square: 'listSquare' };

/** The menu items of the list at the caret's style, and «Start at…» for a numbered one; none outside a list. */
export function listStyleMenuItems(view: EditorView): GridMenuItem[] {
  const list = listAt(view.state);
  if (!list) return [];
  const current = listStyleOf(list.type, list.attrs);
  const run = (command: CommandFn): void => {
    command(view.state, (tr) => view.dispatch(tr as EditorTransaction));
    view.focus();
  };
  const items: GridMenuItem[] = (LIST_STYLES[list.type] ?? []).map((style) => ({
    label: NUMBERING[style] ?? uiString('rich-text', BULLET_KEYS[style]),
    checked: style === current,
    select: () => run(setListStyle(style)),
  }));
  if (list.type === 'orderedList') {
    items.push({
      label: uiString('rich-text', 'listStartAt'),
      // The popover is loaded when it is asked for, as the link popover is.
      select: () => { void import('../view/list-start-popover.js').then(({ openListStartPopover }) => openListStartPopover(view)); },
    });
  }
  return items;
}

/** The `listStyle` button is unavailable outside a bullet or numbered list. */
export function updateListStyleButton(btn: HTMLElement, state: EditorState): void {
  const disabled = listAt(state) === null;
  btn.classList.toggle('pdx-rt-disabled', disabled);
  if (disabled) btn.setAttribute('aria-disabled', 'true');
  else btn.removeAttribute('aria-disabled');
}
