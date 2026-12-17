// ── Link popover ──────────────────────────────────────────────────
// Ctrl+K and the toolbar's link button (#1697): the address, the text it covers, and whether it opens
// in a new tab. In a link it opens pre-filled, to change or remove that link; elsewhere it makes one of
// the selection, or of new text at a caret. Enter applies, Escape cancels.

import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import { applyLink, removeLink, linkAt, textBetween, safeLinkHref } from '../commands/link.js';
import { selFrom, selTo } from '../model/selection.js';
import { openEditorPopover, popoverField, popoverTitle, popoverButton, type EditorHandle } from './editor-popover.js';
import { editorViewOf } from './view.js';

const str = (key: string) => (): string => uiString('rich-text', key);

/** Ctrl+K (#1697): the link popover of the editor whose editing element is `element`, while it lives. */
export function openLinkPopoverAt(element: HTMLElement): void {
  const view = editorViewOf(element);
  if (view) openLinkPopover(view);
}

/** Open the link popover on the editor's selection. */
export function openLinkPopover(editor: EditorHandle, onClose?: () => void): void {
  const state = editor.state;
  const existing = linkAt(state);
  const from = existing?.from ?? selFrom(state.selection);
  const to = existing?.to ?? selTo(state.selection);

  openEditorPopover(editor, {
    className: 'pdx-rt-link-popover',
    onClose,
    build(content, close) {
      const form = document.createElement('form');
      form.className = 'pdx-rt-link-form';
      form.noValidate = true;

      const href = popoverField('href', str('linkUrl'), 'url');
      href.input.value = existing?.href ?? '';
      const text = popoverField('text', str('linkText'));
      text.input.value = existing?.text ?? textBetween(state, from, to);
      const newTab = popoverField('newTab', str('linkNewTab'), 'checkbox');
      newTab.input.checked = existing?.target === '_blank';

      const actions = document.createElement('div');
      actions.className = 'pdx-rt-popover-actions';
      actions.append(popoverButton('pdx-rt-popover-apply', str('apply'), 'submit'));
      if (existing) {
        const remove = popoverButton('pdx-rt-link-remove', str('removeLink'));
        remove.addEventListener('click', () => {
          removeLink(from, to)(editor.state, (tr) => editor.dispatch(tr));
          close(editor.state.selection);
        });
        actions.append(remove);
      }
      const cancel = popoverButton('pdx-rt-popover-cancel', str('cancel'));
      cancel.addEventListener('click', () => close());
      actions.append(cancel);

      href.input.addEventListener('input', () => href.refuse(null));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!safeLinkHref(href.input.value)) {
          href.refuse(uiString('rich-text', 'invalidUrl'));
          href.input.focus();
          return;
        }
        applyLink(from, to, { href: href.input.value, text: text.input.value, newTab: newTab.input.checked })(
          editor.state, (tr) => editor.dispatch(tr));
        close(editor.state.selection);
      });

      form.append(popoverTitle(str('link')), href.row, text.row, newTab.row, actions);
      content.append(form);
      return href.input;
    },
  });
}
