// ── Symbol panel ──────────────────────────────────────────────────
// The toolbar's insertSymbol button (#1866): special characters and emoji, inserted at the caret as
// text. A popover at the selection, like the link and image ones: a search field, two tabs (Symbols,
// then Emoji), and a grid of buttons per group, each named by its character's name. The grid is one tab
// stop: the arrows move in it, Enter inserts and closes, Escape closes and puts the caret back.
//
// The characters picked last come first, at most sixteen, for as long as the page lives: nothing is
// stored. The emoji are loaded the first time their tab opens, so an editor whose panel never shows
// them does not load them.

import { uiString, uiAttr, uiText, format } from '../../shared/i18n';
import '../rich-text-strings';
import { createTransaction } from '../state/state.js';
import { SYMBOL_GROUPS, matchesQuery, type SymbolEntry, type SymbolGroup } from '../symbols.js';
import { openEditorPopover, popoverTabs, popoverTitle, type EditorHandle } from './editor-popover.js';
// The search field is a .pdx-input: its sheet comes with the module that writes the class.
import '@pdxui/design/surfaces/inputs.css';

const str = (key: string) => (): string => uiString('rich-text', key);
const RECENT_MAX = 16;

/** The characters picked last, the latest first. One list for the page: every editor shares it. */
const recent: SymbolEntry[] = [];

function remember(entry: SymbolEntry): void {
  const at = recent.findIndex((e) => e.char === entry.char);
  if (at >= 0) recent.splice(at, 1);
  recent.unshift(entry);
  recent.length = Math.min(recent.length, RECENT_MAX);
}

let sectionIds = 0;

/**
 * A group's heading and its grid of character buttons. Divs, not a section and an h3: in light DOM a
 * page's own unlayered `section { padding }` or `h3 { margin }` beats the design system's layered
 * rules and pushes the grid about. The grid is the group, named by the heading.
 */
function section(label: () => string, entries: readonly SymbolEntry[], className = ''): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `pdx-rt-symbol-section ${className}`.trim();
  const heading = document.createElement('div');
  heading.className = 'pdx-rt-symbol-heading';
  heading.id = `pdx-rt-symbol-heading-${++sectionIds}`;
  uiText(heading, label);
  const grid = document.createElement('div');
  grid.className = 'pdx-rt-symbol-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-labelledby', heading.id);
  for (const entry of entries) grid.append(symbolButton(entry));
  wrap.append(heading, grid);
  return wrap;
}

/** Each button keeps the entry it inserts. */
const entryOf = new WeakMap<HTMLButtonElement, SymbolEntry>();

function symbolButton(entry: SymbolEntry): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pdx-rt-symbol';
  button.tabIndex = -1;
  button.textContent = entry.char;
  uiAttr(button, 'aria-label', entry.name);
  uiAttr(button, 'title', entry.name);
  entryOf.set(button, entry);
  return button;
}

/** The emoji of the generated module as entries: their English name, not translated (owner, 2026-12-11). */
function emojiGroups(data: readonly (readonly [string, readonly string[]])[]): SymbolGroup[] {
  return data.map(([label, entries]) => ({
    label,
    symbols: entries.map((e) => {
      const space = e.indexOf(' ');
      const name = e.slice(space + 1);
      return { char: e.slice(0, space), name: () => name };
    }),
  }));
}

/** The buttons of `panel` a search leaves on screen, in their order. */
function shownButtons(panel: HTMLElement): HTMLButtonElement[] {
  return Array.from(panel.querySelectorAll<HTMLButtonElement>('.pdx-rt-symbol'))
    .filter((b) => !b.hidden && !b.closest<HTMLElement>('.pdx-rt-symbol-section')?.hidden);
}

/** Make `target` the grid's one tab stop. */
function rove(panel: HTMLElement, target: HTMLButtonElement | undefined): void {
  for (const b of panel.querySelectorAll<HTMLButtonElement>('.pdx-rt-symbol')) b.tabIndex = b === target ? 0 : -1;
}

/** The button below or above `from`: the nearest by its middle, in the next row that has one. */
function vertical(buttons: HTMLButtonElement[], from: HTMLButtonElement, down: boolean): HTMLButtonElement | undefined {
  const box = from.getBoundingClientRect();
  const middle = box.left + box.width / 2;
  const rows = buttons.filter((b) => {
    const r = b.getBoundingClientRect();
    return down ? r.top > box.top + box.height / 2 : r.bottom < box.bottom - box.height / 2;
  });
  if (rows.length === 0) return undefined;
  const edge = down ? Math.min(...rows.map((b) => b.getBoundingClientRect().top)) : Math.max(...rows.map((b) => b.getBoundingClientRect().top));
  const row = rows.filter((b) => b.getBoundingClientRect().top === edge);
  return row.reduce((best, b) => {
    const r = b.getBoundingClientRect();
    const br = best.getBoundingClientRect();
    return Math.abs(r.left + r.width / 2 - middle) < Math.abs(br.left + br.width / 2 - middle) ? b : best;
  });
}

/** Open the symbol panel at the editor's selection. */
export function openSymbolPanel(editor: EditorHandle, onClose?: () => void): void {
  openEditorPopover(editor, {
    className: 'pdx-rt-symbol-popover',
    onClose,
    build(content, close) {
      const insert = (entry: SymbolEntry): void => {
        remember(entry);
        // At the caret, with the marks there (or the pending ones); over a selection, in its place.
        editor.dispatch(createTransaction(editor.state).insertText(entry.char));
        close(editor.state.selection);
      };

      const search = document.createElement('input');
      search.type = 'search';
      search.name = 'symbolSearch';
      search.className = 'pdx-input pdx-input-sm pdx-rt-symbol-search';
      search.autocomplete = 'off';
      uiAttr(search, 'aria-label', str('symbolSearch'));
      uiAttr(search, 'placeholder', str('symbolSearch'));

      const status = document.createElement('p');
      status.className = 'pdx-rt-symbol-status';
      status.setAttribute('role', 'status');

      let active: HTMLElement | null = null;
      let loading = false;

      /** Hide what the search does not match, say how many are left, and put the tab stop on the first. */
      const filter = (): void => {
        if (!active) return;
        const query = search.value.trim();
        for (const sec of active.querySelectorAll<HTMLElement>('.pdx-rt-symbol-section')) {
          if (sec.classList.contains('pdx-rt-symbol-recent')) { sec.hidden = query !== ''; continue; }
          let any = false;
          for (const b of sec.querySelectorAll<HTMLButtonElement>('.pdx-rt-symbol')) {
            b.hidden = !matchesQuery(b.getAttribute('aria-label') ?? '', query);
            any ||= !b.hidden;
          }
          sec.hidden = !any;
        }
        const shown = shownButtons(active);
        rove(active, shown[0]);
        status.textContent = loading ? uiString('rich-text', 'emojiLoading')
          : query === '' ? ''
            : shown.length === 0 ? uiString('rich-text', 'noResults')
              : format(uiString('rich-text', 'symbolResults'), { n: shown.length });
      };

      /** Fill a tab's panel: the recent characters, then each group. */
      const fill = (panel: HTMLElement, groups: readonly SymbolGroup[]): void => {
        if (recent.length > 0) panel.append(section(str('recentSymbols'), recent.slice(), 'pdx-rt-symbol-recent'));
        for (const group of groups) panel.append(section(str(group.label), group.symbols));
      };

      const tabs = popoverTabs([
        { label: str('symbolsTab'), render: (panel) => fill(panel, SYMBOL_GROUPS) },
        {
          label: str('emojiTab'),
          render: (panel) => {
            loading = true;
            void import('../emoji/emoji-data.generated.js').then(({ EMOJI_GROUPS }) => {
              loading = false;
              fill(panel, emojiGroups(EMOJI_GROUPS));
              if (active === panel) filter();
            });
          },
        },
      ], (_index, panel) => {
        active = panel;
        filter();
      });

      search.addEventListener('input', filter);
      search.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' || !active) return;
        const first = shownButtons(active).find((b) => b.tabIndex === 0);
        if (!first) return;
        e.preventDefault();
        first.focus();
      });

      content.addEventListener('click', (e) => {
        const button = (e.target as Element).closest<HTMLButtonElement>('.pdx-rt-symbol');
        const entry = button && entryOf.get(button);
        if (entry) insert(entry);
      });
      content.addEventListener('keydown', (e) => {
        const from = (e.target as Element).closest<HTMLButtonElement>('.pdx-rt-symbol');
        if (!from || !active) return;
        const buttons = shownButtons(active);
        const at = buttons.indexOf(from);
        // In a right-to-left editor the next button is to the left.
        const rtl = getComputedStyle(content).direction === 'rtl';
        let next: HTMLButtonElement | undefined;
        switch (e.key) {
          case 'ArrowRight': next = buttons[Math.min(at + (rtl ? -1 : 1), buttons.length - 1)] ?? buttons[0]; break;
          case 'ArrowLeft': next = buttons[Math.max(at + (rtl ? 1 : -1), 0)] ?? buttons[0]; break;
          case 'ArrowDown': next = vertical(buttons, from, true); break;
          case 'ArrowUp': next = vertical(buttons, from, false); break;
          case 'Home': next = buttons[0]; break;
          case 'End': next = buttons[buttons.length - 1]; break;
          case 'Enter': case ' ': {
            // Handled here, not left to the button's activation: the panel closes on it either way.
            e.preventDefault();
            const entry = entryOf.get(from);
            if (entry) insert(entry);
            return;
          }
          default: return;
        }
        e.preventDefault();
        if (!next) return;
        rove(active, next);
        next.focus();
      });

      content.append(popoverTitle(str('insertSymbol')), search, tabs, status);
      return search;
    },
  });
}
