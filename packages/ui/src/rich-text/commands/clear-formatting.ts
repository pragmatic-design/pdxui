// ── Clear Formatting ──────────────────────────────────────────────
// Every mark off the selection, and the headings and quotes it touches back to paragraphs (#1696).
// At a caret: the marks pending for what is typed next go, and the block at the caret is cleared.

import type { DocNode, Pos } from '../model/types.js';
import { createNode, createText, isText, nodeSize, mergeAdjacentText } from '../model/node.js';
import { selFrom, selTo } from '../model/selection.js';
import type { CommandFn, Extension } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';

/** `node`, whose content starts at `base`, with no mark on its text inside [from, to). Sizes are kept. */
function stripMarks(node: DocNode, base: Pos, from: Pos, to: Pos): DocNode {
  const children: DocNode[] = [];
  let pos = base;
  for (const child of node.content) {
    const size = nodeSize(child);
    if (isText(child)) {
      const text = child.text ?? '';
      const a = Math.max(from, pos) - pos;
      const b = Math.min(to, pos + size) - pos;
      if (child.marks.length === 0 || a >= b) children.push(child);
      else {
        if (a > 0) children.push(createText(text.slice(0, a), child.marks));
        children.push(createText(text.slice(a, b)));
        if (b < text.length) children.push(createText(text.slice(b), child.marks));
      }
    } else {
      children.push(pos + size <= from || pos >= to ? child : stripMarks(child, pos + 1, from, to));
    }
    pos += size;
  }
  return createNode(node.type, node.attrs, mergeAdjacentText(children), node.marks);
}

/**
 * The top-level blocks in [from, to]: a heading becomes a paragraph (same size), a quote gives up its
 * blocks (two positions fewer, one before its content). `map` follows a position through the change.
 */
function unwrapBlocks(doc: DocNode, from: Pos, to: Pos): { doc: DocNode; map: (p: Pos) => Pos } {
  const children: DocNode[] = [];
  const quotes: { start: Pos; end: Pos }[] = [];
  let pos = 0;
  for (const child of doc.content) {
    const size = nodeSize(child);
    const touched = pos + size >= from && pos <= to;
    if (touched && child.type === 'blockquote') {
      quotes.push({ start: pos, end: pos + size });
      for (const inner of child.content) children.push(inner.type === 'heading' ? toParagraph(inner) : inner);
    } else {
      children.push(touched && child.type === 'heading' ? toParagraph(child) : child);
    }
    pos += size;
  }
  const map = (p: Pos): Pos => {
    let shift = 0;
    for (const q of quotes) {
      if (p >= q.end) shift += 2;
      else if (p > q.start) shift += 1;
    }
    return p - shift;
  };
  return { doc: createNode(doc.type, doc.attrs, children, doc.marks), map };
}

function toParagraph(node: DocNode): DocNode {
  return createNode('paragraph', {}, node.content);
}

export const clearFormatting: CommandFn = (state, dispatch) => {
  if (!dispatch) return true;
  const from = selFrom(state.selection);
  const to = selTo(state.selection);
  const stripped = from === to ? state.doc : stripMarks(state.doc, 0, from, to);
  const { doc, map } = unwrapBlocks(stripped, from, to);
  const tr = createTransaction(state);
  tr.setMeta('replaceDoc', doc);
  tr.setMeta('historySel', { anchor: map(state.selection.anchor), head: map(state.selection.head), type: 'text' as const });
  if (from === to) tr.setStoredMarks([]);
  dispatch(tr);
  return true;
};

export const ClearFormatting: Extension = {
  name: 'clearFormatting',
  commands: () => ({ clearFormatting }),
};
