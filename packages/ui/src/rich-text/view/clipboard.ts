// ── Clipboard Handler ─────────────────────────────────────────────
// Paste with sanitization for Word, Google Docs, and web content, and the editor's one HTML parser:
// setHTML(), an `html` value and a paste all read through parseClipboardHTML. What a copy writes is
// format/html.ts, the one serializer, whose every attribute this reads back (#1844).
// Paste handling is one of the hardest problems in rich text editing.
// This sanitizer handles the most common sources of pasted content.

import { sanitizeUrl } from '@pdxui/core';
import { sanitizeHTML as whitelistHTML } from '../../shared/sanitize.js';
import { chosenColor } from './paste-colors.js';
import { tableMap, normalizeWidths } from '../table/table-map.js';
import { hasNormalWeight, inlineClassRules, pasteSource, stylesToElements } from './paste-clean.js';
import { listStylesToType, nestStrayLists, wordLists } from './paste-office.js';
import { fontsToMarks } from './paste-fonts.js';
import { BLOCK_TAGS, dropLeftovers, legacyTags, siblingElement } from './paste-leftovers.js';
import { readTextAlign } from '../commands/align.js';
import { storedIndent } from '../model/block-format.js';
import { storedFontFamily, storedFontSize, storedLineHeight, type LineHeight } from '../model/font-format.js';
import { listStyleOfType } from '../model/list-style.js';
import type { DocNode, Mark } from '../model/types.js';
import { createNode, createText, isInlineNode } from '../model/node.js';
import { createMark, EMPTY_MARKS } from '../model/mark.js';
import type { Schema } from '../model/schema.js';
import { parseEmbedAttr } from '../extensions/embed-providers.js';

/** Strip dangerous schemes from a link href at the model frontier / on export. */
function safeHref(href: string): string {
  return sanitizeUrl(href) ?? '';
}

/** An image's alignments, the values its `align` attribute and its figure's `data-pdx-align` take. */
export const IMAGE_ALIGN: ReadonlySet<string> = new Set(['left', 'center', 'right', 'full']);

// ── Paste Sanitization ────────────────────────────────────────

/** How pasted HTML is read: `dir` is the editor's direction, which a block's `text-align: left` is read by (#1698). */
export interface ParseHTMLOptions {
  readonly dir?: 'ltr' | 'rtl';
  /**
   * A paste, not a value: what a source leaves around what was copied — a closing `<br>`, empty
   * paragraphs at its edges or in a run — is taken off (#1848). A value or `setHTML()` keeps every
   * paragraph it has: those are the author's.
   */
  readonly paste?: boolean;
}

/** Parse pasted HTML into document nodes */
export function parseClipboardHTML(html: string, schema: Schema, options: ParseHTMLOptions = {}): DocNode[] {
  // 1. Sanitize HTML — Word/GDocs cleanup first, then the shared DOMParser whitelist
  //    (strips scripts/handlers/iframes) as defense in depth before we trust the DOM.
  //    The text and highlight colours are kept, and nothing else of a style (#1696); so is a link's
  //    new tab (#1697), a paragraph's or heading's alignment (#1698), and a mention's id and a
  //    variable's key (#1699), and the attributes the editor writes for itself (#1844).
  const cleaned = whitelistHTML(sanitizeHTML(html, options.paste ?? false), { colors: true, newTabLinks: true, alignment: true, mentions: true, editorAttributes: true });

  // 2. Parse to DOM
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/html');
  const body = doc.body;
  // The pasted blocks sit in the editor's direction; a `dir` of their own, kept by the whitelist, wins.
  if (options.dir === 'rtl') body.setAttribute('dir', 'rtl');

  // 3. Convert DOM → model nodes
  return domToNodes(body, schema);
}

/** Parse plain text into paragraphs */
export function parsePlainText(text: string): DocNode[] {
  if (!text) return [];

  // Split on double newlines for paragraphs
  const paragraphs = text.split(/\n{2,}/);
  return paragraphs.map(p => {
    const lines = p.split('\n');
    const content: DocNode[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) content.push(createNode('hardBreak'));
      if (lines[i]) content.push(createText(lines[i]));
    }
    return createNode('paragraph', {}, content.length > 0 ? content : [createText('')]);
  });
}

// ── HTML Sanitizer ────────────────────────────────────────────
//
// The cleanup for Word and Google Docs works on the parsed tree, not on the string: a regex over
// markup misses `</script >`, a tag whose attributes come in another order, and its own order of
// passes — the mso- styles were stripped before Word's list paragraphs were recognised by them, so
// a pasted list never became one (#64). Parsing with DOMParser runs nothing: no script executes, no
// image loads.

/** Elements whose whole subtree is dropped: not content. */
const DROPPED_TAGS = new Set(['style', 'script', 'meta', 'link', 'title', 'noscript', 'template']);
/** Office XML namespaces whose tags are unwrapped, their content kept. */
const OFFICE_PREFIX = /^(o|w|m|st1|v):/;

function sanitizeHTML(html: string, paste: boolean): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // Excel's formatting is in class rules of a <style> the cleanup drops: onto the cells first (#1846).
  const source = pasteSource(doc);
  if (source === 'excel') inlineClassRules(doc);
  // Word's list items are paragraphs marked by an mso-list style, defined in its <style>: before both go (#1847).
  if (source === 'word') wordLists(doc);
  cleanPastedTree(doc.body);
  nestStrayLists(doc.body);
  // A list's marker written as a style, which the whitelist drops, as the type the parser reads (#1856).
  listStylesToType(doc.body);
  // Sizes and families mapped to the theme's (#1863), before <font> goes with its face.
  fontsToMarks(doc.body);
  // <font> and <center>, which the whitelist would unwrap with their colour and alignment (#1848).
  legacyTags(doc.body);
  // The seams and empty paragraphs a source adds around what was copied: a paste's only (#1848).
  if (paste) dropLeftovers(doc.body);
  // Formatting written as styles becomes elements, before the whitelist keeps only colours of a style.
  stylesToElements(doc.body);
  // Text split by a dropped comment or tag is one text again: `a<!-- x -->b` is "ab".
  doc.body.normalize();
  return doc.body.innerHTML;
}

/** Clean `root`'s subtree in place: drop what is not content, unwrap what only wraps it. */
function cleanPastedTree(root: Element): void {
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === Node.COMMENT_NODE) { node.remove(); continue; }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (DROPPED_TAGS.has(tag)) { el.remove(); continue; }

    cleanPastedTree(el);

    if (OFFICE_PREFIX.test(tag) || isGoogleDocsWrapper(el)) { unwrap(el); continue; }
    cleanPastedAttributes(el);
    if (tag === 'span' && el.attributes.length === 0 && !el.textContent?.trim() && el.children.length === 0) el.remove();
  }
}

/** Google Docs wraps a whole paste in a `<b>` whose font-weight is normal: a wrapper, not bold. */
function isGoogleDocsWrapper(el: HTMLElement): boolean {
  if (el.tagName.toLowerCase() !== 'b') return false;
  // `font-weight` itself: Word writes `mso-bidi-font-weight:normal` on every bold it pastes (#1846).
  return hasNormalWeight(el.getAttribute('style') ?? '');
}

/** Word's mso- styles and Mso classes, Google Docs' guid ids, foreign data-* attributes. */
function cleanPastedAttributes(el: HTMLElement): void {
  const style = el.getAttribute('style');
  if (style !== null) {
    const kept = style.split(';').map(d => d.trim()).filter(d => d && !/^mso-/i.test(d));
    if (kept.length > 0) el.setAttribute('style', kept.join('; '));
    else el.removeAttribute('style');
  }
  if (/^Mso/.test(el.getAttribute('class') ?? '')) el.removeAttribute('class');
  if ((el.getAttribute('id') ?? '').startsWith('docs-internal-guid-')) el.removeAttribute('id');
  for (const attr of Array.from(el.attributes)) {
    // A mention's and a variable's are the editor's own (#1699).
    if (attr.name === 'data-mention' || attr.name === 'data-variable') continue;
    // A code block's language as the editor wrote it before #1844.
    if (attr.name === 'data-language' && el.tagName.toLowerCase() === 'pre') continue;
    if (attr.name.startsWith('data-') && !attr.name.startsWith('data-pdx')) el.removeAttribute(attr.name);
  }
}

/** Replace `el` by its children. */
function unwrap(el: Element): void {
  while (el.firstChild) el.before(el.firstChild);
  el.remove();
}

// ── DOM → Model Conversion ────────────────────────────────────

function domToNodes(element: Element, schema: Schema): DocNode[] {
  const nodes: DocNode[] = [];

  for (const child of element.childNodes) {
    const converted = domNodeToModel(child, schema, EMPTY_MARKS);
    if (converted) nodes.push(...converted);
  }

  return nodes;
}

/**
 * Whitespace between blocks, or between a block and the edge of its container: what a source's
 * indentation leaves, `<p>a</p>\n  <p>b</p>`. Between two inline elements it is a real space, and
 * stays (`<b>a</b> <i>b</i>`).
 */
function isBetweenBlocks(text: Node): boolean {
  const before = siblingElement(text, false);
  const after = siblingElement(text, true);
  const isBlock = (el: Element | null) => el !== null && BLOCK_TAGS.has(el.tagName.toLowerCase());
  if (!isBlock(before) && !isBlock(after)) return false;
  return (before === null || isBlock(before)) && (after === null || isBlock(after));
}

function domNodeToModel(
  dom: Node, schema: Schema, inheritedMarks: readonly Mark[],
): DocNode[] | null {
  // Text node
  if (dom.nodeType === Node.TEXT_NODE) {
    const text = dom.textContent ?? '';
    // Only ASCII whitespace is layout: a non-breaking space is the author's, and kept (#1848).
    const blank = !/[^ \t\n\r\f]/.test(text);
    if (blank && !text.includes(' ')) return null; // skip empty whitespace
    if (blank && isBetweenBlocks(dom)) return null; // layout between blocks, not content (#74)
    const normalizedText = text.replace(/[ \t\n\r\f]+/g, ' ');
    if (!normalizedText) return null;
    return [createText(normalizedText, inheritedMarks)];
  }

  // Element node
  if (dom.nodeType !== Node.ELEMENT_NODE) return null;
  const el = dom as HTMLElement;
  const tag = el.tagName.toLowerCase();

  // Skip invisible elements
  if (tag === 'head' || tag === 'style' || tag === 'script' || tag === 'noscript') return null;

  // Determine marks from this element
  const marks = resolveMarksFromElement(el, inheritedMarks);

  // Convert based on tag
  switch (tag) {
    case 'p': {
      const video = embedIn(el);
      if (video) return [createNode('embed', { provider: video.provider, id: video.id })];
      return [createNode('paragraph', blockAlign(el), childrenToNodes(el, schema, marks))];
    }

    case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
      return [createNode('heading', { level: parseInt(tag[1]), ...blockAlign(el) }, childrenToNodes(el, schema, marks))];

    case 'blockquote':
      return [createNode('blockquote', {}, childrenToNodes(el, schema, marks))];

    case 'pre': {
      const code = el.querySelector('code');
      const text = (code ?? el).textContent ?? '';
      // `<pre><code class="language-x">`, or the `<pre data-language="x">` written before #1844.
      const language = code?.className?.match(/language-(\w+)/)?.[1] ?? el.getAttribute('data-language') ?? '';
      return [createNode('codeBlock', { language }, [createText(text)])];
    }

    case 'ul':
      if (isTaskList(el)) return [createNode('taskList', {}, taskItemsToNodes(el, schema, marks))];
      return [createNode('bulletList', listStyleAttrs('bulletList', el), listItemsToNodes(el, schema, marks))];

    case 'ol': {
      const start = el.hasAttribute('start') ? parseInt(el.getAttribute('start')!) : 1;
      return [createNode('orderedList', { start, ...listStyleAttrs('orderedList', el) }, listItemsToNodes(el, schema, marks))];
    }

    case 'li':
      return [createNode('listItem', {}, ensureBlockContent(childrenToNodes(el, schema, marks)))];

    case 'hr':
      return [createNode('horizontalRule')];

    case 'br':
      return [createNode('hardBreak')];

    case 'img': {
      const src = el.getAttribute('src') ?? '';
      // null when the image has no alt; alt="" is a decorative image, and stays one (#1697).
      const alt = el.getAttribute('alt');
      if (!src) return null;
      const attrs: Record<string, unknown> = { src, alt };
      if (el.hasAttribute('title')) attrs.title = el.getAttribute('title');
      const width = imageWidth(el);
      if (width !== null) attrs.width = width;
      return [createNode('image', attrs)];
    }

    case 'figure': {
      // The figure the editor writes around an image (#1844): every attribute the image has.
      const img = Array.from(el.children).find(c => c.tagName.toLowerCase() === 'img');
      if (!img) return childrenToNodes(el, schema, marks);
      return figureImage(el, img);
    }

    case 'table':
      return [convertTable(el, schema, marks)];

    // Inline elements that add marks
    case 'strong': case 'b':
      return inlineChildren(el, schema, marks);
    case 'em': case 'i':
      return inlineChildren(el, schema, marks);
    case 'u':
      return inlineChildren(el, schema, marks);
    case 's': case 'del': case 'strike':
      return inlineChildren(el, schema, marks);
    case 'code':
      return inlineChildren(el, schema, marks);
    case 'a': {
      return inlineChildren(el, schema, marks);
    }
    case 'mark':
      return inlineChildren(el, schema, marks);
    case 'sub':
      return inlineChildren(el, schema, marks);
    case 'sup':
      return inlineChildren(el, schema, marks);

    // Div, span, etc. — pass through children
    case 'div': case 'section': case 'article': case 'main': case 'header': case 'footer':
    case 'nav': case 'aside': case 'figcaption': case 'details': case 'summary':
      return childrenToNodes(el, schema, marks);

    case 'span': {
      // A mention and a variable (#1699), read back from the span they are written as.
      const atom = inlineAtomFromSpan(el);
      if (atom) return [atom];
      return inlineChildren(el, schema, marks);
    }

    default:
      // Unknown element — try to process children
      return childrenToNodes(el, schema, marks);
  }
}

/**
 * The mention or variable a span is (#1699): `data-mention="id"` with its `@label` text, the trigger
 * being the text's first character when it is not a letter or a digit; `data-variable="key"`.
 */
function inlineAtomFromSpan(el: HTMLElement): DocNode | null {
  const key = el.getAttribute('data-variable');
  if (key !== null) return key ? createNode('variable', { key }) : null;
  const id = el.getAttribute('data-mention');
  if (id === null || !id) return null;
  const text = (el.textContent ?? '').trim();
  const trigger = text && !/[\p{L}\p{N}]/u.test(text[0]) ? text[0] : '';
  return createNode('mention', { id, label: text.slice(trigger.length), trigger: trigger || '@' });
}

/** A list's style from its `type` attribute (#1856); a pasted `list-style-type` was made one in the cleanup. */
function listStyleAttrs(kind: string, el: HTMLElement): { listStyle?: string } {
  const listStyle = listStyleOfType(kind, el.getAttribute('type'));
  return listStyle ? { listStyle } : {};
}

/**
 * A block's format: its `text-align` as its alignment, read in the direction its text runs in
 * (#1698), and the indent and line height the editor writes as `data-pdx-indent` (#1855) and
 * `data-pdx-leading` (#1863).
 */
function blockAlign(el: HTMLElement): { textAlign?: string; indent?: number; lineHeight?: LineHeight } {
  const dir = el.closest('[dir]')?.getAttribute('dir') === 'rtl' ? 'rtl' : 'ltr';
  const textAlign = readTextAlign(el.style.textAlign ?? '', dir);
  const indent = storedIndent(Number(el.getAttribute('data-pdx-indent')));
  const lineHeight = storedLineHeight(el.getAttribute('data-pdx-leading'));
  return { ...(textAlign ? { textAlign } : {}), ...(indent ? { indent } : {}), ...(lineHeight ? { lineHeight } : {}) };
}

function resolveMarksFromElement(el: HTMLElement, inherited: readonly Mark[]): readonly Mark[] {
  const marks = [...inherited];
  const tag = el.tagName.toLowerCase();
  const style = el.style;
  // A mark type applies once: `<strong><strong>x</strong></strong>`, or a bold span inside a
  // <strong>, is still one bold mark — not two, which the serialiser would write back as two tags.
  const add = (type: string, attrs?: Parameters<typeof createMark>[1]) => {
    if (!marks.some(m => m.type === type)) marks.push(createMark(type, attrs));
  };
  const replace = (type: string, attrs: Parameters<typeof createMark>[1]) => {
    const at = marks.findIndex(m => m.type === type);
    if (at >= 0) marks.splice(at, 1);
    marks.push(createMark(type, attrs));
  };

  // Tag-based marks
  // A <b> whose own weight is normal never gets here: paste-clean unwraps it (#1846).
  if (tag === 'strong' || tag === 'b') add('bold');
  if (tag === 'em' || tag === 'i') add('italic');
  if (tag === 'u') add('underline');
  if (tag === 's' || tag === 'del' || tag === 'strike') add('strike');
  if (tag === 'code') add('code');
  if (tag === 'a') {
    add('link', {
      href: safeHref(el.getAttribute('href') ?? ''),
      title: el.getAttribute('title') ?? '',
      // A new tab is the one target the editor writes (#1697); any other is not kept.
      target: el.getAttribute('target') === '_blank' ? '_blank' : '',
    });
  }
  if (tag === 'mark') {
    const color = chosenColor(style.backgroundColor, 'background');
    add('highlight', color ? { color } : undefined);
  }
  if (tag === 'sub') add('subscript');
  if (tag === 'sup') add('superscript');
  // A colour on inline text: the toolbar's colours (#1696), and the ones pasted text carries. Only
  // on a span: Word puts a colour on its paragraphs too.
  if (tag === 'span') {
    const color = chosenColor(style.color, 'text');
    if (color) add('textColor', { color });
    const background = chosenColor(style.backgroundColor, 'background');
    if (background) add('highlight', { color: background });
    // The theme's size and family the editor writes (#1863), and a paste's mapped to them in the
    // cleanup. The innermost wins: text has one size and one family.
    const size = storedFontSize(el.getAttribute('data-pdx-size'));
    if (size) replace('fontSize', { size });
    const family = storedFontFamily(el.getAttribute('data-pdx-font'));
    if (family) replace('fontFamily', { family });
  }

  return marks;
}

function childrenToNodes(el: Element, schema: Schema, marks: readonly Mark[]): DocNode[] {
  const nodes: DocNode[] = [];
  for (const child of el.childNodes) {
    const converted = domNodeToModel(child, schema, marks);
    if (converted) nodes.push(...converted);
  }
  return nodes;
}

/** `marks` are this element's marks, already resolved by domNodeToModel — resolving them again here
 *  would add every tag mark twice, so setHTML(getHTML()) would double <strong> on each round. */
function inlineChildren(el: HTMLElement, schema: Schema, marks: readonly Mark[]): DocNode[] | null {
  const nodes: DocNode[] = [];
  for (const child of el.childNodes) {
    const converted = domNodeToModel(child, schema, marks);
    if (converted) nodes.push(...converted);
  }
  return nodes.length > 0 ? nodes : null;
}

function listItemsToNodes(el: Element, schema: Schema, marks: readonly Mark[]): DocNode[] {
  const items: DocNode[] = [];
  for (const child of el.children) {
    if (child.tagName.toLowerCase() === 'li') {
      items.push(createNode('listItem', {}, ensureBlockContent(childrenToNodes(child, schema, marks))));
    }
  }
  return items;
}

/**
 * A list whose items each start with a checkbox is a task list (#1844), whatever its class: the
 * editor's `task-list`, GitHub's `contains-task-list`.
 */
function isTaskList(ul: Element): boolean {
  const items = Array.from(ul.children).filter(c => c.tagName.toLowerCase() === 'li');
  return items.length > 0 && items.length === ul.children.length && items.every(li => leadingCheckbox(li) !== null);
}

/** The checkbox an item starts with, nothing but whitespace before it, or null. */
function leadingCheckbox(li: Element): Element | null {
  for (const child of li.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? '').trim()) continue;
    if (child.nodeType !== Node.ELEMENT_NODE) return null;
    const el = child as Element;
    return el.tagName.toLowerCase() === 'input' && el.getAttribute('type')?.toLowerCase() === 'checkbox' ? el : null;
  }
  return null;
}

/** A task list's items: the checked state read from each box, the box itself not content. */
function taskItemsToNodes(ul: Element, schema: Schema, marks: readonly Mark[]): DocNode[] {
  const items: DocNode[] = [];
  for (const li of Array.from(ul.children)) {
    const box = leadingCheckbox(li)!;
    const checked = box.hasAttribute('checked');
    box.remove();
    // The space a source puts between its box and the text is layout: `<input> done` is "done".
    const first = li.firstChild;
    if (first?.nodeType === Node.TEXT_NODE) first.textContent = (first.textContent ?? '').trimStart();
    items.push(createNode('taskItem', { checked }, ensureBlockContent(childrenToNodes(li, schema, marks))));
  }
  return items;
}

/**
 * The video a paragraph is (#1872): a link alone in it, marked `data-pdx-embed` with a provider on the
 * allow-list and an id that is that provider's. Anything else is the paragraph it looks like.
 */
function embedIn(p: Element): ReturnType<typeof parseEmbedAttr> {
  const content = Array.from(p.childNodes).filter((n) => n.nodeType !== Node.TEXT_NODE || (n.textContent ?? '').trim() !== '');
  const link = content.length === 1 && content[0].nodeType === Node.ELEMENT_NODE ? content[0] as Element : null;
  if (!link || link.tagName.toLowerCase() !== 'a') return null;
  return parseEmbedAttr(link.getAttribute('data-pdx-embed'));
}

/** An image's `width` attribute as the pixels the model holds, or null when it has none. */
function imageWidth(img: Element): number | null {
  const width = parseInt(img.getAttribute('width') ?? '', 10);
  return Number.isFinite(width) && width > 0 ? width : null;
}

/** The image a figure holds, with its alignment and caption; nothing when the picture has no source. */
function figureImage(figure: Element, img: Element): DocNode[] | null {
  const src = img.getAttribute('src') ?? '';
  if (!src) return null;
  const align = figure.getAttribute('data-pdx-align') ?? '';
  const caption = Array.from(figure.children).find(c => c.tagName.toLowerCase() === 'figcaption');
  return [createNode('image', {
    src,
    alt: img.getAttribute('alt'),
    title: img.getAttribute('title') ?? '',
    width: imageWidth(img),
    align: IMAGE_ALIGN.has(align) ? align : 'center',
    caption: caption?.textContent ?? '',
  })];
}

function convertTable(el: Element, schema: Schema, marks: readonly Mark[]): DocNode {
  const rows: DocNode[] = [];
  const trs = el.querySelectorAll('tr');
  for (const tr of trs) {
    const cells: DocNode[] = [];
    for (const cell of tr.children) {
      const tag = cell.tagName.toLowerCase();
      const isHeader = tag === 'th';
      const colspan = parseInt(cell.getAttribute('colspan') ?? '1');
      const rowspan = parseInt(cell.getAttribute('rowspan') ?? '1');
      // A cell's background (#1862): the sanitizer kept the style only when it is a colour.
      const background = chosenColor((cell as HTMLElement).style?.backgroundColor ?? '', 'background');
      cells.push(createNode('tableCell', { header: isHeader, colspan, rowspan, ...(background ? { background } : {}) },
        ensureBlockContent(childrenToNodes(cell, schema, marks)),
      ));
    }
    rows.push(createNode('tableRow', {}, cells));
  }
  const table = createNode('table', {}, rows);
  const widths = colgroupWidths(el, tableMap(table).width);
  return widths ? createNode('table', { colWidths: widths }, rows) : table;
}

/** The columns' widths a colgroup gives as percentages (#1862), when it gives one for each column. */
function colgroupWidths(table: Element, width: number): number[] | null {
  const cols = Array.from(table.querySelectorAll(':scope > colgroup > col'));
  if (cols.length === 0 || cols.length !== width) return null;
  const widths = cols.map((col) => /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(col.getAttribute('width') ?? '')?.[1]).map(Number);
  return widths.every((w) => w > 0) ? normalizeWidths(widths) : null;
}

/** Ensure content has at least one block node (wrap inline in paragraph) */
function ensureBlockContent(nodes: DocNode[]): DocNode[] {
  if (nodes.length === 0) return [createNode('paragraph', {}, [createText('')])];

  // Check if all nodes are inline
  const allInline = nodes.every(n => n.type === 'text' || isInlineNode(n));
  if (allInline) return [createNode('paragraph', {}, nodes)];

  return nodes;
}
