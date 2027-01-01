// The tokenizer that colours a code block, with the vocabulary of each language: a part of the view.
// A document with no code never needs it, and most have none: the view loads it when it draws a code
// block that names a language, and asks for it at idle otherwise, so the first code block an author
// types finds it there.

import { lazyPart } from '../../shared/lazy-part';

export const codeHighlightPart = lazyPart(() => import('../extensions/code-highlight.js'));
