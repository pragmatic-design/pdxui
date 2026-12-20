// Paste as plain text in pdx-rich-text (#1849): a `paste-mode` prop, Ctrl/Cmd+Shift+V for the next
// paste, a `pasteText` toolbar toggle, and a code block that always takes the text. A plain paste reads
// `text/plain` only: blank lines make paragraphs, single newlines hard breaks, one line is inline text.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createMark } from '../../src/rich-text/model/mark';
import { createSelection } from '../../src/rich-text/model/selection';
import { toJSON } from '../../src/rich-text/format/json';
import type { DocNode } from '../../src/rich-text/model/types';

const para = (...content: DocNode[]): DocNode => createNode('paragraph', {}, content);
const docOf = (...blocks: DocNode[]): DocNode => createNode('doc', {}, blocks);
const text = (t: string): DocNode => createText(t);
const br = (): DocNode => createNode('hardBreak');
const json = (doc: DocNode) => toJSON(doc);

type Editor = HTMLElement & { editor: EditorView | null };

async function mountEditor(attrs: Record<string, string> = {}): Promise<Editor> {
    const el = document.createElement('pdx-rich-text') as Editor;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await vi.waitFor(() => expect(el.editor, 'the editor is not built yet').toBeTruthy());
    el.editor!.focus();
    return el;
}

function mountView(doc: DocNode, at: number): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const view = new EditorView({ element, doc, selection: createSelection(at), extensions: [StarterKit] as never });
    view.focus();
    return view;
}

function paste(target: HTMLElement, data: { html?: string; text?: string }): void {
    const clipboardData = new DataTransfer();
    if (data.html !== undefined) clipboardData.setData('text/html', data.html);
    if (data.text !== undefined) clipboardData.setData('text/plain', data.text);
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
}

const keydown = (target: HTMLElement, init: KeyboardEventInit): void => {
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
};

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — paste as plain text', () => {
    it('with paste-mode="plain" the HTML on the clipboard is ignored: blank lines make paragraphs, newlines hard breaks', async () => {
        const el = await mountEditor({ 'paste-mode': 'plain', toolbar: 'bold' });
        paste(el.editor!.contentDOM, { html: '<p><b>ignored</b></p>', text: 'a\n\nb\nc' });
        expect(json(el.editor!.state.doc)).toEqual(json(docOf(para(text('a')), para(text('b'), br(), text('c')))));
    });

    it('Windows line ends count as newlines', async () => {
        const el = await mountEditor({ 'paste-mode': 'plain', toolbar: 'bold' });
        paste(el.editor!.contentDOM, { html: '<p>x</p>', text: 'a\r\n\r\nb' });
        expect(json(el.editor!.state.doc)).toEqual(json(docOf(para(text('a')), para(text('b')))));
    });

    it('the control: by default a paste keeps its formatting', async () => {
        const el = await mountEditor({ toolbar: 'bold' });
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(json(el.editor!.state.doc)).toEqual(json(docOf(para(createText('x', [createMark('bold')])))));
    });

    it('one line of plain text is inline: it goes in at the caret, without splitting the block', () => {
        const view = mountView(docOf(para(text('ab'))), 2);
        keydown(view.contentDOM, { key: 'V', code: 'KeyV', ctrlKey: true, shiftKey: true });
        paste(view.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(json(view.state.doc)).toEqual(json(docOf(para(text('axb')))));
    });

    it('Ctrl+Shift+V pastes the next paste as plain text, and the one after is formatted again', () => {
        const view = mountView(docOf(para(text(''))), 1);
        keydown(view.contentDOM, { key: 'V', code: 'KeyV', ctrlKey: true, shiftKey: true });
        paste(view.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(json(view.state.doc), 'the shortcut pastes text').toEqual(json(docOf(para(text('x')))));
        keydown(view.contentDOM, { key: 'v', code: 'KeyV', ctrlKey: true });
        paste(view.contentDOM, { html: '<p><b>y</b></p>', text: 'y' });
        expect(json(view.state.doc), 'Ctrl+V keeps the marks').toEqual(json(docOf(para(text('x'), createText('y', [createMark('bold')])))));
    });

    it('inside a code block a paste is always the text, newlines kept as text', () => {
        const code = createNode('codeBlock', {}, [text('ab')]);
        const view = mountView(docOf(code), 2);
        paste(view.contentDOM, { html: '<p><b>x</b></p><p>y</p>', text: 'x\ny' });
        expect(json(view.state.doc)).toEqual(json(docOf(createNode('codeBlock', {}, [text('ax\nyb')]))));
    });

    it('the pasteText toolbar toggle switches the mode, and says so with aria-pressed', async () => {
        const el = await mountEditor({ toolbar: 'bold pasteText' });
        const button = el.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn[data-command="togglePasteText"]');
        expect(button, 'no pasteText button').toBeTruthy();
        expect(button!.getAttribute('aria-pressed')).toBe('false');
        // Named with its shortcut, as «Bold (Ctrl+B)» is (#1871).
        expect(button!.getAttribute('aria-label')).toBe('Paste as plain text (Ctrl+Shift+V)');

        button!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        expect(button!.getAttribute('aria-pressed')).toBe('true');
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(json(el.editor!.state.doc), 'pressed: plain').toEqual(json(docOf(para(text('x')))));

        button!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        expect(button!.getAttribute('aria-pressed')).toBe('false');
        paste(el.editor!.contentDOM, { html: '<p><b>y</b></p>', text: 'y' });
        expect(json(el.editor!.state.doc), 'released: formatted').toEqual(json(docOf(para(text('x'), createText('y', [createMark('bold')])))));
    });

    it('the toggle starts pressed when paste-mode is plain, and releasing it pastes formatted', async () => {
        const el = await mountEditor({ toolbar: 'pasteText', 'paste-mode': 'plain' });
        const button = el.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn[data-command="togglePasteText"]')!;
        expect(button.getAttribute('aria-pressed')).toBe('true');
        button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        paste(el.editor!.contentDOM, { html: '<p><b>y</b></p>', text: 'y' });
        expect(json(el.editor!.state.doc)).toEqual(json(docOf(para(createText('y', [createMark('bold')])))));
    });

    it('Ctrl+Shift+V is a keymap entry: the shortcuts dialog lists it, and the toggle\'s tooltip names it', async () => {
        const { shortcutRows, shortcutFor } = await import('../../src/rich-text/view/shortcuts');
        for (const kit of ['StarterKit', 'MinimalKit', 'DocumentKit'] as const) {
            const kits = await import('../../src/rich-text/extensions/starter-kit');
            const element = document.createElement('div');
            document.body.appendChild(element);
            const view = new EditorView({ element, doc: docOf(para(text(''))), extensions: [kits[kit]] as never });
            const row = shortcutRows(view.state.keymap).find((r) => r.label === 'pasteText');
            expect(row, `${kit}: no pasteText row`).toMatchObject({ group: 'editing', keys: ['Mod-Shift-v'] });
            expect(shortcutFor(view.state.keymap, 'pasteText'), kit).toBeTruthy();
        }
        const el = await mountEditor({ toolbar: 'pasteText' });
        const button = el.querySelector<HTMLButtonElement>('.pdx-rt-toolbar-btn[data-command="togglePasteText"]')!;
        expect(button.getAttribute('title')).toBe('Paste as plain text (Ctrl+Shift+V)');
    });

    it('pasteText is in no preset', async () => {
        const { TOOLBAR_PRESETS } = await import('../../src/rich-text/toolbar/toolbar-items');
        for (const [name, config] of Object.entries(TOOLBAR_PRESETS)) {
            expect(config.split(/\s+/), `${name} preset`).not.toContain('pasteText');
        }
    });
});
