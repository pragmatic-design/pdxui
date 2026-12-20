// ── Paste as plain text (#1849) ───────────────────────────────────
// Ctrl/Cmd+Shift+V pastes the next paste as plain text. The browser dispatches the paste itself for the
// shortcut, so the binding only marks the editing element for the coming paste, and declines: the key
// keeps its default and the paste follows. A keymap entry, so the shortcuts dialog lists it and the
// `pasteText` toolbar item's tooltip names it (#1871).

import { shortcut, type Extension } from '../state/plugin.js';
import { markPlainPaste } from '../view/plain-paste-flag.js';

export const PastePlain: Extension = {
  name: 'pastePlain',
  keymap: (ctx) => ({
    'Mod-Shift-v': shortcut('pasteText', 'editing', (_state, dispatch) => {
      const element = ctx.getEditorElement();
      if (dispatch && element) markPlainPaste(element);
      return false;
    }),
  }),
};
