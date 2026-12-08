// ── Link commands ─────────────────────────────────────────────────
// What the link popover reads and writes (#1697): the link the selection is in, writing one over a
// range — its text too, when the text was changed — and taking one off.

import { sanitizeUrl } from '@pdxui/core';
import type { CommandFn, EditorStateRef } from '../state/plugin.js';
import type { DocNode, Mark, Pos } from '../model/types.js';
import { createTransaction } from '../state/state.js';
import { createMark } from '../model/mark.js';
import { walkText } from '../model/node.js';
import { createSelection, selFrom, selTo } from '../model/selection.js';

/** A link in the document: its range, its attributes and the text it covers. */
export interface LinkRange {
  readonly from: Pos;
  readonly to: Pos;
  readonly href: string;
  readonly target: string;
  readonly text: string;
}

/** What the popover writes: the address, the text it covers, and whether it opens in a new tab. */
export interface LinkInput {
  readonly href: string;
  readonly text: string;
  readonly newTab: boolean;
}

/** The address a link may have, or '' for one it may not: javascript:, data:, vbscript: and the rest. */
export function safeLinkHref(href: string): string {
  return sanitizeUrl(href) ?? '';
}

interface Run { readonly from: Pos; readonly to: Pos; readonly text: string; readonly marks: readonly Mark[] }

/** A document, of a state or of a transaction under way. */
interface HasDoc { readonly doc: DocNode }

function textRuns(state: HasDoc): Run[] {
  const runs: Run[] = [];
  walkText(state.doc, (text, at, marks) => runs.push({ from: at, to: at + text.length, text, marks }));
  return runs;
}

const linkOf = (run: Run): Mark | undefined => run.marks.find((m) => m.type === 'link');

/**
 * The link the selection is in, the whole of it: the runs of text around the selection that carry
 * the same link. A caret at either edge of a link counts as in it, as a selection inside it does.
 */
export function linkAt(state: EditorStateRef): LinkRange | null {
  const from = selFrom(state.selection);
  const to = selTo(state.selection);
  const runs = textRuns(state);
  // The run the selection starts in; a caret at the end of a run is in it too.
  const index = runs.findIndex((r) => linkOf(r) && r.from <= from && (from < r.to || (from === to && from === r.to)));
  if (index < 0) return null;
  const mark = linkOf(runs[index])!;
  const same = (r: Run | undefined): boolean => !!r && linkOf(r)?.attrs.href === mark.attrs.href && linkOf(r)?.attrs.target === mark.attrs.target;
  let first = index;
  while (same(runs[first - 1]) && runs[first - 1].to === runs[first].from) first--;
  let last = index;
  while (same(runs[last + 1]) && runs[last + 1].from === runs[last].to) last++;
  // A selection that runs past the link is not in it.
  if (to > runs[last].to) return null;
  return {
    from: runs[first].from,
    to: runs[last].to,
    href: String(mark.attrs.href ?? ''),
    target: String(mark.attrs.target ?? ''),
    text: runs.slice(first, last + 1).map((r) => r.text).join(''),
  };
}

/** The text between `from` and `to`. */
export function textBetween(state: EditorStateRef, from: Pos, to: Pos): string {
  return textRuns(state)
    .filter((r) => r.to > from && r.from < to)
    .map((r) => r.text.slice(Math.max(0, from - r.from), Math.min(r.text.length, to - r.from)))
    .join('');
}

/** Every distinct link mark in [from, to]: removeMark takes off only a mark with the same attributes. */
function linksIn(state: HasDoc, from: Pos, to: Pos): Mark[] {
  const found: Mark[] = [];
  for (const r of textRuns(state)) {
    const m = linkOf(r);
    if (m && r.to > from && r.from < to && !found.some((f) => f.attrs.href === m.attrs.href && f.attrs.target === m.attrs.target)) found.push(m);
  }
  return found;
}

/**
 * Make [from, to] a link to `input.href`. A text that differs from the range's — or any text at a
 * caret — replaces it, taking the marks of the text it replaces; with no text at a caret, the address
 * is the text. Refused (false) for an address a link may not have. The link ends up selected.
 */
export function applyLink(from: Pos, to: Pos, input: LinkInput): CommandFn {
  return (state, dispatch) => {
    const href = safeLinkHref(input.href);
    if (!href) return false;
    if (!dispatch) return true;
    const link = createMark('link', { href, title: '', target: input.newTab ? '_blank' : '' });
    const current = textBetween(state, from, to);
    const text = input.text || current || href;
    const tr = createTransaction(state);
    const end = from + text.length;
    if (text !== current) {
      // Inserted text joins the text node it lands in and takes that node's marks (bold stays bold),
      // a link among them: that one is replaced below like any other.
      tr.delete(from, to);
      tr.insertText(text, from);
    }
    for (const m of linksIn(tr, from, end)) tr.removeMark(from, end, m);
    tr.addMark(from, end, link);
    tr.setSelection(createSelection(from, end));
    dispatch(tr);
    return true;
  };
}

/** Take every link off [from, to], leaving its text. */
export function removeLink(from: Pos, to: Pos): CommandFn {
  return (state, dispatch) => {
    const found = linksIn(state, from, to);
    if (found.length === 0) return false;
    if (!dispatch) return true;
    const tr = createTransaction(state);
    for (const m of found) tr.removeMark(from, to, m);
    tr.setSelection(createSelection(from, to));
    dispatch(tr);
    return true;
  };
}
