// ── Keyboard shortcuts help (#1871) ───────────────────────────────
// Alt+0 in the text, and the `shortcuts` toolbar item (the command `showShortcuts`), open a dialog of
// the editor's shortcuts, built from its keymap when it opens. Alt+0 is the key the accessibility help
// of other editors opens with. The dialog is a chunk loaded the first time it opens.

import { shortcut, type CommandFn, type Extension, type ExtensionContext } from '../state/plugin.js';

/** Opens the dialog of the editor the context belongs to; can run whenever the editor has an element. */
function showShortcuts(ctx: ExtensionContext): CommandFn {
  return (_state, dispatch) => {
    const element = ctx.getEditorElement();
    if (!element) return false;
    if (dispatch) void import('../view/shortcuts-dialog.js').then(({ openShortcutsDialog }) => openShortcutsDialog(element));
    return true;
  };
}

/** The dialog's command and key. The editor adds it to every configuration, as it does its references. */
export const ShortcutsHelp: Extension = {
  name: 'shortcutsHelp',
  commands: (ctx) => ({ showShortcuts: showShortcuts(ctx) }),
  keymap: (ctx) => ({ 'Alt-0': shortcut('shortcuts', 'editing', showShortcuts(ctx)) }),
};
