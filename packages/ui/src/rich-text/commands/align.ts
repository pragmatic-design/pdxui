// ── Text alignment ────────────────────────────────────────────────
// A paragraph's or a heading's alignment (#1698). The values are logical, so a right-to-left editor
// aligns its start to the right; `start` is the default and is not stored.

import type { CommandFn } from '../state/plugin.js';
import type { DocNode } from '../model/types.js';
import { createTransaction, type EditorState } from '../state/state.js';
import { createNode, nodeSize, isText } from '../model/node.js';
import { selFrom, selTo } from '../model/selection.js';

export type TextAlign = 'start' | 'center' | 'end' | 'justify';

/** The blocks an alignment applies to: those that hold text as lines. */
const ALIGNABLE = new Set(['paragraph', 'heading']);

/** A stored alignment, or undefined for the default. */
function stored(value: unknown): Exclude<TextAlign, 'start'> | undefined {
  return value === 'center' || value === 'end' || value === 'justify' ? value : undefined;
}

/** `attrs` with `textAlign` set to `value`, or without it for `start`. */
export function withTextAlign(attrs: DocNode['attrs'], value: unknown): DocNode['attrs'] {
  const { textAlign: _previous, ...rest } = attrs as Record<string, unknown>;
  const kept = stored(value);
  return kept ? { ...rest, textAlign: kept } : rest;
}

/**
 * A CSS `text-align` read as the alignment of a block whose text runs in `dir`: `left` and `right`
 * are sides, so they are the start or the end by direction. Anything else (`-webkit-center`,
 * `match-parent`) is not an alignment the editor writes.
 */
export function readTextAlign(css: string, dir: 'ltr' | 'rtl'): Exclude<TextAlign, 'start'> | undefined {
  const value = css.trim().toLowerCase();
  if (value === 'left') return dir === 'rtl' ? 'end' : undefined;
  if (value === 'right') return dir === 'rtl' ? undefined : 'end';
  return stored(value);
}

/** A block's alignment as the attribute the HTML writers put on it, with its leading space; '' for none. */
export function textAlignStyle(attrs: DocNode['attrs']): string {
  const value = stored(attrs.textAlign);
  return value ? ` style="text-align:${value}"` : '';
}

/** The alignment of the first alignable block the selection touches, `start` when it has none. */
export function textAlignAt(state: EditorState): TextAlign {
  let found: TextAlign | undefined;
  visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), (node) => {
    found ??= stored(node.attrs.textAlign) ?? 'start';
    return node;
  });
  return found ?? 'start';
}

/** Align every paragraph and heading the selection touches. Refused when it touches none. */
export function setTextAlign(value: TextAlign): CommandFn {
  return (state, dispatch) => {
    let touched = false;
    const content = visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), (node) => {
      touched = true;
      return createNode(node.type, withTextAlign(node.attrs, value), node.content, node.marks);
    });
    if (!touched) return false;
    if (dispatch) {
      const tr = createTransaction(state);
      tr.setMeta('replaceDoc', createNode(state.doc.type, state.doc.attrs, content, state.doc.marks));
      dispatch(tr);
    }
    return true;
  };
}

/**
 * Map the alignable blocks among `nodes` that overlap [from, to], at any depth. `start` is the
 * position before the first node (0 for the document's content); a node's content begins one past
 * its own position. A caret (from = to) touches the block it is inside.
 */
export function visit(nodes: readonly DocNode[], start: number, from: number, to: number,
  f: (node: DocNode) => DocNode): DocNode[] {
  const out: DocNode[] = [];
  let offset = start;
  for (const node of nodes) {
    const end = offset + nodeSize(node);
    const overlaps = from < end && Math.max(from, to) > offset;
    if (!overlaps || isText(node)) out.push(node);
    else if (ALIGNABLE.has(node.type)) out.push(f(node));
    else {
      const content = visit(node.content, offset + 1, from, to, f);
      out.push(content.every((c, i) => c === node.content[i]) ? node : createNode(node.type, node.attrs, content, node.marks));
    }
    offset = end;
  }
  return out;
}
