// ── Paste ─────────────────────────────────────────────────────────
// What a paste does to the document (#1845). The parsed clipboard content is inserted at the
// selection through the transaction: the selection is replaced, the block holding the caret is split
// there, the first pasted paragraph joins the text before the caret and the last one the text after
// it. One pasted paragraph is inline content: it goes in with its marks and never splits the block.
// A paste is one undo step.
// A plain-text paste (#1849) reads only the clipboard's text: blank lines part paragraphs, a single
// line break is a hard break. Inside a code block every paste is the raw text.
// Under a `maxlength` (#1865) a paste is cut to what fits, by characters of its text, its formatting
// kept up to the cut; one with no room left changes nothing.
// Image files go to the editor's `onImageFiles` (#1712), after `pdx-paste` has seen them.
// A drop (#1853) is a paste at the drop point; the editor's own text, dragged, is a move.

import type { DocNode, Pos } from '../model/types.js';
import { createNode, createText, isText, nodeSize, contentSize, mergeAdjacentText, resolvePos } from '../model/node.js';
import { createSelection, selFrom, selTo } from '../model/selection.js';
import type { EditorState, EditorTransaction } from '../state/state.js';
import { parseClipboardHTML, parsePlainText } from './clipboard.js';
import { characterCount, cutNodes, graphemeCount } from '../model/character-count.js';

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
  /** The most characters the document may hold (#1865); 0 or absent is no limit. */
  maxLength?: number;
  /**
   * Takes the pasted image files (#1712): uploaded through the editor's provider, or inline as data
   * without one. Absent, image files are not pasted.
   */
  onImageFiles?: (files: File[]) => void;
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
  insertTransfer(target, e.clipboardData, options);
}

/** What a drop needs of the view beyond a paste: where a point falls, and its own drag. */
export interface DropTarget extends PasteTarget {
  /** The position in the document under the viewport point, or null when it is outside the text. */
  posAtPoint(x: number, y: number): Pos | null;
  /** The editor's own text drag, from its dragstart to its dragend: what it moves, and from where. */
  readonly textDrag: { from: Pos; to: Pos; content: readonly DocNode[] } | null;
}

/**
 * Handle a drop on the editing area (#1853); the DOM observer has already prevented the default.
 * External content (text, HTML, files) goes in at the drop point through the paste's pipeline:
 * `pdx-paste` sees it first, and an image file is uploaded as a pasted one is. The editor's own text,
 * dragged, moves there: deleted where it was and inserted at the point in one transaction, one undo step.
 */
export function handleDrop(target: DropTarget, e: DragEvent, options: PasteOptions): void {
  const at = target.posAtPoint(e.clientX, e.clientY);
  if (at === null) return;
  const drag = target.textDrag;
  if (drag) {
    moveText(target, drag, at);
    return;
  }
  const caret = target.createTransaction();
  caret.setSelection(createSelection(at));
  target.dispatch(caret);
  insertTransfer(target, e.dataTransfer, options);
}

/** The editor's own text, dragged from `drag` to `at`; dropped inside itself, nothing moves. */
function moveText(target: PasteTarget, drag: { from: Pos; to: Pos; content: readonly DocNode[] }, at: Pos): void {
  if ((at >= drag.from && at <= drag.to) || drag.content.length === 0) return;
  const tr = target.createTransaction();
  tr.delete(drag.from, drag.to);
  tr.setSelection(createSelection(tr.mapping.map(at, -1)));
  insertPasted(tr, drag.content);
  target.dispatch(tr);
}

/**
 * Insert what a clipboard or a drop carries at the selection: the app sees it first through
 * `onPaste`, then image files, HTML or text go in as a paste puts them.
 */
export function insertTransfer(target: PasteTarget, data: DataTransfer | null, options: PasteOptions): void {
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
    if (text) pasteText(target, text, inCode, options.maxLength ?? 0);
    return;
  }

  // Image files go to the editor, which uploads them or puts them in as data (#1712); the clipboard's
  // HTML for the same picture (a browser puts both) is not pasted beside them.
  const images = files.filter((file) => file.type.startsWith('image/'));
  if (images.length > 0) {
    options.onImageFiles?.(images);
    return;
  }

  if (html.trim()) {
    const nodes = parseClipboardHTML(html, target.state.schema, { dir: options.dir, paste: true });
    if (nodes.length > 0) {
      const tr = fitted(target, options.maxLength ?? 0, (budget) => {
        const t = target.createTransaction();
        insertPasted(t, budget === undefined ? nodes : cutNodes(nodes, budget));
        return t;
      });
      if (tr) target.dispatch(tr);
      return;
    }
  }

  // No HTML: the text, as a plain paste reads it.
  if (text) pasteText(target, text, false, options.maxLength ?? 0);
}

/**
 * The paste `build` makes, cut to fit `max` characters: built whole first, then, when the document
 * would hold more than the limit, built again with only as many pasted characters as fit. The limit
 * is the larger of `max` and what the document already holds, so a value set from outside past it
 * is never made shorter by a paste, only kept from growing. Null when nothing of it fits.
 */
function fitted(
  target: PasteTarget, max: number, build: (budget?: number) => EditorTransaction,
): EditorTransaction | null {
  const whole = build();
  if (max <= 0) return whole;
  const limit = Math.max(max, characterCount(target.state.doc));
  const after = characterCount(whole.doc);
  if (after <= limit) return whole;
  // What the paste added, less what it must give up: the selection it replaced is already gone.
  const pasted = after - characterCount(target.state.doc) + selectedCount(target);
  const budget = pasted - (after - limit);
  return budget > 0 ? build(budget) : null;
}

/** How many characters the selection holds: the text a paste replaces. */
function selectedCount(target: PasteTarget): number {
  const { selection, doc } = target.state;
  const from = selFrom(selection);
  const to = selTo(selection);
  if (from === to) return 0;
  const tr = target.createTransaction();
  tr.delete(from, to);
  return characterCount(doc) - characterCount(tr.doc);
}

/**
 * Paste `text` at the selection. In a code block it goes in as it is, newlines kept as text;
 * elsewhere blank lines make paragraphs and single newlines hard breaks, and one line is inline.
 */
function pasteText(target: PasteTarget, raw: string, inCode: boolean, max: number): void {
  const text = raw.replace(/\r\n?/g, '\n');
  const tr = fitted(target, max, (budget) => {
    const t = target.createTransaction();
    if (inCode) {
      const from = selFrom(t.selection);
      const to = selTo(t.selection);
      if (from !== to) t.delete(from, to);
      // A newline is no character of the count; it is kept with the text it ends.
      t.insertText(budget === undefined ? text : cutText(text, budget), from);
      t.setMeta('historyStep', true);
      t.scrollIntoView();
    } else {
      const nodes = parsePlainText(text);
      insertPasted(t, budget === undefined ? nodes : cutNodes(nodes, budget));
    }
    return t;
  });
  if (tr) target.dispatch(tr);
}

/** `text`'s first `budget` counted characters; newlines, which the count skips, ride along. */
function cutText(text: string, budget: number): string {
  const out: string[] = [];
  let left = budget;
  for (const line of text.split('\n')) {
    const length = graphemeCount(line);
    if (length >= left) { out.push(cutNodesText(line, left)); break; }
    out.push(line);
    left -= length;
  }
  return out.join('\n');
}

/** A line cut to `budget` characters, through the same cut as pasted nodes. */
function cutNodesText(line: string, budget: number): string {
  const [node] = cutNodes([createText(line)], budget);
  return node?.text ?? '';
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
