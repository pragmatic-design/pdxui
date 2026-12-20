// ── Paste ─────────────────────────────────────────────────────────
// What a paste does to the document (#1845). The parsed clipboard content is inserted at the
// selection through the transaction: the selection is replaced, the block holding the caret is split
// there, the first pasted paragraph joins the text before the caret and the last one the text after
// it. One pasted paragraph is inline content: it goes in with its marks and never splits the block.
// A paste is one undo step.
// A plain-text paste (#1849) reads only the clipboard's text: blank lines part paragraphs, a single
// line break is a hard break. Inside a code block every paste is the raw text.

import type { DocNode, Pos } from '../model/types.js';
import { createNode, createText, isText, nodeSize, contentSize, mergeAdjacentText, resolvePos } from '../model/node.js';
import { createSelection, selFrom, selTo } from '../model/selection.js';
import type { EditorState, EditorTransaction } from '../state/state.js';
import { parseClipboardHTML, parsePlainText } from './clipboard.js';

/** What the paste needs of the view: its state, and a way to change it. */
export interface PasteTarget {
  readonly state: EditorState;
  createTransaction(): EditorTransaction;
  dispatch(tr: EditorTransaction): void;
}

/** Blocks whose content is inline: the caret sits in one of them. */
const TEXTBLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);

/** Pasted blocks whose text may join the text around the caret. */
const JOINABLE = new Set(['paragraph', 'heading']);

export interface PasteOptions {
  /** The direction of the editor's text, which the HTML parser reads for alignment. */
  dir: 'ltr' | 'rtl';
  /** Paste the clipboard's text only (#1849): `paste-mode="plain"`, the toggle, or Ctrl/Cmd+Shift+V. */
  plain: boolean;
  /**
   * Shown what is about to be pasted, before the cleanup (#1850). It may rewrite the detail, which is
   * pasted as it is left; false cancels the paste.
   */
  onPaste?: (detail: PasteDetail) => boolean;
}

/** What a paste brings: the clipboard's markup and text, its files, and whether it goes in as text. */
export interface PasteDetail {
  html: string;
  text: string;
  files: File[];
  plain: boolean;
}

/** Handle a paste event on the editing area; the DOM observer has already prevented the default. */
export function handlePaste(target: PasteTarget, e: ClipboardEvent, options: PasteOptions): void {
  const data = e.clipboardData;
  const detail: PasteDetail = {
    html: data?.getData('text/html') ?? '',
    text: data?.getData('text/plain') ?? '',
    files: data ? Array.from(data.files) : [],
    plain: options.plain,
  };
  // The app sees the paste first: it may refuse it or rewrite it. What it writes is read back below
  // and goes through the same parser and whitelist as the clipboard.
  if (options.onPaste && !options.onPaste(detail)) return;
  const { html, text, files } = detail;

  // Inside a code block a paste is always its text: what goes in there is code.
  const inCode = textblockAt(target.state.doc, selFrom(target.state.selection))?.node.type === 'codeBlock';
  if (detail.plain || inCode) {
    if (text) pasteText(target, text, inCode);
    return;
  }

  // Pasted image files keep their own path until #1712 replaces it.
  const image = files.find((file) => file.type.startsWith('image/'));
  if (image) {
    pasteImageFile(target, image);
    return;
  }

  if (html.trim()) {
    const nodes = parseClipboardHTML(html, target.state.schema, { dir: options.dir });
    if (nodes.length > 0) {
      const tr = target.createTransaction();
      insertPasted(tr, nodes);
      target.dispatch(tr);
      return;
    }
  }

  // No HTML: the text, as a plain paste reads it.
  if (text) pasteText(target, text, false);
}

/**
 * Paste `text` at the selection. In a code block it goes in as it is, newlines kept as text;
 * elsewhere blank lines make paragraphs and single newlines hard breaks, and one line is inline.
 */
function pasteText(target: PasteTarget, raw: string, inCode: boolean): void {
  const text = raw.replace(/\r\n?/g, '\n');
  const tr = target.createTransaction();
  if (inCode) {
    const from = selFrom(tr.selection);
    const to = selTo(tr.selection);
    if (from !== to) tr.delete(from, to);
    tr.insertText(text, from);
    tr.setMeta('historyStep', true);
    tr.scrollIntoView();
  } else {
    insertPasted(tr, parsePlainText(text));
  }
  target.dispatch(tr);
}

/**
 * Insert parsed clipboard nodes at the transaction's selection, replacing it, and put the caret at
 * the end of what was pasted.
 */
export function insertPasted(tr: EditorTransaction, parsed: readonly DocNode[]): void {
  // Inline nodes with no block around them (Chromium puts a web page's bold word on the clipboard as
  // `<body><b>word</b></body>`) are a paragraph's content: one such run is inline content.
  const nodes = wrapInlineRuns(parsed);
  const from = selFrom(tr.selection);
  let to = selTo(tr.selection);
  let block = textblockAt(tr.doc, from);
  if (from !== to && (!block || textblockAt(tr.doc, to)?.start !== block.start)) {
    // A selection across blocks is deleted as every other edit deletes one, then the paste goes
    // where it began.
    tr.delete(from, to);
    to = from;
    block = textblockAt(tr.doc, from);
  }
  tr.setMeta('historyStep', true);
  tr.scrollIntoView();

  if (!block) {
    // Not inside a textblock (beside an image, between blocks): the blocks go in as they are.
    tr.insert(from, nodes);
    tr.setSelection(createSelection(endOfContent(nodes[nodes.length - 1], from + sizeOf(nodes.slice(0, -1)))));
    return;
  }

  const { node: host, start } = block;
  const contentStart = start + 1;
  const before = sliceInline(host.content, 0, from - contentStart);
  const after = sliceInline(host.content, to - contentStart, contentSize(host));
  const hasBefore = before.length > 0;
  const hasAfter = after.length > 0;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];

  // One paragraph is inline content; so is one heading pasted into text, which takes the block's type.
  if (nodes.length === 1 && JOINABLE.has(first.type) && (first.type === 'paragraph' || hasBefore || hasAfter)) {
    const inline = first.content;
    tr.replaceWith(start, start + nodeSize(host), textblock(host, [...before, ...inline, ...after]));
    tr.setSelection(createSelection(contentStart + sizeOf(before) + sizeOf(inline)));
    return;
  }

  const blocks: DocNode[] = [];
  const middle = nodes.slice();
  if (hasBefore) {
    if (JOINABLE.has(first.type)) {
      blocks.push(textblock(host, [...before, ...first.content]));
      middle.shift();
    } else {
      blocks.push(textblock(host, before));
    }
  }

  let caret: Pos;
  if (hasAfter && middle.length > 0 && JOINABLE.has(last.type) && middle[middle.length - 1] === last) {
    middle.pop();
    blocks.push(...middle);
    const lastStart = start + sizeOf(blocks);
    blocks.push(textblock(last, [...last.content, ...after]));
    caret = lastStart + 1 + sizeOf(last.content);
  } else {
    blocks.push(...middle);
    const pasted = blocks[blocks.length - 1];
    caret = pasted
      ? endOfContent(pasted, start + sizeOf(blocks.slice(0, -1)))
      : contentStart;
    if (hasAfter) blocks.push(textblock(host, after));
  }

  tr.replaceWith(start, start + nodeSize(host), blocks);
  tr.setSelection(createSelection(caret));
}

/** The textblock holding position `pos`, with the position of its open tag, or null. */
function textblockAt(doc: DocNode, pos: Pos): { node: DocNode; start: Pos } | null {
  let resolved;
  try {
    resolved = resolvePos(doc, pos);
  } catch {
    return null;
  }
  if (!TEXTBLOCKS.has(resolved.parent.type) || resolved.path.length === 0) return null;
  // parentOffset is the position inside the parent's content; a position on the parent's open tag
  // resolves inside it at 0, and is no caret in the text.
  const contentStart = pos - resolved.parentOffset;
  if (contentStart < 1) return null;
  return { node: resolved.parent, start: contentStart - 1 };
}

/** The inline nodes of `content` between two offsets of that content, text cut at the edges. */
function sliceInline(content: readonly DocNode[], from: number, to: number): DocNode[] {
  const out: DocNode[] = [];
  let offset = 0;
  for (const child of content) {
    const size = nodeSize(child);
    const end = offset + size;
    if (isText(child)) {
      const a = Math.max(from, offset) - offset;
      const b = Math.min(to, end) - offset;
      if (a < b) out.push(createText(child.text!.slice(a, b), child.marks));
    } else if (offset >= from && end <= to) {
      out.push(child);
    }
    offset = end;
  }
  return mergeAdjacentText(out);
}

/** A block of `like`'s type and attributes holding `content`, never empty. */
function textblock(like: DocNode, content: readonly DocNode[]): DocNode {
  const merged = mergeAdjacentText([...content]);
  return createNode(like.type, like.attrs, merged.length > 0 ? merged : [createText('')], like.marks);
}

function sizeOf(nodes: readonly DocNode[]): number {
  let size = 0;
  for (const n of nodes) size += nodeSize(n);
  return size;
}

/** Nodes that sit in a textblock's content, not beside blocks. */
const INLINE = new Set(['hardBreak', 'mention', 'variable']);

function isInline(node: DocNode): boolean {
  return isText(node) || INLINE.has(node.type);
}

/** Each run of consecutive inline nodes wrapped in a paragraph; blocks as they are. */
function wrapInlineRuns(nodes: readonly DocNode[]): DocNode[] {
  const out: DocNode[] = [];
  let run: DocNode[] = [];
  // Between blocks, a run of nothing but whitespace is the markup's indentation, not a paragraph.
  const besideBlocks = nodes.some(n => !isInline(n));
  const blank = (r: DocNode[]) => r.every(n => isText(n) && !n.text!.trim());
  const flush = () => {
    if (run.length > 0 && !(besideBlocks && blank(run))) out.push(createNode('paragraph', {}, mergeAdjacentText(run)));
    run = [];
  };
  for (const n of nodes) {
    if (isInline(n)) run.push(n);
    else { flush(); out.push(n); }
  }
  flush();
  return out;
}

/** The last place a caret can sit in `node`, which starts at `start`: the end of its last text. */
function endOfContent(node: DocNode, start: Pos): Pos {
  if (TEXTBLOCKS.has(node.type)) return start + nodeSize(node) - 1;
  if (isText(node) || node.content.length === 0) return start + nodeSize(node);
  const lastChild = node.content[node.content.length - 1];
  return endOfContent(lastChild, start + nodeSize(node) - 1 - nodeSize(lastChild));
}

/** A pasted image file becomes an image block after the caret's block, as a data URL. */
function pasteImageFile(target: PasteTarget, file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    const src = reader.result as string;
    const doc = target.state.doc;
    const from = selFrom(target.state.selection);
    let offset = 0;
    const newChildren: DocNode[] = [];
    let inserted = false;
    for (const child of doc.content) {
      const size = nodeSize(child);
      newChildren.push(child);
      if (!inserted && offset + size > from) {
        newChildren.push(createNode('image', { src, alt: file.name, align: 'center' }));
        inserted = true;
      }
      offset += size;
    }
    if (!inserted) newChildren.push(createNode('image', { src, alt: file.name, align: 'center' }));
    const newDoc = createNode(doc.type, doc.attrs, newChildren, doc.marks);
    const tr = target.createTransaction();
    tr.setMeta('replaceDoc', newDoc);
    target.dispatch(tr);
  };
  reader.readAsDataURL(file);
}
