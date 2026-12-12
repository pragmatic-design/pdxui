// ── Input Rules ───────────────────────────────────────────────────
// Auto-replace patterns triggered by typing. Markdown shortcuts.
// Each rule matches text before cursor + the just-typed character; the view inserts that character
// before the rule runs, so `to - from` is the length of what the rule matched in the document.
// The block shortcuts are here; the inline marks and the autolink are in input-rules-inline.ts.

import type { InputRule, Extension } from '../state/plugin.js';
import { createNode, createText, nodeSize, isText } from '../model/node.js';
import type { DocNode } from '../model/types.js';
import { SUPPORTED_LANGUAGES, LANGUAGE_ALIASES } from '../extensions/code-highlight.js';
import { inlineInputRules } from './input-rules-inline.js';

/** Standard markdown-like input rules */
export function markdownInputRules(): InputRule[] {
  return [
    // # → H1, ## → H2, ### → H3, etc.
    {
      pattern: /^(#{1,6})\s$/,
      handler: (state, match, from, to) => {
        const level = match[1].length;
        return (tr) => {
          const result = transformBlock(state.doc, from, to - from, (inline) => {
            return {
              node: createNode('heading', { level }, orEmpty(inline)),
              cursorOffset: 1 + inlineSize(inline),
            };
          });
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // > → blockquote
    {
      pattern: /^>\s$/,
      handler: (state, _match, from, to) => {
        return (tr) => {
          const result = transformBlock(state.doc, from, to - from, (inline) => {
            const innerP = createNode('paragraph', {}, orEmpty(inline));
            return { node: createNode('blockquote', {}, [innerP]), cursorOffset: 2 + inlineSize(inline) };
          });
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // - or * → bullet list
    {
      pattern: /^[-*]\s$/,
      handler: (state, _match, from, to) => {
        return (tr) => {
          const result = transformBlock(state.doc, from, to - from, (inline) => {
            const innerP = createNode('paragraph', {}, orEmpty(inline));
            return { node: createNode('bulletList', {}, [createNode('listItem', {}, [innerP])]), cursorOffset: 3 + inlineSize(inline) };
          });
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // 1. → ordered list
    {
      pattern: /^(\d+)\.\s$/,
      handler: (state, match, from, to) => {
        const start = parseInt(match[1], 10);
        return (tr) => {
          const result = transformBlock(state.doc, from, to - from, (inline) => {
            const innerP = createNode('paragraph', {}, orEmpty(inline));
            return { node: createNode('orderedList', { start }, [createNode('listItem', {}, [innerP])]), cursorOffset: 3 + inlineSize(inline) };
          });
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // ``` and an optional language, then a space or Enter → code block. The language is a supported
    // one or its alias; anything else gives a code block with none.
    {
      pattern: /^```([A-Za-z0-9+#-]*)[ \n]$/,
      enter: 'replace',
      handler: (state, match, from, to) => {
        const language = codeLanguage(match[1]);
        return (tr) => {
          const result = transformBlock(state.doc, from, to - from, (inline) => {
            // A code block holds plain text: the marks of what followed the fence are dropped.
            const text = inline.map(c => c.text ?? '').join('');
            return {
              node: createNode('codeBlock', { language }, [createText(text)]),
              cursorOffset: 1,
            };
          });
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // [ ] or [x] → a task item, unchecked or checked: the paragraph becomes one, and so does the
    // bullet item it starts.
    {
      pattern: /^\[([ xX])\] $/,
      handler: (state, match, from, to) => {
        const checked = match[1] !== ' ';
        return (tr) => {
          const result = makeTaskItem(state.doc, from, to - from, checked);
          if (!result) return;
          tr.setMeta('replaceDoc', result.doc);
          tr.setMeta('historySel', { anchor: result.cursor, head: result.cursor, type: 'text' as const });
        };
      },
    },

    // --- → horizontal rule
    {
      pattern: /^---$/,
      handler: (state, _match, from, _to) => {
        return (tr) => {
          const doc = state.doc;
          let offset = 0;
          const newChildren: DocNode[] = [];
          let cursorPos = 1;
          for (const child of doc.content) {
            const size = nodeSize(child);
            const childEnd = offset + size;
            if (from >= offset && from < childEnd && child.type === 'paragraph') {
              newChildren.push(createNode('horizontalRule'));
              const emptyP = createNode('paragraph', {}, [createText('')]);
              cursorPos = offset + 1 + 1; // after HR + inside new paragraph
              newChildren.push(emptyP);
            } else {
              newChildren.push(child);
            }
            offset = childEnd;
          }
          tr.setMeta('replaceDoc', createNode(doc.type, doc.attrs, newChildren, doc.marks));
          tr.setMeta('historySel', { anchor: cursorPos, head: cursorPos, type: 'text' as const });
        };
      },
    },

    ...inlineInputRules(),
  ];
}

/** A supported language for a fence's name, or '' when it names none. */
function codeLanguage(name: string): string {
  const lower = name.toLowerCase();
  if ((SUPPORTED_LANGUAGES as readonly string[]).includes(lower)) return lower;
  return LANGUAGE_ALIASES[lower] ?? '';
}

/** The inline content, or one empty text node when there is none (a textblock is never childless). */
function orEmpty(inline: readonly DocNode[]): DocNode[] {
  return inline.length ? [...inline] : [createText('')];
}

function inlineSize(inline: readonly DocNode[]): number {
  return inline.reduce((sum, n) => sum + nodeSize(n), 0);
}

/**
 * The inline content of a paragraph without its first `prefixLen` positions: text nodes keep their
 * marks and inline atoms stay, so a shortcut typed before bold text leaves it bold (#1854).
 */
function afterPrefix(content: readonly DocNode[], prefixLen: number): DocNode[] {
  const out: DocNode[] = [];
  let skip = prefixLen;
  for (const child of content) {
    if (skip === 0) {
      if (!isText(child) || child.text) out.push(child);
      continue;
    }
    if (isText(child)) {
      const text = child.text ?? '';
      if (skip >= text.length) { skip -= text.length; continue; }
      out.push(createText(text.slice(skip), child.marks));
      skip = 0;
    } else {
      skip = Math.max(0, skip - nodeSize(child));
    }
  }
  return out;
}

/** Helper: find paragraph at `from` (recursively), strip prefix, transform into new node.
 *  Returns a new doc with the paragraph replaced and the cursor position. */
function transformBlock(
  doc: DocNode, from: number, prefixLen: number,
  transform: (inline: DocNode[]) => { node: DocNode; cursorOffset: number },
): { doc: DocNode; cursor: number } {
  const result = transformBlockInner(doc, from, prefixLen, transform, 0);
  return { doc: result.node, cursor: result.cursor };
}

function transformBlockInner(
  node: DocNode, from: number, prefixLen: number,
  transform: (inline: DocNode[]) => { node: DocNode; cursorOffset: number },
  baseOffset: number,
): { node: DocNode; cursor: number; found: boolean } {
  let offset = 0;
  const newChildren: DocNode[] = [];
  let cursor = 1;
  let found = false;

  for (const child of node.content) {
    const size = nodeSize(child);
    const childEnd = offset + size;
    const absStart = baseOffset + offset;
    const absEnd = baseOffset + childEnd;

    if (!found && from >= absStart && from < absEnd) {
      if (child.type === 'paragraph') {
        // Found the paragraph — transform it, keeping the inline content after the prefix
        const { node: newNode, cursorOffset } = transform(afterPrefix(child.content, prefixLen));
        cursor = absStart + cursorOffset;
        newChildren.push(newNode);
        found = true;
      } else if (!isText(child) && child.content.length > 0) {
        // Recurse into wrapper blocks (blockquote, list, etc.)
        const inner = transformBlockInner(child, from, prefixLen, transform, absStart + 1);
        if (inner.found) {
          newChildren.push(inner.node);
          cursor = inner.cursor;
          found = true;
        } else {
          newChildren.push(child);
        }
      } else {
        newChildren.push(child);
      }
    } else {
      newChildren.push(child);
    }
    offset = childEnd;
  }

  return {
    node: createNode(node.type, node.attrs, newChildren, node.marks),
    cursor,
    found,
  };
}

/** A node on the way from the doc down to the paragraph at a position, with where it starts. */
interface PathStep { readonly node: DocNode; readonly start: number; readonly index: number }

/** The nodes from the doc's child down to the paragraph that contains `pos`, or null. */
function pathTo(doc: DocNode, pos: number): PathStep[] | null {
  const path: PathStep[] = [];
  let container = doc;
  let base = 0;
  for (;;) {
    let offset = base;
    let step: PathStep | null = null;
    for (let index = 0; index < container.content.length; index++) {
      const child = container.content[index];
      const size = nodeSize(child);
      if (pos > offset && pos < offset + size && !isText(child)) { step = { node: child, start: offset, index }; break; }
      offset += size;
    }
    if (!step) return null;
    path.push(step);
    if (step.node.type === 'paragraph') return path;
    container = step.node;
    base = step.start + 1;
  }
}

/** `container` with its child at `index` replaced by `nodes`. */
function withChildren(container: DocNode, index: number, nodes: readonly DocNode[]): DocNode {
  const content = [...container.content.slice(0, index), ...nodes, ...container.content.slice(index + 1)];
  return createNode(container.type, container.attrs, content, container.marks);
}

/**
 * Turn the paragraph at `from` into a task item: the item of a bullet list it is the first child of
 * (the list is split around it), otherwise the paragraph itself, wrapped in a task list.
 */
function makeTaskItem(doc: DocNode, from: number, prefixLen: number, checked: boolean): { doc: DocNode; cursor: number } | null {
  const path = pathTo(doc, from);
  if (!path) return null;
  const pIndex = path.length - 1;
  const paragraph = path[pIndex].node;
  const newParagraph = createNode('paragraph', paragraph.attrs, orEmpty(afterPrefix(paragraph.content, prefixLen)));

  const item = path[pIndex - 1];
  const list = path[pIndex - 2];
  let replaceDepth: number;
  let replacement: DocNode[];
  let cursor: number;
  if (item && list && item.node.type === 'listItem' && list.node.type === 'bulletList' && item.node.content[0] === paragraph) {
    const taskItem = createNode('taskItem', { checked }, [newParagraph, ...item.node.content.slice(1)]);
    const before = list.node.content.slice(0, item.index);
    const after = list.node.content.slice(item.index + 1);
    replacement = [];
    let at = list.start;
    if (before.length) {
      const head = createNode('bulletList', list.node.attrs, before);
      replacement.push(head);
      at += nodeSize(head);
    }
    replacement.push(createNode('taskList', {}, [taskItem]));
    if (after.length) replacement.push(createNode('bulletList', list.node.attrs, after));
    replaceDepth = pIndex - 2;
    cursor = at + 3; // inside taskList, taskItem, paragraph
  } else {
    replacement = [createNode('taskList', {}, [createNode('taskItem', { checked }, [newParagraph])])];
    replaceDepth = pIndex;
    cursor = path[pIndex].start + 3;
  }

  // Rebuild from the replaced node up to the doc.
  const parentDepth = replaceDepth - 1;
  let rebuilt = parentDepth >= 0
    ? withChildren(path[parentDepth].node, path[replaceDepth].index, replacement)
    : withChildren(doc, path[replaceDepth].index, replacement);
  if (parentDepth < 0) return { doc: rebuilt, cursor };
  for (let d = parentDepth - 1; d >= 0; d--) {
    rebuilt = withChildren(path[d].node, path[d + 1].index, [rebuilt]);
  }
  return { doc: withChildren(doc, path[0].index, [rebuilt]), cursor };
}

/** Input rules extension */
export const MarkdownShortcuts: Extension = {
  name: 'markdownShortcuts',
  inputRules: () => markdownInputRules(),
};
