// ── The code-block button's menu ──────────────────────────────────
// The button is the toolbar's plain button: outside a code block it runs `toggleCodeBlock`; inside one
// it opens the menu of the code's language (#1855): Plain text, then every language the editor
// highlights, the current one checked.

import type { EditorView } from '../view/view.js';
import type { EditorState, EditorTransaction } from '../state/state.js';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import { openGridMenu, type GridMenuOptions } from '../../data-grid/grid-menu';
import { SUPPORTED_LANGUAGES, LANGUAGE_NAMES } from '../extensions/code-highlight.js';
import { codeLanguageAt, setCodeLanguage } from '../commands/blocks.js';

/** The menu of the language of the code block at the caret, from `anchor`. */
export function openCodeLanguageMenu(view: EditorView, anchor: HTMLElement, place: GridMenuOptions['place']): void {
  const current = codeLanguageAt(view.state);
  openGridMenu(anchor, ['', ...SUPPORTED_LANGUAGES].map((language) => ({
    label: language ? LANGUAGE_NAMES[language] ?? language : uiString('rich-text', 'plainText'),
    checked: language === current,
    select: () => {
      setCodeLanguage(language)(view.state, (tr) => view.dispatch(tr as EditorTransaction));
      view.focus();
    },
  })), {
    label: uiString('rich-text', 'codeLanguage'),
    radio: true,
    menuClass: 'pdx-menu pdx-rt-menu',
    itemClass: 'pdx-menu-item',
    place,
  });
}

/**
 * The button says it opens a menu only where it does, with the caret in a code block: aria-haspopup,
 * and aria-expanded beside it (the menu keeps that one while it is open). The button reads the same
 * attribute to know whether a press opens the menu or runs the toggle.
 */
export function updateCodeBlockButton(btn: HTMLElement, state: EditorState): void {
  if (codeLanguageAt(state) === null) {
    btn.removeAttribute('aria-haspopup');
    btn.removeAttribute('aria-expanded');
    return;
  }
  btn.setAttribute('aria-haspopup', 'menu');
  if (!btn.hasAttribute('aria-expanded')) btn.setAttribute('aria-expanded', 'false');
}
