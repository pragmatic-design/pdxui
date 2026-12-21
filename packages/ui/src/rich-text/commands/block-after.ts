// ── A block after the selection's block ───────────────────────────
// Where the image popover (#1697) and the video popover (#1872) put what they insert: after the
// top-level block holding a position, as a step of its own.

import type { DocNode, Pos } from '../model/types.js';
import type { EditorStateRef, TransactionRef } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';
import { createNode, nodeSize } from '../model/node.js';

/** Insert `block` after the top-level block holding `from`, at the end when no block holds it. */
export function insertBlockAfter(state: EditorStateRef, block: DocNode, from: Pos, dispatch: (tr: TransactionRef) => void): void {
  const children: DocNode[] = [];
  let offset = 0;
  let inserted = false;
  for (const child of state.doc.content) {
    const end = offset + nodeSize(child);
    children.push(child);
    if (!inserted && end > from) {
      children.push(block);
      inserted = true;
    }
    offset = end;
  }
  if (!inserted) children.push(block);
  const tr = createTransaction(state);
  tr.setMeta('replaceDoc', createNode(state.doc.type, state.doc.attrs, children, state.doc.marks));
  dispatch(tr);
}
