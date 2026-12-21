// ── HTML Serializer / Deserializer ────────────────────────────────
// Convert between DocNode tree and HTML strings.
// Uses the clipboard module for DOM→model conversion.
//
// toHTML is the editor's one serializer (#1844): getHTML(), the `html` output, the source view and a
// copy all call it, and parseClipboardHTML reads back every attribute it writes.

import { sanitizeUrl, sanitizeMediaUrl } from '@pdxui/core';
import type { DocNode, Mark } from '../model/types.js';
import { createNode, createText, isText, isInlineNode, inlineAtomText } from '../model/node.js';
import { parseClipboardHTML, IMAGE_ALIGN } from '../view/clipboard.js';
import { textAlignStyle } from '../commands/align.js';
import { storedIndent } from '../model/block-format.js';
import { storedFontFamily, storedFontSize, storedLineHeight } from '../model/font-format.js';
import { listTypeAttr } from '../model/list-style.js';
import { tableMap, hasHeaderRow, cellRole, columnWidths } from '../table/table-map.js';
import { isColorValue } from '../../shared/sanitize.js';
import type { Schema } from '../model/schema.js';
import { isEmbed, embedLinkUrl } from '../extensions/embed-providers.js';
import { defaultSchema } from '../model/schema.js';

/**
 * Serialize nodes to an HTML string: the document's content, or a slice of it for a copy. Two blocks
 * side by side are joined with a newline; inline nodes, which a slice can start or end with, are not,
 * since a newline between them would be read back as a space.
 */
export function toHTML(nodes: readonly DocNode[]): string {
  let html = '';
  for (let i = 0; i < nodes.length; i++) {
    if (i > 0 && isBlock(nodes[i - 1]) && isBlock(nodes[i])) html += '\n';
    html += nodeToHTML(nodes[i]);
  }
  return html;
}

function isBlock(node: DocNode): boolean {
  return !isText(node) && !isInlineNode(node);
}

function nodeToHTML(node: DocNode): string {
  if (isText(node)) {
    let html = escapeHTML(node.text!);
    for (let i = node.marks.length - 1; i >= 0; i--) {
      html = wrapMark(node.marks[i], html);
    }
    return html;
  }

  if (node.type === 'table') return tableToHTML(node);
  const children = node.content.map(nodeToHTML).join('');
  return wrapNodeTag(node, children);
}

/**
 * A table, with what its cells are by their place in it (#1862): the columns' widths as a colgroup, a
 * header in the first column as a row header, and each cell's background.
 */
function tableToHTML(table: DocNode): string {
  const map = tableMap(table);
  const headerRow = hasHeaderRow(map);
  const widths = columnWidths(table, map.width);
  const colgroup = widths ? `<colgroup>${widths.map((w) => `<col width="${w}%">`).join('')}</colgroup>` : '';
  let i = 0;
  const rows = table.content.map((row) => `<tr>${row.content.map(() => {
    const cell = map.cells[i++];
    const tag = cell.node.attrs.header ? 'th' : 'td';
    const attrs: string[] = [];
    if (cell.colspan > 1) attrs.push(`colspan="${cell.colspan}"`);
    if (cell.rowspan > 1) attrs.push(`rowspan="${cell.rowspan}"`);
    if (cellRole(map, cell, headerRow) === 'rowheader') attrs.push('scope="row"');
    const background = cell.node.attrs.background;
    if (typeof background === 'string' && isColorValue(background)) attrs.push(`style="background-color: ${escapeAttr(background)}"`);
    const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
    return `<${tag}${attrStr}>${cell.node.content.map(nodeToHTML).join('')}</${tag}>`;
  }).join('')}</tr>`).join('');
  return `<table>${colgroup}${rows}</table>`;
}

function wrapNodeTag(node: DocNode, children: string): string {
  switch (node.type) {
    case 'doc': return children;
    case 'paragraph': return `<p${blockAttrs(node.attrs)}>${children}</p>`;
    case 'heading': return `<h${node.attrs.level}${blockAttrs(node.attrs)}>${children}</h${node.attrs.level}>`;
    case 'blockquote': return `<blockquote>${children}</blockquote>`;
    case 'codeBlock': {
      const lang = node.attrs.language ? ` class="language-${node.attrs.language}"` : '';
      return `<pre><code${lang}>${children}</code></pre>`;
    }
    // A list's style as the type attribute (#1856), which a browser draws without a stylesheet.
    case 'bulletList': return `<ul${listTypeAttr(node.type, node.attrs)}>${children}</ul>`;
    case 'orderedList': {
      const { start } = node.attrs;
      const at = typeof start === 'number' && start !== 1 ? ` start="${start}"` : '';
      return `<ol${at}${listTypeAttr(node.type, node.attrs)}>${children}</ol>`;
    }
    case 'taskList': return `<ul class="task-list">${children}</ul>`;
    case 'listItem': return `<li>${children}</li>`;
    case 'taskItem': {
      const checked = node.attrs.checked ? ' checked' : '';
      return `<li class="task-item"><input type="checkbox"${checked} disabled />${children}</li>`;
    }
    case 'image': {
      // The media policy, as the link mark below gets sanitizeUrl: a node made by hand is not trusted (#1785).
      const attrs = [`src="${escapeAttr(sanitizeMediaUrl(node.attrs.src) ?? '')}"`];
      // alt="" is a decorative image; no alt at all, one whose text alternative was never given (#1697).
      if (node.attrs.alt != null) attrs.push(`alt="${escapeAttr(node.attrs.alt as string)}"`);
      if (node.attrs.title) attrs.push(`title="${escapeAttr(node.attrs.title as string)}"`);
      if (node.attrs.width) attrs.push(`width="${escapeAttr(String(node.attrs.width))}"`);
      // Always a figure: it carries the alignment, a keyword the parser reads back (#1844).
      const align = IMAGE_ALIGN.has(node.attrs.align as string) ? node.attrs.align as string : 'center';
      const caption = node.attrs.caption ? `<figcaption>${escapeHTML(node.attrs.caption as string)}</figcaption>` : '';
      return `<figure data-pdx-align="${align}"><img ${attrs.join(' ')} />${caption}</figure>`;
    }
    // A video (#1872): its provider's link alone in a paragraph, marked with what it is: a plain link
    // wherever the value is shown outside the editor, never an iframe. A node made by hand whose id is
    // not its provider's writes nothing.
    case 'embed': {
      const { provider, id } = node.attrs;
      if (!isEmbed(provider, id)) return '';
      const link = escapeAttr(embedLinkUrl({ provider, id: id as string }));
      return `<p><a href="${link}" data-pdx-embed="${provider}:${id as string}">${link}</a></p>`;
    }
    case 'horizontalRule': return '<hr />';
    case 'hardBreak': return '<br />';
    // A mention and a variable (#1699): the text they show, in a span that says what they are.
    case 'mention': return `<span data-mention="${escapeAttr(String(node.attrs.id ?? ''))}">${escapeHTML(inlineAtomText(node))}</span>`;
    case 'variable': return `<span data-variable="${escapeAttr(String(node.attrs.key ?? ''))}">${escapeHTML(inlineAtomText(node))}</span>`;
    // A row or a cell copied alone, out of its table (a table itself is tableToHTML's).
    case 'tableRow': return `<tr>${children}</tr>`;
    case 'tableCell': return node.attrs.header ? `<th>${children}</th>` : `<td>${children}</td>`;
    default: return `<div>${children}</div>`;
  }
}

/**
 * A paragraph's or heading's format as attributes: its indent as `data-pdx-indent` and its line height as
 * `data-pdx-leading`, which the editor's stylesheet draws and the parser reads back (#1855, #1863), then
 * its alignment.
 */
function blockAttrs(attrs: DocNode['attrs']): string {
  const indent = storedIndent(attrs.indent);
  const leading = storedLineHeight(attrs.lineHeight);
  return (indent ? ` data-pdx-indent="${indent}"` : '') + (leading ? ` data-pdx-leading="${leading}"` : '') + textAlignStyle(attrs);
}

function wrapMark(mark: Mark, html: string): string {
  switch (mark.type) {
    case 'bold': return `<strong>${html}</strong>`;
    case 'italic': return `<em>${html}</em>`;
    case 'underline': return `<u>${html}</u>`;
    case 'strike': return `<s>${html}</s>`;
    case 'code': return `<code>${html}</code>`;
    case 'link': {
      const attrs = [`href="${escapeAttr(sanitizeUrl(mark.attrs.href as string) ?? '')}"`];
      if (mark.attrs.title) attrs.push(`title="${escapeAttr(mark.attrs.title as string)}"`);
      // A link that opens in a new tab gives that tab no hold on this page (#1697).
      if (mark.attrs.target === '_blank') attrs.push('target="_blank"', 'rel="noopener noreferrer"');
      return `<a ${attrs.join(' ')}>${html}</a>`;
    }
    case 'highlight': return mark.attrs.color && mark.attrs.color !== 'yellow'
      ? `<mark style="background-color:${escapeAttr(mark.attrs.color as string)}">${html}</mark>` : `<mark>${html}</mark>`;
    case 'textColor': return `<span style="color:${escapeAttr(mark.attrs.color as string)}">${html}</span>`;
    // The theme's sizes and families (#1863): a value outside the list is not written.
    case 'fontSize': { const size = storedFontSize(mark.attrs.size); return size ? `<span data-pdx-size="${size}">${html}</span>` : html; }
    case 'fontFamily': { const family = storedFontFamily(mark.attrs.family); return family ? `<span data-pdx-font="${family}">${html}</span>` : html; }
    case 'subscript': return `<sub>${html}</sub>`;
    case 'superscript': return `<sup>${html}</sup>`;
    default: return html;
  }
}

/** Parse HTML string to document */
export function fromHTML(html: string, schema?: Schema): DocNode {
  const s = schema ?? defaultSchema;
  const content = parseClipboardHTML(html, s);
  return createNode('doc', {}, content.length > 0 ? content : [createNode('paragraph', {}, [createText('')])]);
}

function escapeHTML(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}
