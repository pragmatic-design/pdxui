// ── Markdown Serializer ───────────────────────────────────────
// CommonMark-compatible conversion from DocNode to Markdown, with the GFM extensions: task lists,
// strikethrough, tables. The parser is markdown-parse.ts: getMarkdown() and every edit with
// output="markdown" write synchronously, while reading Markdown can wait for a chunk (#1870).

import { sanitizeUrl, sanitizeMediaUrl } from '@pdxui/core';
import type { DocNode, Mark } from '../model/types.js';
import { isText, isInlineAtom, inlineAtomText } from '../model/node.js';
import { isEmbed, embedLinkUrl } from '../extensions/embed-providers.js';

// ── Serialize (DocNode → Markdown) ────────────────────────────

export function toMarkdown(doc: DocNode): string {
  // One blank line between blocks and a newline at the end: each block ends with its own newline,
  // which a join on top of it doubled into two blank lines (#1870).
  return doc.content.map(node => nodeToMD(node, 0).replace(/\n+$/, '')).join('\n\n') + '\n';
}

function nodeToMD(node: DocNode, indent: number): string {
  if (isText(node)) return inlineToMD(node.text!, node.marks);

  switch (node.type) {
    case 'paragraph':
      return contentToMD(node) + '\n';

    case 'heading': {
      const level = node.attrs.level as number;
      const prefix = '#'.repeat(level);
      return `${prefix} ${contentToMD(node)}\n`;
    }

    case 'blockquote': {
      const inner = node.content.map(c => nodeToMD(c, indent)).join('\n');
      return inner.split('\n').map(line => `> ${line}`).join('\n') + '\n';
    }

    case 'codeBlock': {
      const lang = node.attrs.language ?? '';
      const code = node.content.map(c => isText(c) ? c.text! : '').join('');
      return `\`\`\`${lang}\n${code}\n\`\`\`\n`;
    }

    case 'bulletList':
      return node.content.map(c => {
        const inner = nodeToMD(c, indent + 2).trimEnd();
        return `${'  '.repeat(indent / 2)}- ${inner}`;
      }).join('\n') + '\n';

    case 'orderedList': {
      const start = (node.attrs.start as number) ?? 1;
      return node.content.map((c, i) => {
        const inner = nodeToMD(c, indent + 3).trimEnd();
        return `${'  '.repeat(indent / 2)}${start + i}. ${inner}`;
      }).join('\n') + '\n';
    }

    case 'taskList':
      return node.content.map(c => {
        const checked = c.attrs.checked ? 'x' : ' ';
        const inner = c.content.map(cc => contentToMD(cc)).join('').trimEnd();
        return `- [${checked}] ${inner}`;
      }).join('\n') + '\n';

    case 'listItem':
    case 'taskItem':
      return node.content.map(c => nodeToMD(c, indent)).join('').trimEnd();

    case 'image': {
      const alt = node.attrs.alt ?? '';
      // An image src gets the media policy on the way out, as a link's href gets sanitizeUrl (#1785).
      const src = sanitizeMediaUrl(node.attrs.src) ?? '';
      const title = node.attrs.title ? ` "${node.attrs.title}"` : '';
      return `![${alt}](${src}${title})\n`;
    }

    // A video (#1872) is its provider's link: Markdown has no embed, and reads it back as a link.
    case 'embed': {
      const { provider, id } = node.attrs;
      if (!isEmbed(provider, id)) return '';
      const link = embedLinkUrl({ provider, id: id as string });
      return `[${link}](${link})\n`;
    }

    case 'horizontalRule':
      return '---\n';

    case 'hardBreak':
      return '  \n'; // two trailing spaces + newline

    case 'table':
      return tableToMD(node);

    default:
      return contentToMD(node) + '\n';
  }
}

function contentToMD(node: DocNode): string {
  return node.content.map(c => {
    if (isText(c)) return inlineToMD(c.text!, c.marks);
    if (c.type === 'hardBreak') return '  \n';
    // Markdown has no mention or variable: the text they show, `@Mara Rossi`, `{{customer.name}}` (#1699).
    // A variable is read back from it (#1870); a mention stays text, its id has no place here.
    if (isInlineAtom(c)) return inlineAtomText(c);
    return nodeToMD(c, 0);
  }).join('');
}

function inlineToMD(text: string, marks: readonly Mark[]): string {
  let result = text;
  // Apply marks in reverse (innermost first)
  for (const mark of marks) {
    switch (mark.type) {
      case 'bold': result = `**${result}**`; break;
      case 'italic': result = `*${result}*`; break;
      case 'strike': result = `~~${result}~~`; break;
      case 'code': result = `\`${result}\``; break;
      case 'link': result = `[${result}](${sanitizeUrl(mark.attrs.href as string) ?? ''})`; break;
      case 'highlight': result = `==${result}==`; break;
      // underline, subscript, superscript have no MD equivalent
    }
  }
  return result;
}

function tableToMD(node: DocNode): string {
  const rows = node.content;
  if (rows.length === 0) return '';

  const lines: string[] = [];
  for (let r = 0; r < rows.length; r++) {
    const cells = rows[r].content.map(cell => {
      return cell.content.map(c => contentToMD(c)).join('').trim();
    });
    lines.push(`| ${cells.join(' | ')} |`);

    // Header separator after first row
    if (r === 0) {
      lines.push(`| ${cells.map(() => '---').join(' | ')} |`);
    }
  }

  return lines.join('\n') + '\n';
}
