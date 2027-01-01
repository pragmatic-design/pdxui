// pdx-rich-text waits for its tokenizer before it builds an editor whose first document has a code
// block that names a language: when the editor says it is ready, the code is drawn with its colours,
// and was never drawn without. Alone in its file, so that nothing else has loaded the tokenizer.

import { describe, it, expect, afterEach } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import { codeHighlightPart, namesCodeLanguage } from '../../src/rich-text/view/code-highlight-part';

type Editor = HTMLElement & { value: unknown; output: string };
const code = (language: string) => ({ type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
    { type: 'codeBlock', attrs: { language }, content: [{ type: 'text', text: 'const a = 1;' }] },
] });

afterEach(() => { document.body.innerHTML = ''; });

describe('a value that names a code language', () => {
    it('is told without parsing it, as JSON, as HTML and as Markdown', () => {
        expect(namesCodeLanguage(code('javascript'))).toBe(true);
        expect(namesCodeLanguage(code(''))).toBe(false);
        expect(namesCodeLanguage('<pre><code class="language-ts">let a</code></pre>')).toBe(true);
        expect(namesCodeLanguage('<pre><code>let a</code></pre><p>a language of its own</p>')).toBe(false);
        expect(namesCodeLanguage('Text\n\n```ts\nlet a\n```')).toBe(true);
        expect(namesCodeLanguage('Text\n\n```\nlet a\n```\n')).toBe(false);
        expect(namesCodeLanguage(''), 'an empty value').toBe(false);
        expect(namesCodeLanguage(null)).toBe(false);
    });
});

describe('pdx-rich-text with a code block in its first document', () => {
    it('is ready with the code coloured, and never drew it without', async () => {
        expect(codeHighlightPart.loaded, 'the tokenizer is not loaded before any editor asks').toBeNull();
        const el = document.createElement('pdx-rich-text') as Editor;
        el.value = code('javascript');
        // Every state the code block is in, from the first: a block drawn as plain text and coloured
        // later would show here as a `<code>` with no token in it.
        const seen: boolean[] = [];
        const watch = new MutationObserver(() => {
            const block = el.querySelector('pre code');
            if (block && block.textContent) seen.push(block.querySelector('.pdx-hl-keyword') !== null);
        });
        watch.observe(el, { subtree: true, childList: true });
        const ready = new Promise<void>((done) => el.addEventListener('pdx-ready', () => done(), { once: true }));
        document.body.appendChild(el);
        await ready;
        watch.disconnect();
        expect(codeHighlightPart.loaded, 'the tokenizer arrived before the editor was ready').not.toBeNull();
        expect(el.querySelector('pre code .pdx-hl-keyword')?.textContent).toBe('const');
        expect(seen.length, 'the code block was seen being drawn').toBeGreaterThan(0);
        expect(seen.every(Boolean), 'the code was drawn without its colours first').toBe(true);
    }, 60_000);
});
