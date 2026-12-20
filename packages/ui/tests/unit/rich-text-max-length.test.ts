// A character count and a maximum length on pdx-rich-text (#1865): `getCharacterCount()` counts what a
// person reads (grapheme clusters of the text, a mention as its label), `maxlength` stops typing and
// cuts a paste at the limit, a value set from outside is never cut, and `show-count` draws `N/max`
// with a live region that speaks only at the limit. The form validity (tooLong) needs ElementInternals,
// which happy-dom does not have: rich-text-editing.spec.ts measures it in Chromium.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import type { EditorView } from '../../src/rich-text/view/view';
import { createSelection } from '../../src/rich-text/model/selection';
import { toJSON } from '../../src/rich-text/format/json';

type Editor = HTMLElement & {
    editor: EditorView | null;
    getCharacterCount(): number;
    getText(): string;
    getHTML(): string;
    value: unknown;
};

async function mountEditor(attrs: Record<string, string> = {}): Promise<Editor> {
    const el = document.createElement('pdx-rich-text') as Editor;
    el.setAttribute('output', 'html');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await vi.waitFor(() => expect(el.editor, 'the editor is not built yet').toBeTruthy());
    el.editor!.focus();
    return el;
}

/** Put the selection at `anchor`…`head` (a caret when `head` is left out). */
function select(view: EditorView, anchor: number, head = anchor): void {
    const tr = view.createTransaction();
    tr.setSelection(createSelection(anchor, head));
    view.dispatch(tr);
}

/** Type one character as the browser asks the editor to. */
function type(view: EditorView, ch: string): void {
    const e = new InputEvent('beforeinput', { inputType: 'insertText', data: ch, bubbles: true, cancelable: true });
    // Chromium's InputEvent has getTargetRanges(); happy-dom's does not.
    Object.defineProperty(e, 'getTargetRanges', { value: () => [] });
    view.contentDOM.dispatchEvent(e);
}

function paste(view: EditorView, data: { html?: string; text?: string }): void {
    const clipboardData = new DataTransfer();
    if (data.html !== undefined) clipboardData.setData('text/html', data.html);
    if (data.text !== undefined) clipboardData.setData('text/plain', data.text);
    view.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
}

const docJSON = (...paragraphs: unknown[][]) => ({
    type: 'doc', content: paragraphs.map((content) => ({ type: 'paragraph', content })),
});

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — getCharacterCount()', () => {
    it('counts an é written as two code points as one, and a mention as its label', async () => {
        const el = await mountEditor({ output: 'json' });
        el.value = JSON.stringify(docJSON([
            { type: 'text', text: 'Café ' },
            { type: 'mention', attrs: { id: 'u1', label: 'Ada', trigger: '@' } },
        ]));
        await vi.waitFor(() => expect(el.getText()).toBe('Café @Ada'));
        expect(el.getCharacterCount()).toBe(9);
    });

    it('does not count the breaks between blocks, nor an image', async () => {
        const el = await mountEditor({ value: '<p>ab</p><p>c<img src="x.png" alt="a picture">d</p>' });
        expect(el.getCharacterCount()).toBe(4);
    });
});

describe('pdx-rich-text — maxlength stops typing and cuts a paste', () => {
    it('with maxlength="5" a sixth typed character changes nothing', async () => {
        const el = await mountEditor({ maxlength: '5', value: '<p>abcde</p>' });
        const view = el.editor!;
        select(view, 6);
        type(view, 'f');
        expect(el.getText()).toBe('abcde');
    });

    it('control: under the limit a typed character goes in', async () => {
        const el = await mountEditor({ maxlength: '6', value: '<p>abcde</p>' });
        const view = el.editor!;
        select(view, 6);
        type(view, 'f');
        expect(el.getText()).toBe('abcdef');
    });

    it('at the limit, typing over a selected character replaces it: the length does not grow', async () => {
        const el = await mountEditor({ maxlength: '5', value: '<p>abcde</p>' });
        const view = el.editor!;
        select(view, 5, 6);
        type(view, 'x');
        expect(el.getText()).toBe('abcdx');
    });

    it('pasting a bold «abcdefgh» into «ab» gives «ab» and a bold «abc»', async () => {
        const el = await mountEditor({ maxlength: '5', value: '<p>ab</p>' });
        const view = el.editor!;
        select(view, 3);
        paste(view, { html: '<p><b>abcdefgh</b></p>', text: 'abcdefgh' });
        expect(el.getHTML()).toBe('<p>ab<strong>abc</strong></p>');
    });

    it('a plain-text paste is cut the same way, across paragraphs', async () => {
        const el = await mountEditor({ maxlength: '5', value: '<p>ab</p>', 'paste-mode': 'plain' });
        const view = el.editor!;
        select(view, 3);
        paste(view, { text: 'cd\n\nefgh' });
        expect(el.getText()).toBe('abcde');
    });

    it('a paste with no room left changes nothing', async () => {
        const el = await mountEditor({ maxlength: '2', value: '<p>ab</p>' });
        const view = el.editor!;
        select(view, 3);
        const before = toJSON(view.state.doc);
        paste(view, { html: '<p>cd</p>', text: 'cd' });
        expect(toJSON(view.state.doc)).toEqual(before);
    });

    it('a value of 8 characters set from outside stays whole, and deleting from it is allowed', async () => {
        const el = await mountEditor({ maxlength: '5' });
        el.value = '<p>abcdefgh</p>';
        await vi.waitFor(() => expect(el.getText()).toBe('abcdefgh'));
        const view = el.editor!;
        const tr = view.createTransaction();
        tr.delete(8, 9);
        view.dispatch(tr);
        expect(el.getText()).toBe('abcdefg');
    });

    it('control: without maxlength nothing is cut', async () => {
        const el = await mountEditor({ value: '<p>ab</p>' });
        const view = el.editor!;
        select(view, 3);
        paste(view, { html: '<p>cdefgh</p>', text: 'cdefgh' });
        expect(el.getText()).toBe('abcdefgh');
    });
});

describe('pdx-rich-text — show-count', () => {
    const count = (el: Editor) => el.querySelector<HTMLElement>('[data-part="count"]');
    const status = (el: Editor) => el.querySelector<HTMLElement>('[data-part="count"] [role="status"]');

    it('draws N/max under the editing area, and follows the typing', async () => {
        const el = await mountEditor({ maxlength: '5', 'show-count': '', value: '<p>ab</p>' });
        expect(count(el)?.textContent).toContain('2/5');
        const view = el.editor!;
        select(view, 3);
        type(view, 'c');
        expect(count(el)?.textContent).toContain('3/5');
    });

    it('draws N alone without a limit', async () => {
        const el = await mountEditor({ 'show-count': '', value: '<p>abc</p>' });
        expect(count(el)?.textContent?.trim()).toBe('3');
    });

    it('its live region speaks at the limit only, not at each keystroke', async () => {
        const el = await mountEditor({ maxlength: '3', 'show-count': '', value: '<p>a</p>' });
        const view = el.editor!;
        select(view, 2);
        type(view, 'b');
        expect(status(el)?.textContent).toBe('');
        type(view, 'c');
        expect(status(el)?.textContent).toContain('3');
    });

    it('control: without show-count there is no count', async () => {
        const el = await mountEditor({ maxlength: '5', value: '<p>ab</p>' });
        expect(count(el)).toBeNull();
    });
});
