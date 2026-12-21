// ── «Start at…» ───────────────────────────────────────────────────
// The number a numbered list starts from (#1856), asked for in a popover at the selection, as the link
// popover asks for an address: a whole number from 1, Enter applies, Escape cancels.

import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import { listAt, setListStart } from '../commands/list-style.js';
import { openEditorPopover, popoverField, popoverTitle, popoverButton, type EditorHandle } from './editor-popover.js';

const str = (key: string) => (): string => uiString('rich-text', key);

/** Open the popover of the start number of the numbered list at the caret; nothing outside one. */
export function openListStartPopover(editor: EditorHandle, onClose?: () => void): void {
  const list = listAt(editor.state);
  if (list?.type !== 'orderedList') return;

  openEditorPopover(editor, {
    className: 'pdx-rt-list-start-popover',
    onClose,
    build(content, close) {
      const form = document.createElement('form');
      form.className = 'pdx-rt-list-start-form';
      form.noValidate = true;

      const start = popoverField('start', str('listStartNumber'), 'number');
      start.input.min = '1';
      start.input.step = '1';
      start.input.value = String(list.attrs.start ?? 1);

      const actions = document.createElement('div');
      actions.className = 'pdx-rt-popover-actions';
      const cancel = popoverButton('pdx-rt-popover-cancel', str('cancel'));
      cancel.addEventListener('click', () => close());
      actions.append(popoverButton('pdx-rt-popover-apply', str('apply'), 'submit'), cancel);

      start.input.addEventListener('input', () => start.refuse(null));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const value = Number(start.input.value);
        if (!setListStart(value)(editor.state)) {
          start.refuse(uiString('rich-text', 'listStartInvalid'));
          start.input.focus();
          return;
        }
        setListStart(value)(editor.state, (tr) => editor.dispatch(tr));
        close(editor.state.selection);
      });

      form.append(popoverTitle(str('listStartAt')), start.row, actions);
      content.append(form);
      return start.input;
    },
  });
}
