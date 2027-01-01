// The tokenizer that colours a code block, with the vocabulary of each language: a part of the view.
// A document with no code never needs it, and most have none: the view loads it when it draws a code
// block that names a language, and asks for it at idle otherwise, so the first code block an author
// types finds it there.

import { lazyPart } from '../../shared/lazy-part';

export const codeHighlightPart = lazyPart(() => import('../extensions/code-highlight.js'));

/**
 * Does a value, as the editor is given it, hold a code block that names a language? Read without
 * parsing it: a document as JSON by its nodes, HTML by the class the editor writes on a block's
 * `<code>`, Markdown by a fence with an info string. The component waits for the tokenizer before it
 * builds an editor on such a value, so the document is drawn once, with its colours; a `true` for a
 * value that turns out to have none costs the wait and nothing else.
 */
export function namesCodeLanguage(value: unknown): boolean {
  // Match: the class of a highlighted block (`language-ts`), or a Markdown fence followed by a
  // language (three backticks or tildes at the start of a line). Groups: none
  if (typeof value === 'string') return /\blanguage-[\w-]|^[ \t]*(?:```|~~~)[ \t]*[\w-]/m.test(value);
  if (!value || typeof value !== 'object') return false;
  const node = value as { type?: unknown; attrs?: { language?: unknown }; content?: unknown };
  if (node.type === 'codeBlock' && typeof node.attrs?.language === 'string' && node.attrs.language !== '') return true;
  return Array.isArray(node.content) && node.content.some(namesCodeLanguage);
}
