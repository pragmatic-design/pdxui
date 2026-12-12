// ── Find and replace (#1864) ──────────────────────────────────────
// The search runs over the model, not the DOM: a word split between a bold and a plain run is one
// match, and a match never crosses from one block into the next. Inside a block an inline atom (a
// mention, a variable) and a line break stand for one character that matches nothing, so a match
// does not run through them either.
//
// The panel is a lazy chunk (view/find-panel.ts): this extension carries only the search, the two
// replace commands, and the shortcuts that open the panel while the focus is in the editor.

import type { DocNode, Mark, Pos } from '../model/types.js';
import { shortcut, type CommandFn, type EditorStateRef, type Extension } from '../state/plugin.js';
import { applePlatform, keyString } from '../view/keys.js';
import { createText, isInlineNode, isText, nodeSize } from '../model/node.js';
import { createSelection } from '../model/selection.js';
import { createTransaction, type EditorTransaction } from '../state/state.js';

export interface FindOptions {
  /** Upper and lower case differ. Off by default. */
  readonly matchCase?: boolean;
  /** A match is a whole word: no letter, digit or underscore just before or after it. */
  readonly wholeWord?: boolean;
}

/** A match: the model positions of its first character and just past its last. */
export interface FindMatch {
  readonly from: Pos;
  readonly to: Pos;
}

/** What an inline leaf counts as in a block's text: one character that no query contains. */
const LEAF = '￼';

/** Every match of `query` in `doc`, in document order. An empty query matches nothing. */
export function findMatches(doc: DocNode, query: string, options: FindOptions = {}): FindMatch[] {
  if (!query) return [];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const source = options.wholeWord ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])` : escaped;
  const pattern = new RegExp(source, options.matchCase ? 'gu' : 'giu');
  const matches: FindMatch[] = [];
  forEachTextblock(doc, (text, start) => {
    pattern.lastIndex = 0;
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      matches.push({ from: start + m.index, to: start + m.index + m[0].length });
    }
  });
  return matches;
}

/**
 * Call `visit` with the text of each block that holds inline content, and the position its content
 * starts at. A text character is one position and an inline leaf is one, so an index into the text
 * is an offset from that start.
 */
function forEachTextblock(doc: DocNode, visit: (text: string, start: Pos) => void): void {
  const walk = (node: DocNode, contentStart: Pos): void => {
    // A block with no inline content (an empty paragraph) has nothing to find, so it needs no text.
    if (node.content.some((c) => isText(c) || isInlineNode(c))) {
      visit(node.content.map((c) => (isText(c) ? c.text! : LEAF)).join(''), contentStart);
      return;
    }
    let offset = contentStart;
    for (const child of node.content) {
      if (child.content.length) walk(child, offset + 1);
      offset += nodeSize(child);
    }
  };
  walk(doc, 0);
}

/** The marks of the text character at `pos` (the one that starts there); none outside text. */
function marksAt(doc: DocNode, pos: Pos): readonly Mark[] {
  let node = doc;
  let start = 0;
  for (;;) {
    let offset = start;
    let next: DocNode | null = null;
    for (const child of node.content) {
      const size = nodeSize(child);
      if (pos >= offset && pos < offset + size) {
        if (isText(child)) return child.marks;
        next = child;
        start = offset + 1;
        break;
      }
      offset += size;
    }
    if (!next || next.content.length === 0) return [];
    node = next;
  }
}

/** Replace one match by `text`, which takes the marks of the first character it replaces. */
export function replaceMatch(match: FindMatch, text: string): CommandFn {
  return replaceAll([match], text);
}

/**
 * Replace every match by `text` in one transaction, so one undo gives them all back. Each replacement
 * takes the marks of the first character it replaces. The matches are those of the current document,
 * in document order, as `findMatches` returns them.
 */
export function replaceAll(matches: readonly FindMatch[], text: string): CommandFn {
  return (state, dispatch) => {
    if (matches.length === 0) return false;
    if (dispatch) dispatch(replaceTransaction(state, matches, text));
    return true;
  };
}

/** The transaction `replaceAll` dispatches: every match replaced, the first replacement selected. */
export function replaceTransaction(state: EditorStateRef, matches: readonly FindMatch[], text: string): EditorTransaction {
  const tr = createTransaction(state);
  // From the last to the first: an edit never moves the positions of the matches before it.
  for (let i = matches.length - 1; i >= 0; i--) {
    const { from, to } = matches[i];
    tr.replaceWith(from, to, text ? [createText(text, marksAt(tr.doc, from))] : []);
  }
  if (matches.length) tr.setSelection(createSelection(matches[0].from, matches[0].from + text.length));
  // A step of its own in the history, even right after typing: one undo is exactly this replace.
  tr.setMeta('historyStep', true);
  return tr;
}

/** What an open find panel runs when the document changes under it, per editing element. */
const updateListeners = new WeakMap<HTMLElement, () => void>();

/** Run `listener` after each change of the document of the editor `element`; returns the stop. */
export function onFindUpdate(element: HTMLElement, listener: () => void): () => void {
  updateListeners.set(element, listener);
  return () => {
    if (updateListeners.get(element) === listener) updateListeners.delete(element);
  };
}

/**
 * The panel each key opens: `find` for Ctrl+F (Cmd+F), `replace` for Ctrl+H on Windows and Linux and
 * Cmd+Option+F on macOS, where Cmd+H hides the app. Ctrl+Shift+H stays the highlight. The editor's
 * keymap binds these, and the open panel reads its own keys from the same table.
 */
const FIND_KEYS: Readonly<Record<string, 'find' | 'replace'>> = applePlatform
  ? { 'Mod-f': 'find', 'Mod-Alt-f': 'replace' }
  : { 'Mod-f': 'find', 'Mod-h': 'replace' };

/** The panel a key press opens, or null for any other key. */
export function findShortcut(e: KeyboardEvent): 'find' | 'replace' | null {
  return FIND_KEYS[keyString(e)] ?? null;
}

export const FindReplace: Extension = {
  name: 'findReplace',
  // The panel opens at the editor the binding belongs to; a keymap entry, so the shortcuts dialog
  // lists it (#1871).
  keymap: (ctx) => Object.fromEntries(Object.entries(FIND_KEYS).map(([key, mode]) => [
    key,
    shortcut(mode === 'find' ? 'find' : 'findReplace', 'editing', (_state, dispatch) => {
      const element = ctx.getEditorElement();
      if (!element) return false;
      if (dispatch) void import('../view/find-panel.js').then(({ openFindPanel }) => openFindPanel(element, mode));
      return true;
    }),
  ])),
  // A change of the document only: the panel's own selection changes must not search again.
  onUpdate: (ctx, prevState) => {
    const element = ctx.getEditorElement();
    if (element && ctx.getState().doc !== prevState.doc) updateListeners.get(element)?.();
  },
};
