// The rich text's tokenizer, the languages' vocabularies with it, is a part of the view: loaded when a
// document has a code block with a language, and asked for at idle otherwise, so a document with no
// code never pays for it before it is drawn. Alone in its file, so that nothing else has loaded it.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { codeHighlightPart } from '../../src/rich-text/view/code-highlight-part';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (t: string): DocNode => createNode('paragraph', {}, [createText(t)]);
const code = (t: string, language = ''): DocNode => createNode('codeBlock', { language }, [createText(t)]);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);

function mount(doc: DocNode, anchor = 1): { view: EditorView; element: HTMLElement } {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return { view: new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(anchor, anchor) }), element };
}

afterEach(() => { document.body.innerHTML = ''; });

describe('the rich text loads its tokenizer for a code block with a language', () => {
    it('a document with no code, and one whose code names no language, load nothing when they are drawn', () => {
        // On a connection that saves data nothing is asked for ahead of time, so what is loaded is
        // what drawing the document asked for.
        Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
        mount(docOf(para('Hello')));
        mount(docOf(para('Hello'), code('plain text')));
        expect(codeHighlightPart.loaded, 'the tokenizer was loaded for a document that has no use for it').toBeNull();
        Reflect.deleteProperty(navigator, 'connection');
    });

    it('a code block with a language is drawn as text, then highlighted when the tokenizer arrives, the caret kept', async () => {
        const { view, element } = mount(docOf(para('Before'), code('const a = 1;', 'javascript')), 12);
        const block = (): HTMLElement => element.querySelector('pre code')!;
        expect(block().textContent).toBe('const a = 1;');
        const selection = view.state.selection;
        await vi.waitFor(() => expect(codeHighlightPart.loaded).not.toBeNull(), { timeout: 30_000 });
        await vi.waitFor(() => expect(block().querySelector('.pdx-hl-keyword')?.textContent).toBe('const'));
        expect(block().textContent, 'the text is the same').toBe('const a = 1;');
        expect(block().className).toBe('language-javascript');
        expect(view.state.selection, 'the selection is the one it had').toBe(selection);
        expect(view.state.doc.content[1].type).toBe('codeBlock');
    }, 60_000);

    it('once it is there, a code block is highlighted as it is drawn', () => {
        const { element } = mount(docOf(code('return 1;', 'typescript')));
        expect(element.querySelector('pre code .pdx-hl-keyword')?.textContent).toBe('return');
    });
});
