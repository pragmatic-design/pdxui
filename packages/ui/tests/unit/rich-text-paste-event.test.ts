// A cancelable `pdx-paste` event on pdx-rich-text (#1850): it fires for every paste with what the
// clipboard holds, before the cleanup; preventDefault() cancels the paste, and a listener may rewrite
// the detail, which the component reads back and pastes through the same cleanup.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import type { EditorView } from '../../src/rich-text/view/view';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Editor = HTMLElement & { editor: EditorView | null; getHTML(): string };
type PasteDetail = { html: string; text: string; files: File[]; plain: boolean };

async function mountEditor(attrs: Record<string, string> = {}): Promise<Editor> {
    const el = document.createElement('pdx-rich-text') as Editor;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    await vi.waitFor(() => expect(el.editor, 'the editor is not built yet').toBeTruthy());
    el.editor!.focus();
    return el;
}

function paste(target: HTMLElement, data: { html?: string; text?: string }): void {
    const clipboardData = new DataTransfer();
    if (data.html !== undefined) clipboardData.setData('text/html', data.html);
    if (data.text !== undefined) clipboardData.setData('text/plain', data.text);
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('pdx-rich-text — the pdx-paste event', () => {
    it('fires once per paste with the clipboard\'s html and text', async () => {
        const el = await mountEditor();
        const seen: PasteDetail[] = [];
        el.addEventListener('pdx-paste', (e) => seen.push({ ...(e as CustomEvent<PasteDetail>).detail }));
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(seen).toEqual([{ html: '<p><b>x</b></p>', text: 'x', files: [], plain: false }]);
        expect(el.getHTML()).toBe('<p><strong>x</strong></p>');
    });

    it('says plain, with no html, for a paste as plain text', async () => {
        const el = await mountEditor({ 'paste-mode': 'plain' });
        const seen: PasteDetail[] = [];
        el.addEventListener('pdx-paste', (e) => seen.push({ ...(e as CustomEvent<PasteDetail>).detail }));
        paste(el.editor!.contentDOM, { text: 'x' });
        expect(seen).toEqual([{ html: '', text: 'x', files: [], plain: true }]);
    });

    it('preventDefault() leaves the document unchanged', async () => {
        const el = await mountEditor();
        const before = el.getHTML();
        el.addEventListener('pdx-paste', (e) => e.preventDefault());
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(el.getHTML()).toBe(before);
    });

    it('pastes what a listener wrote in the detail', async () => {
        const el = await mountEditor();
        el.addEventListener('pdx-paste', (e) => {
            (e as CustomEvent<PasteDetail>).detail.html = '<p><i>y</i></p>';
        });
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(el.getHTML()).toBe('<p><em>y</em></p>');
    });

    it('a listener that sets plain gets the text, without marks', async () => {
        const el = await mountEditor();
        el.addEventListener('pdx-paste', (e) => {
            (e as CustomEvent<PasteDetail>).detail.plain = true;
        });
        paste(el.editor!.contentDOM, { html: '<p><b>x</b></p>', text: 'x' });
        expect(el.getHTML()).toBe('<p>x</p>');
    });

    it('what a listener writes goes through the cleanup: no onerror reaches the document', async () => {
        const el = await mountEditor();
        el.addEventListener('pdx-paste', (e) => {
            (e as CustomEvent<PasteDetail>).detail.html = '<p>a<img src="x" onerror="alert(1)"></p>';
        });
        paste(el.editor!.contentDOM, { html: '<p>b</p>', text: 'b' });
        expect(el.getHTML()).not.toContain('onerror');
        expect(el.editor!.contentDOM.innerHTML).not.toContain('onerror');
        expect(el.getHTML()).toContain('a');
    });

    it('is in the manifest', () => {
        type Decl = { tagName?: string; events?: { name: string }[] };
        const manifest = JSON.parse(readFileSync(join(__dirname, '..', '..', 'custom-elements.json'), 'utf8')) as {
            modules: { declarations?: Decl[] }[];
        };
        const decl = manifest.modules.flatMap((m) => m.declarations ?? []).find((d) => d.tagName === 'pdx-rich-text');
        expect(decl?.events?.map((e) => e.name)).toContain('pdx-paste');
    });
});
