// ── Block commands ────────────────────────────────────────────────
// A text block's kind and indent (#1855): back to a paragraph, into a code block and out of it, the
// code's language, and the indent of a paragraph or heading outside a list. Each works on every block
// the selection touches, at any depth: in a blockquote, a list item, a table cell.

import type { CommandFn, EditorStateRef } from '../state/plugin.js';
import type { DocNode } from '../model/types.js';
import { createTransaction } from '../state/state.js';
import { createNode, createText, nodeSize, isText, inlineAtomText, isInlineNode } from '../model/node.js';
import { selFrom, selTo } from '../model/selection.js';
import { INDENT_MAX, blockFormat, storedIndent, withIndent } from '../model/block-format.js';
import { liftListItem, sinkListItem } from './list.js';

/** The blocks that hold lines of text, and so have a kind the toolbar can change. */
const TEXT_BLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);
/** The blocks an indent applies to. */
const INDENTABLE = new Set(['paragraph', 'heading']);

/** What the heading menu shows for the block at the selection: 0 for a paragraph, 1–6 for a heading. */
export function headingLevelAt(state: EditorStateRef): number | null {
  const first = touched(state, TEXT_BLOCKS)[0];
  if (!first || first.type === 'codeBlock') return null;
  return first.type === 'heading' ? first.attrs.level as number : 0;
}

/** The language of the code block at the selection, '' for plain text, or null outside a code block. */
export function codeLanguageAt(state: EditorStateRef): string | null {
  const first = touched(state, TEXT_BLOCKS)[0];
  return first?.type === 'codeBlock' ? (first.attrs.language as string) ?? '' : null;
}

/**
 * Every heading and code block the selection touches becomes a paragraph; a code block gives one per
 * line. Alignment and indent stay. Refused where there is nothing to turn.
 */
export function setParagraph(): CommandFn {
  return replaceBlocks(TEXT_BLOCKS, (node) => {
    if (node.type === 'codeBlock') return codeToParagraphs(node);
    if (node.type === 'heading') return [createNode('paragraph', blockFormat(node.attrs), node.content, node.marks)];
    return null;
  });
}

/**
 * A code block where the selection is, or back: when every block it touches is code, each becomes
 * one paragraph per line; otherwise each paragraph and heading becomes a code block holding its text,
 * without its marks (a code block has none), its line breaks as new lines.
 */
export function toggleCodeBlock(): CommandFn {
  return (state, dispatch) => {
    const blocks = touched(state, TEXT_BLOCKS);
    if (!blocks.length) return false;
    const off = blocks.every((b) => b.type === 'codeBlock');
    return replaceBlocks(TEXT_BLOCKS, (node) => {
      if (off) return codeToParagraphs(node);
      if (node.type === 'codeBlock') return null;
      const text = plainText(node);
      return [createNode('codeBlock', { language: '' }, text ? [createText(text)] : [])];
    })(state, dispatch);
  };
}

/** The language of the code blocks the selection touches; '' is plain text. Refused outside one. */
export function setCodeLanguage(language: string): CommandFn {
  return replaceBlocks(new Set(['codeBlock']), (node) =>
    [createNode('codeBlock', { ...node.attrs, language }, node.content, node.marks)]);
}

/**
 * One level in: a list item where the list's own command applies (Tab's), otherwise the paragraphs and
 * headings the selection touches, up to 8. Refused when neither can move.
 */
export function indentBlock(): CommandFn {
  return (state, dispatch) => sinkListItem()(state, dispatch) || changeIndent(state, dispatch, 1);
}

/** One level out: a list item where the list's command applies, otherwise the block's indent, down to 0. */
export function outdentBlock(): CommandFn {
  return (state, dispatch) => liftListItem()(state, dispatch) || changeIndent(state, dispatch, -1);
}

function changeIndent(state: EditorStateRef, dispatch: Parameters<CommandFn>[1], delta: 1 | -1): boolean {
  const can = touched(state, INDENTABLE).some((n) => {
    const indent = storedIndent(n.attrs.indent) ?? 0;
    return delta > 0 ? indent < INDENT_MAX : indent > 0;
  });
  if (!can) return false;
  return replaceBlocks(INDENTABLE, (node) => {
    const next = Math.min(INDENT_MAX, Math.max(0, (storedIndent(node.attrs.indent) ?? 0) + delta));
    return [createNode(node.type, withIndent(node.attrs, next), node.content, node.marks)];
  })(state, dispatch);
}

/** A code block's lines as paragraphs, the empty ones kept: a blank line in code is a line. */
function codeToParagraphs(node: DocNode): DocNode[] {
  return plainText(node).split('\n').map((line) => createNode('paragraph', {}, [createText(line)]));
}

/** A block's text: its text runs, a line break as a new line, a mention or variable as the text it shows. */
function plainText(node: DocNode): string {
  return node.content.map((c) => {
    if (isText(c)) return c.text ?? '';
    if (c.type === 'hardBreak') return '\n';
    return isInlineNode(c) ? inlineAtomText(c) : '';
  }).join('');
}

/** The blocks of `types` the selection touches, in document order, at any depth. */
function touched(state: EditorStateRef, types: ReadonlySet<string>): DocNode[] {
  const found: DocNode[] = [];
  visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), types, (node) => {
    found.push(node);
    return null;
  });
  return found;
}

/**
 * A command that replaces each block of `types` the selection touches with what `f` gives (null keeps
 * it), in one transaction. Refused when `f` keeps every block.
 */
function replaceBlocks(types: ReadonlySet<string>, f: (node: DocNode) => DocNode[] | null): CommandFn {
  return (state, dispatch) => {
    let changed = false;
    const content = visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), types, (node) => {
      const next = f(node);
      if (next) changed = true;
      return next;
    });
    if (!changed) return false;
    if (dispatch) {
      const tr = createTransaction(state);
      tr.setMeta('replaceDoc', createNode(state.doc.type, state.doc.attrs, content, state.doc.marks));
      dispatch(tr);
    }
    return true;
  };
}

/**
 * Map the blocks of `types` among `nodes` that overlap [from, to], at any depth; `f` returns what
 * takes a block's place, or null to keep it. `start` is the position before the first node (0 for
 * the document's content); a node's content begins one past its own position. A caret (from = to)
 * touches the block it is inside.
 */
function visit(nodes: readonly DocNode[], start: number, from: number, to: number, types: ReadonlySet<string>,
  f: (node: DocNode) => DocNode[] | null): DocNode[] {
  const out: DocNode[] = [];
  let offset = start;
  for (const node of nodes) {
    const end = offset + nodeSize(node);
    const overlaps = from < end && Math.max(from, to) > offset;
    if (!overlaps || isText(node)) out.push(node);
    else if (types.has(node.type)) out.push(...(f(node) ?? [node]));
    else {
      const content = visit(node.content, offset + 1, from, to, types, f);
      const same = content.length === node.content.length && content.every((c, i) => c === node.content[i]);
      out.push(same ? node : createNode(node.type, node.attrs, content, node.marks));
    }
    offset = end;
  }
  return out;
}
