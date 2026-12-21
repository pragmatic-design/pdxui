// ── Markdown Parser ───────────────────────────────────────────
// Markdown → DocNode, the counterpart of markdown.ts's toMarkdown. A chunk of its own (#1870): it is
// loaded only when an editor reads Markdown — a Markdown value or setMarkdown().

import { sanitizeUrl, sanitizeMediaUrl } from '@pdxui/core';
import type { DocNode } from '../model/types.js';
import { createNode, createText, isText } from '../model/node.js';
import { createMark } from '../model/mark.js';

// ── Deserialize (Markdown → DocNode) ──────────────────────────

export function fromMarkdown(md: string): DocNode {
  const lines = md.split('\n');
  const nodes: DocNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Empty line → skip
    if (!line.trim()) { i++; continue; }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      nodes.push(createNode('heading', { level: headingMatch[1].length }, parseInline(headingMatch[2])));
      i++; continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)$/.test(line.trim())) {
      nodes.push(createNode('horizontalRule'));
      i++; continue;
    }

    // Code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      nodes.push(createNode('codeBlock', { language: lang }, [createText(codeLines.join('\n'))]));
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      const inner = fromMarkdown(quoteLines.join('\n'));
      nodes.push(createNode('blockquote', {}, inner.content));
      continue;
    }

    // Task list
    if (/^- \[[ x]\] /.test(line)) {
      const items: DocNode[] = [];
      while (i < lines.length && /^- \[[ x]\] /.test(lines[i])) {
        const checked = lines[i][3] === 'x';
        const text = lines[i].slice(6);
        items.push(createNode('taskItem', { checked }, [createNode('paragraph', {}, parseInline(text))]));
        i++;
      }
      nodes.push(createNode('taskList', {}, items));
      continue;
    }

    // Bullet list
    if (/^[-*]\s/.test(line)) {
      const items: DocNode[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        const text = lines[i].replace(/^[-*]\s/, '');
        items.push(createNode('listItem', {}, [createNode('paragraph', {}, parseInline(text))]));
        i++;
      }
      nodes.push(createNode('bulletList', {}, items));
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: DocNode[] = [];
      const startNum = parseInt(line.match(/^(\d+)/)?.[1] ?? '1');
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        const text = lines[i].replace(/^\d+\.\s/, '');
        items.push(createNode('listItem', {}, [createNode('paragraph', {}, parseInline(text))]));
        i++;
      }
      nodes.push(createNode('orderedList', { start: startNum }, items));
      continue;
    }

    // Image
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      // An address the image may not load makes no image, as the HTML whitelist drops it (#1785).
      const src = sanitizeMediaUrl(imgMatch[2]);
      if (src) nodes.push(createNode('image', { alt: imgMatch[1], src, title: imgMatch[3] ?? '' }));
      i++; continue;
    }

    // Table
    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s-|]+\|$/.test(lines[i + 1]?.trim() ?? '')) {
      const tableRows: DocNode[] = [];
      // Header row
      tableRows.push(parseTableRow(line, true));
      i++; // skip header
      i++; // skip separator
      while (i < lines.length && lines[i].startsWith('|')) {
        tableRows.push(parseTableRow(lines[i], false));
        i++;
      }
      nodes.push(createNode('table', {}, tableRows));
      continue;
    }

    // Paragraph (default)
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      nodes.push(createNode('paragraph', {}, parseInline(paraLines.join('\n'))));
    }
  }

  return createNode('doc', {}, nodes.length > 0 ? nodes : [createNode('paragraph', {}, [createText('')])]);
}

function isBlockStart(line: string): boolean {
  return /^#{1,6}\s/.test(line) || /^[-*]\s/.test(line) || /^\d+\.\s/.test(line) ||
    line.startsWith('> ') || line.startsWith('```') || /^(?:---|\*\*\*|___)$/.test(line.trim()) ||
    line.startsWith('|') || /^- \[[ x]\] /.test(line);
}

function parseTableRow(line: string, header: boolean): DocNode {
  const cells = line.split('|').slice(1, -1).map(c => c.trim());
  const cellNodes = cells.map(text =>
    createNode('tableCell', { header }, [createNode('paragraph', {}, parseInline(text))]),
  );
  return createNode('tableRow', {}, cellNodes);
}

// ── Inline Parsing ────────────────────────────────────────────

function parseInline(text: string): DocNode[] {
  const nodes: DocNode[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    // Bold **text**
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
    if (boldMatch) {
      nodes.push(createText(boldMatch[1], [createMark('bold')]));
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic *text*
    const italicMatch = remaining.match(/^\*(.+?)\*/);
    if (italicMatch) {
      nodes.push(createText(italicMatch[1], [createMark('italic')]));
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Strike ~~text~~
    const strikeMatch = remaining.match(/^~~(.+?)~~/);
    if (strikeMatch) {
      nodes.push(createText(strikeMatch[1], [createMark('strike')]));
      remaining = remaining.slice(strikeMatch[0].length);
      continue;
    }

    // Code `text`
    const codeMatch = remaining.match(/^`(.+?)`/);
    if (codeMatch) {
      nodes.push(createText(codeMatch[1], [createMark('code')]));
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // Link [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      // An address the URL policy refuses makes no link, as the HTML whitelist drops it (#1870).
      const href = sanitizeUrl(linkMatch[2]);
      if (href) nodes.push(createText(linkMatch[1], [createMark('link', { href })]));
      else pushText(nodes, linkMatch[1]);
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Highlight ==text==
    const highlightMatch = remaining.match(/^==(.+?)==/);
    if (highlightMatch) {
      nodes.push(createText(highlightMatch[1], [createMark('highlight')]));
      remaining = remaining.slice(highlightMatch[0].length);
      continue;
    }

    // Hard break: two or more spaces at the end of a line
    const breakMatch = remaining.match(/^ {2,}\n/);
    if (breakMatch) {
      nodes.push(createNode('hardBreak'));
      remaining = remaining.slice(breakMatch[0].length);
      continue;
    }

    // A mail-merge variable, {{customer.name}} (#1870): its key is all it has. A code span was read
    // above, so one inside backticks stays text.
    const variableMatch = remaining.match(/^\{\{([\w.-]+)\}\}/);
    if (variableMatch) {
      nodes.push(createNode('variable', { key: variableMatch[1] }));
      remaining = remaining.slice(variableMatch[0].length);
      continue;
    }

    // Plain text, up to the next special character — and short of the spaces of a hard break
    const plainMatch = remaining.match(/^[^*~`[={\n]+/);
    if (plainMatch) {
      let plain = plainMatch[0];
      const rest = remaining.slice(plain.length);
      const trailing = plain.match(/ {2,}$/);
      if (trailing && rest.startsWith('\n')) plain = plain.slice(0, -trailing[0].length);
      if (plain) {
        pushText(nodes, plain);
        remaining = remaining.slice(plain.length);
        continue;
      }
    }

    // Consume single character
    pushText(nodes, remaining[0]);
    remaining = remaining.slice(1);
  }

  return nodes.length > 0 ? nodes : [createText('')];
}

/** Append unmarked text, joined to an unmarked text before it: `a = b` is one text, not three. */
function pushText(nodes: DocNode[], text: string): void {
  const last = nodes[nodes.length - 1];
  if (last && isText(last) && last.marks.length === 0) nodes[nodes.length - 1] = createText(last.text! + text);
  else nodes.push(createText(text));
}
