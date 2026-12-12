// ── Text positions ────────────────────────────────────────────────
// Where a caret can stand: inside a textblock (a node whose content takes text — a paragraph, a
// heading, a code block). A position between blocks — after a list's last item, between two table
// rows — has no text to type into, and an edit started there lands in the wrong place (#1893).

import type { DocNode, Pos } from './types.js';
import type { Schema } from './schema.js';
import { isText, nodeSize } from './node.js';

/** Whether nodes of `type` hold text: their content expression takes the text node. */
export function isTextblock(schema: Schema, type: string): boolean {
  const nodeType = schema.nodes.get(type);
  const textType = schema.nodes.get('text');
  if (!nodeType || !textType || nodeType.isText) return false;
  return nodeType.contentMatch.matchType('text', textType.groups);
}

/** The content range [start, end] of every textblock of `doc`, in document order. */
function textblockRanges(doc: DocNode, schema: Schema): [Pos, Pos][] {
  const ranges: [Pos, Pos][] = [];
  const walk = (node: DocNode, contentStart: Pos): void => {
    let offset = contentStart;
    for (const child of node.content) {
      if (!isText(child)) {
        const size = nodeSize(child);
        if (isTextblock(schema, child.type)) ranges.push([offset + 1, offset + size - 1]);
        else if (child.content.length) walk(child, offset + 1);
        offset += size;
      } else {
        offset += nodeSize(child);
      }
    }
  };
  walk(doc, 0);
  return ranges;
}

/**
 * `pos`, when it is inside a textblock; otherwise the nearest place a caret can stand: the end of
 * the textblock before it, or the start of the one after it when none comes before. `pos` itself
 * when the document has no textblock at all.
 */
export function nearestTextPos(doc: DocNode, pos: Pos, schema: Schema): Pos {
  let before: Pos | null = null;
  for (const [start, end] of textblockRanges(doc, schema)) {
    if (pos >= start && pos <= end) return pos;
    if (end < pos) before = end;
    else return before ?? start;
  }
  return before ?? pos;
}
