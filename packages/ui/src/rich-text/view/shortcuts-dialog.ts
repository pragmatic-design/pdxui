// ── Keyboard shortcuts dialog (#1871) ─────────────────────────────
// The editor's shortcuts in a modal pdx-dialog, by group, each one's name from the `rich-text` strings
// and its keys written for the platform. Built from the editor's keymap as it is when the dialog opens,
// so an extension added or removed changes it. Closing it — Escape, its close button, the backdrop —
// gives the text its focus back at the selection it had, as the editor's popovers do.

import '../../dialog/pdx-dialog.pdx';
import '@pdxui/design/components/kbd.css';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import type { ShortcutGroup } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';
import { formatKey } from './keys.js';
import { SHORTCUT_GROUPS, shortcutRows } from './shortcuts.js';
import { editorViewOf, type EditorView } from './view.js';

/** The `rich-text` string of each group's heading. */
const GROUP_LABELS: Readonly<Record<ShortcutGroup, string>> = {
  text: 'groupText', blocks: 'groupBlocks', lists: 'groupLists', editing: 'groupEditing',
};

/** The dialog open for each editor: a second Alt+0 does not open another. */
const openDialogs = new WeakMap<EditorView, HTMLElement>();

let groupIds = 0;

/** The dialog's content: a heading and a list of names and keys per group with rows. */
function shortcutList(view: EditorView): HTMLElement {
  const rows = shortcutRows(view.state.keymap);
  const list = document.createElement('div');
  list.className = 'pdx-rt-shortcuts';
  for (const group of SHORTCUT_GROUPS) {
    const inGroup = rows.filter((row) => row.group === group);
    if (inGroup.length === 0) continue;
    // A div, not a section: a page's unlayered `section { padding }` beats the library's layered rules,
    // and it spread the groups apart in the dialog. The list is named by the heading.
    const section = document.createElement('div');
    section.className = 'pdx-rt-shortcuts-group';
    const heading = document.createElement('h3');
    heading.id = `pdx-rt-shortcuts-${++groupIds}`;
    heading.textContent = uiString('rich-text', GROUP_LABELS[group]);
    const dl = document.createElement('dl');
    dl.setAttribute('aria-labelledby', heading.id);
    for (const row of inGroup) {
      const item = document.createElement('div');
      item.className = 'pdx-rt-shortcuts-row';
      const dt = document.createElement('dt');
      dt.textContent = uiString('rich-text', row.label);
      const dd = document.createElement('dd');
      row.keys.forEach((key, i) => {
        if (i > 0) dd.append(document.createTextNode(', '));
        const kbd = document.createElement('kbd');
        kbd.className = 'pdx-kbd';
        kbd.textContent = formatKey(key);
        dd.append(kbd);
      });
      item.append(dt, dd);
      dl.append(item);
    }
    section.append(heading, dl);
    list.append(section);
  }
  return list;
}

/** Open the shortcuts dialog of the editor whose editing element is `element`, while it lives. */
export function openShortcutsDialog(element: HTMLElement): void {
  const view = editorViewOf(element);
  if (!view || openDialogs.has(view)) return;
  const saved = view.state.selection;

  const dialog = document.createElement('pdx-dialog') as HTMLElement & { open: boolean };
  dialog.className = 'pdx-rt-shortcuts-dialog';
  dialog.setAttribute('title', uiString('rich-text', 'shortcuts'));
  dialog.append(shortcutList(view));

  let closed = false;
  dialog.addEventListener('open-change', (e) => {
    if ((e as CustomEvent<{ value: boolean }>).detail.value || closed) return;
    closed = true;
    openDialogs.delete(view);
    dialog.remove();
    view.contentDOM.focus();
    view.dispatch(createTransaction(view.state).setSelection(saved));
  });

  openDialogs.set(view, dialog);
  document.body.append(dialog);
  dialog.open = true;
}
