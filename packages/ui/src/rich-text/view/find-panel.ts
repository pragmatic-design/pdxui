// ── Find panel (#1864) ────────────────────────────────────────────
// A bar at the top of the editing area, inside its frame: the search field, the count, previous and
// next, match case and whole word; in replace mode a second row with the replacement, Replace and
// Replace all. A read-only editor has no replace mode.
//
// The matches are drawn with the CSS Custom Highlight API, every match under `pdx-rt-find` and the
// current one under `pdx-rt-find-current`, so the document is not touched to show them. Where the
// API is missing the current match is only counted and scrolled to: it cannot be the editor's
// selection instead, because a selection written in the editor takes the focus from the search field,
// and the field taking it back drops that selection (measured in Chromium).
//
// Escape closes the panel and gives the editor back its focus and the selection it had when the
// panel opened.

import type { Selection } from '../model/types.js';
import { createTransaction } from '../state/state.js';
import { editorViewOf, type EditorView } from './view.js';
import { findMatches, findShortcut, onFindUpdate, replaceTransaction, type FindMatch } from '../extensions/find-replace.js';
import { format, uiAttr, uiString, uiText } from '../../shared/i18n';
import '../rich-text-strings';
import { defineIcons } from '../../icon/icon-map';
import iconChevronUp from '../../icon/pragmatic/chevron-up';
import iconChevronDown from '../../icon/pragmatic/chevron-down';
import iconChevronRight from '../../icon/pragmatic/chevron-right';
import iconX from '../../icon/pragmatic/x';
import '@pdxui/design/surfaces/inputs.css';
import '@pdxui/design/surfaces/buttons.css';

export type FindMode = 'find' | 'replace';

interface FindPanel {
  readonly root: HTMLElement;
  /** Called once when the panel closes: whoever opened it (a shortcut, the toolbar button) and asked. */
  readonly onClose: Set<() => void>;
  open(mode: FindMode): void;
}

const panels = new WeakMap<EditorView, FindPanel>();
/** The ranges each open panel draws: the page has one highlight registry, shared by every editor. */
const drawn = new Map<FindPanel, { all: Range[]; current: Range | null }>();

const str = (key: string) => () => uiString('rich-text', key);

/**
 * Open the find panel of the editor whose editing element is `target`, or of the view `target`; in
 * `replace` mode its replace row is open too. An open panel takes the focus back into its field.
 */
export function openFindPanel(target: HTMLElement | EditorView, mode: FindMode, onClose?: () => void): void {
  const view = target instanceof HTMLElement ? editorViewOf(target) : target;
  if (!view) return;
  let panel = panels.get(view);
  if (!panel || !panel.root.isConnected) {
    panel = createPanel(view, () => panels.delete(view));
    panels.set(view, panel);
  }
  if (onClose) panel.onClose.add(onClose);
  panel.open(mode);
}

function iconButton(action: string, icon: string, label: () => string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pdx-rt-find-btn';
  button.dataset.action = action;
  uiAttr(button, 'aria-label', label);
  uiAttr(button, 'title', label);
  const glyph = document.createElement('pdx-icon');
  glyph.setAttribute('name', icon);
  glyph.setAttribute('size', '16');
  button.appendChild(glyph);
  return button;
}

function toggleButton(action: string, label: () => string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pdx-rt-find-btn pdx-rt-find-toggle';
  button.dataset.action = action;
  button.setAttribute('aria-pressed', 'false');
  uiAttr(button, 'aria-label', label);
  uiAttr(button, 'title', label);
  // Its glyph (Aa, ab) is drawn by the stylesheet with an empty alternative: visible text the name
  // does not contain would contradict it for speech input (WCAG 2.5.3).
  return button;
}

function textButton(action: string, label: () => string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pdx-ghost pdx-rt-find-action';
  button.setAttribute('size', 'sm');
  button.dataset.action = action;
  uiText(button, label);
  return button;
}

function field(name: string, label: () => string): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'text';
  input.name = name;
  input.className = 'pdx-input pdx-input-sm pdx-rt-find-field';
  input.autocomplete = 'off';
  input.spellcheck = false;
  uiAttr(input, 'aria-label', label);
  uiAttr(input, 'placeholder', label);
  return input;
}

function createPanel(view: EditorView, onClosed: () => void): FindPanel {
  defineIcons({ 'chevron-up': iconChevronUp, 'chevron-down': iconChevronDown, 'chevron-right': iconChevronRight, x: iconX });
  const editable = view.contentDOM.getAttribute('contenteditable') === 'true';

  const root = document.createElement('div');
  root.className = 'pdx-rt-find';
  root.setAttribute('role', 'search');
  uiAttr(root, 'aria-label', str('findReplace'));

  const findRow = document.createElement('div');
  findRow.className = 'pdx-rt-find-row';
  const query = field('find', str('find'));
  const count = document.createElement('span');
  count.className = 'pdx-rt-find-count';
  count.setAttribute('role', 'status');
  const matchCase = toggleButton('matchCase', str('matchCase'));
  const wholeWord = toggleButton('wholeWord', str('wholeWord'));
  const previous = iconButton('previous', 'chevron-up', str('findPrevious'));
  const next = iconButton('next', 'chevron-down', str('findNext'));
  const close = iconButton('close', 'x', str('closeFind'));

  const replaceRow = document.createElement('div');
  replaceRow.className = 'pdx-rt-find-row';
  replaceRow.hidden = true;
  const replacement = field('replace', str('replaceWith'));
  const replaceOne = textButton('replace', str('replace'));
  const replaceEvery = textButton('replaceAll', str('replaceAll'));
  replaceRow.append(replacement, replaceOne, replaceEvery);

  let toggleReplace: HTMLButtonElement | null = null;
  if (editable) {
    toggleReplace = iconButton('toggleReplace', 'chevron-right', str('toggleReplace'));
    toggleReplace.setAttribute('aria-expanded', 'false');
    findRow.append(toggleReplace);
  }
  findRow.append(query, count, matchCase, wholeWord, previous, next, close);
  root.append(findRow);
  if (editable) root.append(replaceRow);
  view.dom.insertBefore(root, view.dom.firstChild);

  const saved: Selection = view.state.selection;
  const savedDoc = view.state.doc;
  let matches: FindMatch[] = [];
  let index = -1;
  const self: FindPanel = { root, onClose: new Set(), open };

  const pressed = (b: HTMLButtonElement): boolean => b.getAttribute('aria-pressed') === 'true';
  const options = () => ({ matchCase: pressed(matchCase), wholeWord: pressed(wholeWord) });

  const countText = (): string => {
    if (!query.value) return '';
    if (matches.length === 0) return uiString('rich-text', 'noResults');
    return format(uiString('rich-text', 'findCount'), { current: index + 1, total: matches.length });
  };

  /** Search again, and make current the first match at or after `from`. */
  function search(from: number): void {
    matches = findMatches(view.state.doc, query.value, options());
    const at = matches.findIndex((m) => m.from >= from);
    index = matches.length === 0 ? -1 : at < 0 ? 0 : at;
    show();
  }

  function show(): void {
    uiText(count, countText);
    const nothing = matches.length === 0;
    previous.disabled = nothing;
    next.disabled = nothing;
    replaceOne.disabled = nothing;
    replaceEvery.disabled = nothing;
    draw();
  }

  function draw(): void {
    const all = matches.map((m) => view.domRange(m.from, m.to)).filter((r): r is Range => r !== null);
    const current = index >= 0 ? view.domRange(matches[index].from, matches[index].to) : null;
    drawn.set(self, { all, current });
    paint();
    if (current) reveal(view, root, current);
  }

  function move(step: 1 | -1): void {
    if (matches.length === 0) return;
    index = (index + step + matches.length) % matches.length;
    show();
  }

  function replaceCurrent(): void {
    if (index < 0) return;
    const m = matches[index];
    const text = replacement.value;
    keepFocus(() => {
      view.dispatch(replaceTransaction(view.state, [m], text));
      search(m.from + text.length);
    });
  }

  function replaceEveryMatch(): void {
    keepFocus(() => {
      if (matches.length) view.dispatch(replaceTransaction(view.state, matches, replacement.value));
      search(0);
    });
  }

  /**
   * Run an edit with the focus kept in the panel. The view writes the new selection into the editor,
   * which takes the focus there; and a button the edit disables (Replace all leaves nothing to find)
   * cannot hold it, so the field of its row takes it, inside the panel and its Escape.
   */
  function keepFocus(edit: () => void): void {
    const before = document.activeElement;
    edit();
    if (!(before instanceof HTMLElement) || !root.contains(before) || document.activeElement === before) return;
    if (before instanceof HTMLButtonElement && before.disabled) before.closest('.pdx-rt-find-row')?.querySelector('input')?.focus();
    else before.focus();
  }

  function open(mode: FindMode): void {
    if (mode === 'replace' && editable) setReplace(true);
    if (!query.value) query.value = selectedText(view);
    search(view.state.selection.anchor);
    query.focus();
    query.select();
  }

  function setReplace(on: boolean): void {
    replaceRow.hidden = !on;
    toggleReplace?.setAttribute('aria-expanded', String(on));
  }

  function dismiss(): void {
    stopUpdates();
    drawn.delete(self);
    paint();
    root.remove();
    view.focus();
    // The caret goes back where it was; after a replace those positions may name other text, so
    // the selection is then the one the replace left.
    if (view.state.doc === savedDoc) view.dispatch(createTransaction(view.state).setSelection(saved));
    onClosed();
    for (const fn of self.onClose) fn();
  }

  query.addEventListener('input', () => search(view.state.selection.anchor));
  matchCase.addEventListener('click', () => { matchCase.setAttribute('aria-pressed', String(!pressed(matchCase))); search(0); });
  wholeWord.addEventListener('click', () => { wholeWord.setAttribute('aria-pressed', String(!pressed(wholeWord))); search(0); });
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  close.addEventListener('click', dismiss);
  replaceOne.addEventListener('click', replaceCurrent);
  replaceEvery.addEventListener('click', replaceEveryMatch);
  toggleReplace?.addEventListener('click', () => setReplace(replaceRow.hidden));

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      // Not to an overlay around the editor: Escape here closes the panel, nothing else.
      e.stopPropagation();
      dismiss();
      return;
    }
    const shortcut = findShortcut(e);
    if (shortcut) {
      e.preventDefault();
      open(shortcut);
      return;
    }
    if (e.key !== 'Enter') return;
    if (e.target === query) {
      e.preventDefault();
      move(e.shiftKey ? -1 : 1);
    } else if (e.target === replacement) {
      e.preventDefault();
      replaceCurrent();
    }
  });

  // An edit made while the panel is open (typing in the text, undo) moves the matches: search again
  // from the current one.
  const stopUpdates = onFindUpdate(view.contentDOM, () => {
    if (root.isConnected) search(index >= 0 ? matches[index].from : 0);
  });

  return self;
}

/** The selection's text when it is short and inside one block: what the search starts with. */
function selectedText(view: EditorView): string {
  const { anchor, head } = view.state.selection;
  if (anchor === head) return '';
  const range = view.domRange(Math.min(anchor, head), Math.max(anchor, head));
  const text = range?.toString() ?? '';
  return text.length <= 200 && !/[\n\r]/.test(text) ? text : '';
}

function highlightsSupported(): boolean {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
}

/** Draw every open panel's matches into the page's two highlights. */
function paint(): void {
  if (!highlightsSupported()) return;
  const all: Range[] = [];
  const current: Range[] = [];
  for (const d of drawn.values()) {
    all.push(...d.all);
    if (d.current) current.push(d.current);
  }
  if (all.length) CSS.highlights.set('pdx-rt-find', new Highlight(...all));
  else CSS.highlights.delete('pdx-rt-find');
  if (current.length) {
    // Above the other matches whatever order the two were registered in: the current one is in both.
    const highlight = new Highlight(...current);
    highlight.priority = 1;
    CSS.highlights.set('pdx-rt-find-current', highlight);
  }
  else CSS.highlights.delete('pdx-rt-find-current');
}

/**
 * Scroll the current match into the visible part of the editing area, below the panel, which stays
 * at its top; then into the page's view, when the editor itself is out of it.
 */
function reveal(view: EditorView, panel: HTMLElement, range: Range): void {
  const rect = range.getBoundingClientRect();
  if (rect.height === 0) return;
  const box = view.dom.getBoundingClientRect();
  const top = box.top + panel.offsetHeight;
  if (rect.top < top) view.dom.scrollTop -= top - rect.top + 8;
  else if (rect.bottom > box.bottom) view.dom.scrollTop += rect.bottom - box.bottom + 8;
  const after = range.getBoundingClientRect();
  if (after.top < 0 || after.bottom > window.innerHeight) {
    range.startContainer.parentElement?.scrollIntoView({ block: 'nearest' });
  }
}
