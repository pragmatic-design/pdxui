// A list's style and start number (#1856), on the innermost bullet or numbered list at the caret: the
// one the user sees the marker of. A task list has checkboxes, not markers, and has neither.

import type { CommandFn, EditorStateRef } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';
import type { DocNode } from '../model/types.js';
import { createNode, nodeSize, isText } from '../model/node.js';
import { selFrom } from '../model/selection.js';
import { LIST_STYLES } from '../model/list-style.js';

/** The innermost bullet or numbered list at the caret, or null outside one. */
export function listAt(state: EditorStateRef): DocNode | null {
  let found: DocNode | null = null;
  mapInnermost(state.doc.content, 0, selFrom(state.selection), (list) => {
    found = list;
    return null;
  });
  return found;
}

/** Give the list at the caret `style`, one of its kind's; the kind's default takes the attribute off. */
export function setListStyle(style: string): CommandFn {
  return changeList((list) => {
    const styles = LIST_STYLES[list.type];
    if (!styles?.includes(style)) return null;
    const { listStyle: _old, ...rest } = list.attrs;
    return { ...rest, ...(style === styles[0] ? {} : { listStyle: style }) };
  });
}

/** Start the numbered list at the caret at `start`, a whole number from 1. */
export function setListStart(start: number): CommandFn {
  return changeList((list) => (list.type === 'orderedList' && Number.isInteger(start) && start >= 1
    ? { ...list.attrs, start }
    : null));
}

/** A command that gives the list at the caret the attributes `f` returns (null refuses), in one step. */
function changeList(f: (list: DocNode) => DocNode['attrs'] | null): CommandFn {
  return (state, dispatch) => {
    const content = mapInnermost(state.doc.content, 0, selFrom(state.selection), (list) => {
      const attrs = f(list);
      return attrs ? createNode(list.type, attrs, list.content, list.marks) : null;
    });
    if (!content) return false; // no list at the caret, or the change refused
    if (dispatch) {
      const tr = createTransaction(state);
      tr.setMeta('replaceDoc', createNode(state.doc.type, state.doc.attrs, content, state.doc.marks));
      dispatch(tr);
    }
    return true;
  };
}

const LISTS: ReadonlySet<string> = new Set(['bulletList', 'orderedList']);

/**
 * `nodes` with the innermost list around `pos` replaced by what `f` gives; null when `f` refuses it,
 * undefined when there is no list there. Only the innermost one is offered: an outer list is never
 * changed in its place. `start` is the position before the first node.
 */
function mapInnermost(nodes: readonly DocNode[], start: number, pos: number,
  f: (list: DocNode) => DocNode | null): DocNode[] | null | undefined {
  let offset = start;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const end = offset + nodeSize(node);
    if (!isText(node) && pos > offset && pos < end) {
      const inner = mapInnermost(node.content, offset + 1, pos, f);
      if (inner === null) return null;
      const next = inner ? createNode(node.type, node.attrs, inner, node.marks) : LISTS.has(node.type) ? f(node) : undefined;
      if (!next) return next;
      const out = nodes.slice();
      out[i] = next;
      return out;
    }
    offset = end;
  }
  return undefined;
}
