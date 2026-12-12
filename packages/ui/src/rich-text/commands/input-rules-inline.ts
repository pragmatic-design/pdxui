// ── Inline input rules ────────────────────────────────────────────
// The inline Markdown shortcuts (#1854): `**bold**`, `__bold__`, `*italic*`, `_italic_`, `code`
// between backticks and `~~strike~~`, each fired by its closing delimiter; and the autolink of a typed
// address, fired by the space or the Enter after it. The view has already inserted the typed
// character when a rule runs: the match spans [from, to] of the document the rule sees.
//
// None fires inside a code block (the view skips them there) or on text in inline code, and each is
// its own undo step that Backspace also reverts (meta `inputRule` with `backspace`).

import { sanitizeUrl } from '@pdxui/core';
import type { InputRule } from '../state/plugin.js';
import type { DocNode, Mark, Pos } from '../model/types.js';
import { isText, nodeSize } from '../model/node.js';
import { createMark } from '../model/mark.js';
import { createSelection } from '../model/selection.js';

// What a delimited run may hold: no delimiter, no inline atom (U+FFFC), and no space at either end,
// so `** not bold**` stays text. Groups: [1] = the text between the delimiters.
const run = (d: string) => `([^${d}\\s\\uFFFC](?:[^${d}\\uFFFC]*[^${d}\\s\\uFFFC])?)`;

/** The inline rules, in the order they are tried: a double delimiter before a single one. */
export function inlineInputRules(): InputRule[] {
  return [
    // Match: **text** — not after a third *, so ***x*** is not taken apart.
    markRule(new RegExp(`(?<!\\*)\\*\\*${run('*')}\\*\\*$`), 2, 'bold'),
    // Match: __text__ — not inside a word, as snake__case.
    markRule(new RegExp(`(?<![_\\p{L}\\p{N}])__${run('_')}__$`, 'u'), 2, 'bold'),
    // Match: ~~text~~
    markRule(new RegExp(`(?<!~)~~${run('~')}~~$`), 2, 'strike'),
    // Match: *text* — not when the opening * follows a letter or a digit, so 2*3*4 stays text.
    markRule(new RegExp(`(?<![*\\p{L}\\p{N}])\\*${run('*')}\\*$`, 'u'), 1, 'italic'),
    // Match: _text_ — not inside a word, so snake_case_name stays text.
    markRule(new RegExp(`(?<![_\\p{L}\\p{N}])_${run('_')}_$`, 'u'), 1, 'italic'),
    // Match: `text` — spaces allowed inside; not after a backtick, so a fence is not code.
    markRule(/(?<!`)`([^`￼]+)`$/, 1, 'code'),
    autolinkRule(),
  ];
}

/** A rule that puts `markType` on the text between two delimiters of `len` characters, and drops them. */
function markRule(pattern: RegExp, len: number, markType: string): InputRule {
  return {
    pattern,
    handler: (state, match, from, to) => {
      const inner = match[1];
      if (!inner || from + 2 * len + inner.length !== to) return null;
      if (rangeHasMark(state.doc, from, to, 'code')) return null;
      // The marks around the shortcut: the text typed next takes these, not the new one.
      const around = marksAt(state.doc, from);
      return (tr) => {
        tr.delete(to - len, to);
        tr.delete(from, from + len);
        tr.addMark(from, to - 2 * len, createMark(markType));
        tr.setSelection(createSelection(to - 2 * len));
        tr.setStoredMarks(around);
        tr.setMeta('inputRule', { backspace: true });
      };
    },
  };
}

// Match: an address after the start, a space or an inline atom — http://, https://, mailto: or a
// www. host — then the space or Enter that ends it. Groups: [1] = the address as typed.
const AUTOLINK = /(?<=^|[\s￼])((?:https?:\/\/|mailto:|www\.)[^\s￼]+)[ \n]$/i;
// What ends a sentence after an address and is not part of it.
const TRAILING = /[.,;:!?'"]+$/;

/** The autolink: a typed address followed by a space or Enter becomes a link to it. */
function autolinkRule(): InputRule {
  return {
    pattern: AUTOLINK,
    enter: 'after',
    handler: (state, match, from) => {
      let address = match[1].replace(TRAILING, '');
      // A closing parenthesis belongs to the address only when it opened one: (see https://x.io)
      if (address.endsWith(')') && !address.includes('(')) address = address.slice(0, -1);
      if (!/^(?:https?:\/\/[^/?#\s]+|mailto:[^\s]+|www\.[^\s.]+\.[^\s]+)/i.test(address)) return null;
      const href = sanitizeUrl(/^www\./i.test(address) ? `https://${address}` : address);
      if (!href) return null;
      const end = from + address.length;
      if (rangeHasMark(state.doc, from, end, 'link') || rangeHasMark(state.doc, from, end, 'code')) return null;
      return (tr) => {
        tr.addMark(from, end, createMark('link', { href }));
        tr.setMeta('inputRule', { backspace: true });
      };
    },
  };
}

/** Call `fn` with every text node of `doc` that overlaps [from, to), and the position it starts at. */
function eachText(doc: DocNode, from: Pos, to: Pos, fn: (node: DocNode, start: Pos) => void): void {
  const walk = (node: DocNode, base: Pos): void => {
    let offset = base;
    for (const child of node.content) {
      const size = nodeSize(child);
      if (offset < to && offset + size > from) {
        if (isText(child)) fn(child, offset);
        else if (child.content.length) walk(child, offset + 1);
      }
      offset += size;
      if (offset >= to) return;
    }
  };
  walk(doc, 0);
}

/** Whether any text in [from, to) carries a mark of `type`. */
function rangeHasMark(doc: DocNode, from: Pos, to: Pos, type: string): boolean {
  let found = false;
  eachText(doc, from, to, (node) => { if (node.marks.some(m => m.type === type)) found = true; });
  return found;
}

/** The marks of the character at `pos`. */
function marksAt(doc: DocNode, pos: Pos): readonly Mark[] {
  let marks: readonly Mark[] = [];
  eachText(doc, pos, pos + 1, (node) => { marks = node.marks; });
  return marks;
}
