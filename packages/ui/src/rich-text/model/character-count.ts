// The characters a person reads in a document, and a run of pasted nodes cut to a number of them
// (#1865). A character is a grapheme cluster: `é` written as `e` and a combining accent is one, an emoji
// with its modifiers is one. The text is `readableText`'s: a mention is its `@label`, a variable its
// `{{key}}`, an image and a line break are nothing, and no break stands between blocks.

import type { DocNode } from './types.js';
import { createText, isText, isInlineAtom, inlineAtomText, readableText } from './node.js';

// Match: text with nothing outside printable ASCII, where every code unit is one character and
// `length` is the count. Most documents are such text; they never reach the segmenter.
const PLAIN_ASCII = /^[\x20-\x7e]*$/;

let segmenter: Intl.Segmenter | null = null;

/** How many characters `text` holds, as a person counts them. */
export function graphemeCount(text: string): number {
  if (PLAIN_ASCII.test(text)) return text.length;
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let count = 0;
  for (const _ of segmenter.segment(text)) count++;
  return count;
}

/** The first `max` characters of `text`, cut between grapheme clusters. */
function graphemeSlice(text: string, max: number): string {
  if (PLAIN_ASCII.test(text)) return text.slice(0, max);
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let out = '';
  let taken = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (taken === max) break;
    out += segment;
    taken++;
  }
  return out;
}

// One count per document: a document is never changed in place, and a transaction is judged against
// the document before it, counted when it was the new one.
const counted = new WeakMap<DocNode, number>();

/** How many characters `doc` holds. */
export function characterCount(doc: DocNode): number {
  let count = counted.get(doc);
  if (count === undefined) {
    count = graphemeCount(readableText(doc));
    counted.set(doc, count);
  }
  return count;
}

/**
 * `nodes` cut to their first `budget` characters, the marks and the blocks kept up to the cut. A
 * mention or a variable that does not fit whole is left out, and so is every node after the cut, an
 * empty block included.
 */
export function cutNodes(nodes: readonly DocNode[], budget: number): DocNode[] {
  let left = budget;
  const cut = (list: readonly DocNode[]): DocNode[] => {
    const out: DocNode[] = [];
    for (const node of list) {
      if (left <= 0) break;
      if (isText(node)) {
        const length = graphemeCount(node.text!);
        if (length <= left) {
          out.push(node);
          left -= length;
        } else {
          out.push(createText(graphemeSlice(node.text!, left), node.marks));
          left = 0;
        }
      } else if (isInlineAtom(node)) {
        const length = graphemeCount(inlineAtomText(node));
        if (length > left) { left = 0; break; }
        out.push(node);
        left -= length;
      } else if (node.content.length === 0) {
        out.push(node);
      } else {
        out.push({ ...node, content: cut(node.content) });
      }
    }
    return out;
  };
  return cut(nodes);
}
