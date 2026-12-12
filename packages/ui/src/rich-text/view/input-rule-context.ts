// ── Input rule context ────────────────────────────────────────────
// What an input rule is matched against: the text of the caret's block before the caret, and where
// that block's content starts in the document.

import type { DocNode, Pos } from '../model/types.js';
import { isText, nodeSize, resolvePos } from '../model/node.js';

/** Stands for one position of an inline atom (a mention, a hard break) in the matched text. */
export const ATOM_PLACEHOLDER = '￼';

export interface InputRuleContext {
    /** The block's text before the caret, an inline atom as ATOM_PLACEHOLDER per position it takes. */
    readonly textBefore: string;
    /** The document position where the block's content starts: textBefore[i] is at blockStart + i. */
    readonly blockStart: Pos;
    /** The caret's block. */
    readonly block: DocNode;
}

/**
 * The context of an input rule at the collapsed caret `pos`, or null where none applies: a position
 * that does not resolve. Every character of textBefore is one position of the block, so a match at
 * index i starts at blockStart + i, inline atoms included.
 */
export function inputRuleContext(doc: DocNode, pos: Pos): InputRuleContext | null {
    const resolved = resolvePos(doc, pos);
    const block = resolved.parent;
    let textBefore = '';
    let offset = 0;
    for (const child of block.content) {
        if (offset >= resolved.parentOffset) break;
        const size = nodeSize(child);
        const take = Math.min(size, resolved.parentOffset - offset);
        textBefore += isText(child) ? child.text!.slice(0, take) : ATOM_PLACEHOLDER.repeat(take);
        offset += size;
    }
    const blockStart = findBlockStart(doc, block, 0);
    if (blockStart < 0) return null;
    return { textBefore, blockStart, block };
}

/** The absolute position just inside `target`'s opening, searched at every depth (list > item > paragraph). */
function findBlockStart(container: DocNode, target: DocNode, base: number): number {
    let off = base;
    for (const child of container.content ?? []) {
        if (child === target) return off + 1;
        if (child.content && child.content.length > 0) {
            const inner = findBlockStart(child, target, off + 1);
            if (inner >= 0) return inner;
        }
        off += nodeSize(child);
    }
    return -1;
}
