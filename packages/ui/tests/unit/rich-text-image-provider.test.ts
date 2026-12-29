// Images through a file provider in pdx-rich-text (#1712). With `provider` set the image popover has an
// Upload and a Browse tab, and a pasted image file is uploaded to `/images`, never inlined; without one,
// a pasted image goes in as a `data:` URL up to 1 MiB and is refused above it. An inserted image never
// takes its file's name as its text alternative: a pasted one has none (`alt` null) until it is given.
import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/rich-text/pdx-rich-text.pdx';
import type { EditorView } from '../../src/rich-text/view/view';
import type { DocNode } from '../../src/rich-text/model/types';
import { createSelection } from '../../src/rich-text/model/selection';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import type { FileProvider } from '../../src/shared/file-provider';
import { getToastQueue } from '../../src/toast/toast-service';

type Editor = HTMLElement & { editor: EditorView | null; provider: FileProvider | null };

const PNG_BYTES = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

/** A PNG file of about `size` bytes: a real one-pixel picture, padded. */
function png(name: string, size = PNG_BYTES.length): File {
    const bytes = new Uint8Array(Math.max(size, PNG_BYTES.length));
    bytes.set(PNG_BYTES);
    return new File([bytes], name, { type: 'image/png' });
}

/** A memory provider whose download gives a URL, as an HTTP provider does. */
function urlProvider(): FileProvider {
    const memory = createMemoryFileProvider();
    return { ...memory, download: async (path: string) => `https://files.example${path}` };
}

async function mountEditor(provider: FileProvider | null = null): Promise<Editor> {
    const el = document.createElement('pdx-rich-text') as Editor;
    if (provider) el.provider = provider;
    document.body.appendChild(el);
    await vi.waitFor(() => expect(el.editor, 'the editor is not built yet').toBeTruthy());
    el.editor!.focus();
    return el;
}

function pasteFiles(el: Editor, files: File[]): void {
    const clipboardData = new DataTransfer();
    for (const file of files) clipboardData.items.add(file);
    el.editor!.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
}

function images(el: Editor): DocNode[] {
    const out: DocNode[] = [];
    const walk = (node: DocNode): void => {
        if (node.type === 'image') out.push(node);
        node.content.forEach(walk);
    };
    walk(el.editor!.state.doc);
    return out;
}

/**
 * Open the image popover from the toolbar and choose the tab named `name`; returns its panel. The first
 * opening loads the popover, the sources and pdx-file-manager: in a full suite that is slower than
 * `waitFor`'s default second.
 */
async function openTab(el: Editor, name: string): Promise<HTMLElement> {
    el.querySelector<HTMLButtonElement>('[data-panel="image"]')!.click();
    const loaded = { timeout: 5000 };
    const popover = await vi.waitFor(() => {
        const found = document.querySelector<HTMLElement>('.pdx-rt-image-popover');
        expect(found, 'the image popover did not open').toBeTruthy();
        return found!;
    }, loaded);
    const tab = await vi.waitFor(() => {
        const found = Array.from(popover.querySelectorAll<HTMLElement>('[role="tab"]')).find((t) => t.textContent === name);
        expect(found, `no "${name}" tab`).toBeTruthy();
        return found!;
    }, loaded);
    tab.click();
    return document.getElementById(tab.getAttribute('aria-controls')!)!;
}

function fillAlt(panel: HTMLElement, text: string): void {
    const alt = panel.querySelector<HTMLInputElement>('input[name="alt"]')!;
    alt.value = text;
    alt.dispatchEvent(new Event('input', { bubbles: true }));
}

function chooseFile(panel: HTMLElement, file: File): void {
    const input = panel.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

const errors = (): string[] => getToastQueue().items().filter((t) => t.type === 'error').map((t) => t.message);

afterEach(() => {
    document.body.innerHTML = '';
    getToastQueue().clear();
});

describe('pdx-rich-text — images through a file provider (#1712)', () => {
    it('is a property in the manifest', async () => {
        const { readFileSync } = await import('node:fs');
        const { join } = await import('node:path');
        const manifest = JSON.parse(readFileSync(join(__dirname, '../../custom-elements.json'), 'utf8'));
        const declaration = manifest.modules.flatMap((m: { declarations?: unknown[] }) => m.declarations ?? [])
            .find((d: { tagName?: string }) => d.tagName === 'pdx-rich-text');
        expect(declaration.members.map((m: { name: string }) => m.name)).toContain('provider');
    });

    it('Upload sends the file to /images and inserts the provider\'s URL with the alt given', async () => {
        const provider = urlProvider();
        const upload = vi.spyOn(provider, 'upload');
        const el = await mountEditor(provider);
        const panel = await openTab(el, 'Upload');
        chooseFile(panel, png('photo.png'));
        fillAlt(panel, 'A red door');
        panel.querySelector<HTMLFormElement>('form')!.requestSubmit();
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        expect(upload.mock.calls[0][0]).toBe('/images');
        expect(images(el)[0].attrs).toMatchObject({ src: 'https://files.example/images/photo.png', alt: 'A red door' });
    });

    it('Upload refuses a missing text alternative, as the address form does', async () => {
        const el = await mountEditor(urlProvider());
        const panel = await openTab(el, 'Upload');
        chooseFile(panel, png('photo.png'));
        panel.querySelector<HTMLFormElement>('form')!.requestSubmit();
        await new Promise((r) => setTimeout(r, 20));
        expect(images(el)).toHaveLength(0);
        expect(panel.querySelector('input[name="alt"]')!.getAttribute('aria-invalid')).toBe('true');
    });

    it('cancelling Browse discards a late provider result even if the editor is still mounted', async () => {
        let deliver!: (url: string) => void;
        const result = new Promise<string>(resolve => { deliver = resolve; });
        const base = createMemoryFileProvider({ entries: [{ path: '/cat.png', content: 'image', mime: 'image/png' }] });
        const download = vi.fn<FileProvider['download']>(() => result);
        const el = await mountEditor({ ...base, download });
        const panel = await openTab(el, 'Browse');
        fillAlt(panel, 'A cat');
        const entry = await base.stat('/cat.png');
        panel.querySelector('pdx-file-manager')!.dispatchEvent(new CustomEvent('pdx-pick', { detail: { entries: [entry] } }));
        expect(download).toHaveBeenCalledOnce();
        panel.querySelector<HTMLButtonElement>('.pdx-rt-popover-cancel')!.click();
        expect(panel.isConnected).toBe(false);
        expect(download.mock.calls[0]![1]?.signal?.aborted).toBe(true);
        deliver('https://files.test/cat.png');
        await result;
        await new Promise<void>(resolve => queueMicrotask(resolve));
        expect(images(el)).toHaveLength(0);
    });

    it('Browse inserts the picked entry', async () => {
        const provider = createMemoryFileProvider({ entries: [{ path: '/images/' }, { path: '/images/cat.png', content: new Blob([PNG_BYTES], { type: 'image/png' }) }] });
        const el = await mountEditor(provider);
        const panel = await openTab(el, 'Browse');
        const manager = panel.querySelector<HTMLElement & { provider: FileProvider | null; pick: boolean; filter: string; selectionMode: string }>('pdx-file-manager')!;
        expect(manager.provider).toBe(provider);
        expect(manager.pick).toBe(true);
        expect(manager.selectionMode).toBe('single');
        expect(manager.filter).toBe('image/*');
        fillAlt(panel, 'A cat');
        const entry = await provider.stat('/images/cat.png');
        manager.dispatchEvent(new CustomEvent('pdx-pick', { detail: { entries: [entry] } }));
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        // The memory provider gives the content: a small picture goes in as data.
        expect(images(el)[0].attrs).toMatchObject({ alt: 'A cat' });
        expect(String(images(el)[0].attrs.src)).toMatch(/^data:image\/png;base64,/);
    });

    it('a pasted image file is uploaded, not inlined, and has no text alternative', async () => {
        const provider = urlProvider();
        const el = await mountEditor(provider);
        pasteFiles(el, [png('screenshot.png')]);
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        expect(images(el)[0].attrs.src).toBe('https://files.example/images/screenshot.png');
        expect(images(el)[0].attrs.alt).toBeNull();
        expect((await provider.list('/images')).entries.map((e) => e.name)).toEqual(['screenshot.png']);
    });

    it('while it uploads, a status line names the file, and Cancel inserts nothing', async () => {
        const provider = urlProvider();
        let release!: () => void;
        const upload = provider.upload.bind(provider);
        provider.upload = (path, file, options) => new Promise((resolve, reject) => {
            options?.signal?.addEventListener('abort', () => reject(options.signal!.reason));
            release = () => { void upload(path, file, options).then(resolve, reject); };
        });
        const el = await mountEditor(provider);
        pasteFiles(el, [png('big.png')]);
        const status = await vi.waitFor(() => {
            const found = el.querySelector<HTMLElement>('[data-part="upload"]');
            expect(found?.textContent).toContain('big.png');
            return found!;
        });
        expect(status.getAttribute('role')).toBe('status');
        status.querySelector<HTMLButtonElement>('button')!.click();
        release();
        await new Promise((r) => setTimeout(r, 20));
        expect(images(el)).toHaveLength(0);
        expect(el.querySelector('[data-part="upload"]')?.hasAttribute('hidden') ?? true).toBe(true);
    });

    it('a failing upload inserts nothing and says why', async () => {
        const provider = urlProvider();
        provider.upload = async () => { throw new Error('the disk is full'); };
        const el = await mountEditor(provider);
        pasteFiles(el, [png('photo.png')]);
        await vi.waitFor(() => expect(errors()).toHaveLength(1));
        expect(errors()[0]).toContain('photo.png');
        expect(images(el)).toHaveLength(0);
    });

    it('the upload goes where the paste was, after text typed meanwhile above it', async () => {
        const provider = urlProvider();
        let release!: () => void;
        const upload = provider.upload.bind(provider);
        provider.upload = (path, file, options) => new Promise((resolve, reject) => {
            release = () => { void upload(path, file, options).then(resolve, reject); };
        });
        const el = await mountEditor(provider);
        release = undefined as unknown as () => void;
        (el as unknown as { setHTML(html: string): void }).setHTML('<p>first</p><p>second</p>');
        const view = el.editor!;
        // The caret in "second" (the first paragraph is positions 0–7), then the paste.
        const tr = view.createTransaction();
        tr.setSelection(createSelection(10));
        view.dispatch(tr);
        pasteFiles(el, [png('later.png')]);
        // Text typed at the start of the document while the upload runs.
        const typed = view.createTransaction();
        typed.insertText('new ', 1);
        view.dispatch(typed);
        await vi.waitFor(() => expect(release, 'the upload has not started').toBeTypeOf('function'));
        release();
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        expect(view.state.doc.content.map((n) => n.type)).toEqual(['paragraph', 'paragraph', 'image']);
    });
});

describe('pdx-rich-text — a pasted image without a provider (#1712)', () => {
    it('one of 500 KB goes in as a data: URL, with no text alternative', async () => {
        const el = await mountEditor();
        pasteFiles(el, [png('small.png', 500 * 1024)]);
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        expect(String(images(el)[0].attrs.src)).toMatch(/^data:image\/png;base64,/);
        expect(images(el)[0].attrs.alt).toBeNull();
    });

    it('one of 2 MB is not inserted, and an error says so', async () => {
        const el = await mountEditor();
        pasteFiles(el, [png('large.png', 2 * 1024 * 1024)]);
        await vi.waitFor(() => expect(errors()).toHaveLength(1));
        expect(errors()[0]).toContain('large.png');
        expect(images(el)).toHaveLength(0);
    });

    it('a cancelled pdx-paste inserts nothing', async () => {
        const el = await mountEditor();
        el.addEventListener('pdx-paste', (e) => e.preventDefault());
        pasteFiles(el, [png('small.png')]);
        await new Promise((r) => setTimeout(r, 30));
        expect(images(el)).toHaveLength(0);
    });
});

describe('pdx-rich-text — an image\'s own toolbar gives its text alternative (#1712)', () => {
    it('"Alt text" opens the field for that image and writes what is given', async () => {
        const el = await mountEditor();
        pasteFiles(el, [png('small.png')]);
        await vi.waitFor(() => expect(images(el)).toHaveLength(1));
        const button = el.querySelector<HTMLButtonElement>('.pdx-rt-image-toolbar [data-action="alt"]')!;
        expect(button.getAttribute('aria-label')).toBe('Alt text');
        button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        const form = await vi.waitFor(() => {
            const found = document.querySelector<HTMLFormElement>('.pdx-rt-alt-form');
            expect(found, 'the alt field did not open').toBeTruthy();
            return found!;
        });
        fillAlt(form, 'A chart of sales');
        form.requestSubmit();
        await vi.waitFor(() => expect(images(el)[0].attrs.alt).toBe('A chart of sales'));
    });
});
