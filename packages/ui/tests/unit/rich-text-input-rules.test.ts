// The Markdown shortcuts of pdx-rich-text (#1854), typed through the view's own keydown and
// beforeinput listeners, the path a browser takes, and read back from the document.
//
// The demo pages promise `# ` and `## `, `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `> `,
// `- ` and `1. `; until #1854 only the block ones existed, and a block shortcut typed before bold
// text dropped the bold.
import { describe, it, expect, afterEach } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { createMark } from '../../src/rich-text/model/mark';
import { toHTML } from '../../src/rich-text/format/html';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content.length ? content : [createText('')]);
const docOf = (...children: DocNode[]): DocNode => createNode('doc', {}, children);
const empty = (): DocNode => docOf(para());

function viewWith(doc: DocNode, anchor = 1): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor) });
}

/** A keydown as the browser sends it; true when the editor took it (the browser then sends nothing more). */
function keydown(view: EditorView, key: string, mod = false): boolean {
    const e = new KeyboardEvent('keydown', { key, ctrlKey: mod, bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(e);
    return e.defaultPrevented;
}

function input(view: EditorView, inputType: string, data: string | null = null): void {
    const e = new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true });
    // Chromium's InputEvent has getTargetRanges(); happy-dom's does not.
    Object.defineProperty(e, 'getTargetRanges', { value: () => [] });
    view.contentDOM.dispatchEvent(e);
}

/** What a browser sends for each typed character: keydown, then beforeinput insertText. */
function type(view: EditorView, text: string): void {
    for (const ch of text) {
        if (keydown(view, ch)) continue;
        input(view, 'insertText', ch);
    }
}

function enter(view: EditorView): void {
    if (!keydown(view, 'Enter')) input(view, 'insertParagraph');
}

function backspace(view: EditorView): void {
    if (!keydown(view, 'Backspace')) input(view, 'deleteContentBackward');
}

const html = (view: EditorView): string => toHTML(view.state.doc.content);

afterEach(() => { document.body.innerHTML = ''; document.getSelection()?.removeAllRanges(); });

describe('pdx-rich-text — inline shortcuts', () => {
    it.each([
        ['**bold**', '<p><strong>bold</strong></p>'],
        ['__bold__', '<p><strong>bold</strong></p>'],
        ['*italic*', '<p><em>italic</em></p>'],
        ['_italic_', '<p><em>italic</em></p>'],
        ['`code`', '<p><code>code</code></p>'],
        ['~~gone~~', '<p><s>gone</s></p>'],
        ['a **b c** d', '<p>a <strong>b c</strong> d</p>'],
    ])('%s fires on its closing delimiter', (typed, expected) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toBe(expected);
    });

    it('the text typed after the closing delimiter does not take the mark', () => {
        const view = viewWith(empty());
        type(view, '*a* b');
        expect(html(view)).toBe('<p><em>a</em> b</p>');
    });

    it.each([
        ['snake_case_name'],
        ['2*3*4'],
        ['** not bold**'],
        ['a*b*'],
    ])('%s stays text', (typed) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toBe(`<p>${typed}</p>`);
    });

    it('does not fire inside inline code', () => {
        const view = viewWith(docOf(para(createText('*a', [createMark('code')]))), 3);
        type(view, '*');
        expect(html(view)).toBe('<p><code>*a*</code></p>');
    });

    it('does not fire inside a code block', () => {
        const view = viewWith(docOf(createNode('codeBlock', {}, [createText('**a*')])), 5);
        type(view, '*');
        expect(html(view)).toBe('<pre><code>**a**</code></pre>');
    });
});

describe('pdx-rich-text — block shortcuts', () => {
    it.each([
        ['# ', '<h1></h1>'],
        ['## ', '<h2></h2>'],
        ['###### ', '<h6></h6>'],
        ['---', '<hr />\n<p></p>'],
        ['> ', '<blockquote><p></p></blockquote>'],
        ['- ', '<ul><li><p></p></li></ul>'],
        ['1. ', '<ol><li><p></p></li></ol>'],
    ])('%s still makes its block', (typed, expected) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toBe(expected);
    });

    it('# before a bold word keeps the word bold', () => {
        const view = viewWith(docOf(para(createText('word', [createMark('bold')]))), 1);
        type(view, '# ');
        expect(html(view)).toBe('<h1><strong>word</strong></h1>');
    });

    it.each([
        ['``` ', '<pre><code></code></pre>'],
        ['```js ', '<pre><code class="language-javascript"></code></pre>'],
        ['```python ', '<pre><code class="language-python"></code></pre>'],
        ['```klingon ', '<pre><code></code></pre>'],
    ])('a code fence %s makes a code block', (typed, expected) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toBe(expected);
    });

    it('a code fence and Enter makes a code block, its language from the alias', () => {
        const view = viewWith(empty());
        type(view, '```ts');
        enter(view);
        expect(html(view)).toBe('<pre><code class="language-typescript"></code></pre>');
        type(view, 'let a');
        expect(html(view)).toBe('<pre><code class="language-typescript">let a</code></pre>');
    });

    it.each([
        ['[ ] ', ''],
        ['[x] ', ' checked'],
    ])('%s at the start of a paragraph makes a task item', (typed, checked) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toBe(`<ul class="task-list"><li class="task-item"><input type="checkbox"${checked} disabled /><p></p></li></ul>`);
    });

    it('[ ] at the start of a bullet item makes it a task item', () => {
        const list = createNode('bulletList', {}, [createNode('listItem', {}, [para()])]);
        const view = viewWith(docOf(list), 3);
        type(view, '[ ] buy');
        expect(html(view)).toBe('<ul class="task-list"><li class="task-item"><input type="checkbox" disabled /><p>buy</p></li></ul>');
    });
});

describe('pdx-rich-text — autolink', () => {
    it.each([
        ['see https://example.com ', 'https://example.com', 'https://example.com'],
        ['http://example.com/a?b=1 ', 'http://example.com/a?b=1', 'http://example.com/a?b=1'],
        ['mailto:a@example.com ', 'mailto:a@example.com', 'mailto:a@example.com'],
        ['www.example.com ', 'www.example.com', 'https://www.example.com'],
    ])('%s becomes a link', (typed, text, href) => {
        const view = viewWith(empty());
        type(view, typed);
        expect(html(view)).toContain(`<a href="${href}">${text}</a> `);
    });

    it('a sentence\'s full stop is not part of the link', () => {
        const view = viewWith(empty());
        type(view, 'https://example.com. ');
        expect(html(view)).toBe('<p><a href="https://example.com">https://example.com</a>. </p>');
    });

    it('a javascript: address stays text', () => {
        const view = viewWith(empty());
        type(view, 'javascript:alert(1) ');
        expect(html(view)).toBe('<p>javascript:alert(1) </p>');
    });

    it('a URL already in a link is left alone', () => {
        const link = createMark('link', { href: 'https://kept.example' });
        const view = viewWith(docOf(para(createText('https://example.com', [link]))), 20);
        type(view, ' ');
        expect(html(view)).toContain('<a href="https://kept.example">https://example.com');
    });

    it('a URL followed by Enter becomes a link, and the Enter still splits', () => {
        const view = viewWith(empty());
        type(view, 'https://example.com');
        enter(view);
        expect(html(view)).toBe('<p><a href="https://example.com">https://example.com</a></p>\n<p></p>');
    });
});

describe('pdx-rich-text — a shortcut is its own undo step', () => {
    it('Ctrl+Z undoes plain typing (the keymap reads the history this editor records)', () => {
        const view = viewWith(empty());
        type(view, 'ab');
        expect(keydown(view, 'z', true)).toBe(true);
        expect(html(view)).toBe('<p></p>');
    });

    it('Ctrl+Z right after an inline shortcut gives back the typed characters, then the empty paragraph', () => {
        const view = viewWith(empty());
        type(view, '**b**');
        keydown(view, 'z', true);
        expect(html(view)).toBe('<p>**b**</p>');
        keydown(view, 'z', true);
        expect(html(view)).toBe('<p></p>');
    });

    it('Ctrl+Z right after a block shortcut gives back the typed characters', () => {
        const view = viewWith(empty());
        type(view, '# ');
        keydown(view, 'z', true);
        expect(html(view)).toBe('<p># </p>');
    });

    it('Backspace right after an inline shortcut gives back the typed characters', () => {
        const view = viewWith(empty());
        type(view, '~~x~~');
        backspace(view);
        expect(html(view)).toBe('<p>~~x~~</p>');
    });

    it('Backspace right after an autolink gives back the plain address', () => {
        const view = viewWith(empty());
        type(view, 'https://example.com ');
        backspace(view);
        expect(html(view)).toBe('<p>https://example.com </p>');
    });

    it('Backspace after typing on from a shortcut deletes a character, as always', () => {
        const view = viewWith(empty());
        type(view, '*a* b');
        backspace(view);
        expect(html(view)).toBe('<p><em>a</em> </p>');
    });
});
