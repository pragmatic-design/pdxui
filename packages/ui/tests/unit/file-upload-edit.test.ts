// pdx-file-upload's `edit` (#1861): a picked image goes through pdx-image-editor, in a dialog, before it
// enters the list. happy-dom has no canvas: the decoding is stood in for and the editor's export is
// stubbed to a blob of the type asked, holding `exported`, so what is measured is what the list holds,
// not the pixels. The dialog's focus is measured in Chromium (certification).
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

let exported = 'edited';
vi.mock('../../src/image-editor/image-editor-render', async (original) => ({
    ...(await original<typeof import('../../src/image-editor/image-editor-render')>()),
    exportBlob: async (_bitmap: unknown, _edits: unknown, _limits: unknown, type: string) => new Blob([exported], { type }),
}));

import '../../src/file-upload/pdx-file-upload.pdx';
import { editedFile, loadEditor } from '../../src/file-upload/file-upload-edit';
type Upload = HTMLElement & { edit: boolean | string[]; value: File[]; addFiles(files: File[]): void; uploader: unknown };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(); };
const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement | null;
const photo = (name = 'photo.jpg', bytes = 10) => new File(['p'.repeat(bytes)], name, { type: 'image/jpeg' });
const text = (f: File) => f.text();

beforeEach(() => {
    exported = 'edited';
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 50, close() {} }));
    vi.stubGlobal('ResizeObserver', class {
        constructor(private readonly cb: ResizeObserverCallback) {}
        observe() { queueMicrotask(() => this.cb([], this as unknown as ResizeObserver)); }
        disconnect() {}
        unobserve() {}
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function mount(attrs: Record<string, string> = { edit: '' }): Promise<{ el: Upload; selects: File[][]; errors: string[] }> {
    const el = document.createElement('pdx-file-upload') as Upload;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const selects: File[][] = [];
    const errors: string[] = [];
    el.addEventListener('pdx-select', (e) => selects.push((e as CustomEvent<{ files: File[] }>).detail.files));
    el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent<{ file: File; error: string }>).detail.file.name));
    document.body.appendChild(el);
    await settle();
    return { el, selects, errors };
}

/** The editor's dialog is open on the upload `el`. */
const editing = (el: Element) => !!part(el, 'editor') && (part(el, 'editDialog') as HTMLElement & { open?: boolean } | null)?.open === true;

/** The dialog open on an image. */
async function opened(el: Element): Promise<void> {
    await vi.waitFor(() => expect(editing(el)).toBe(true), { timeout: 2000 });
    await settle();
}

async function apply(el: Element): Promise<void> {
    await opened(el);
    part(el, 'editApply')!.click();
    await settle();
}

async function cancel(el: Element): Promise<void> {
    await opened(el);
    part(el, 'editCancel')!.click();
    await settle();
}

// The editor's chunk loaded once for the file, so an edit opens within the wait below even under the
// gate's load. That nothing is loaded before the first image is file-upload-edit-lazy.test.ts.
beforeAll(() => loadEditor());

describe('pdx-file-upload edit', () => {
    it('holds the edited file after Apply', async () => {
        const { el, selects } = await mount();
        el.addFiles([photo()]);
        expect(el.value).toEqual([]);
        await apply(el);
        expect(el.value.map((f) => f.name)).toEqual(['photo.jpg']);
        expect(await text(el.value[0])).toBe('edited');
        expect(el.value[0].type).toBe('image/jpeg');
        expect(selects).toEqual([el.value]);
        expect(editing(el)).toBe(false);
    });

    it('holds the original after Cancel, and after Escape', async () => {
        const { el } = await mount({ edit: '', multiple: '' });
        const first = photo('a.jpg');
        el.addFiles([first]);
        await cancel(el);
        expect(el.value).toEqual([first]);

        const second = photo('b.jpg');
        el.addFiles([second]);
        await opened(el);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();
        expect(el.value).toEqual([first, second]);
        expect(editing(el)).toBe(false);
    });

    it('does not open the editor for a file that is not an image', async () => {
        const { el, selects } = await mount();
        const notes = new File(['t'], 'notes.txt', { type: 'text/plain' });
        el.addFiles([notes]);
        await settle();
        expect(editing(el)).toBe(false);
        expect(el.value).toEqual([notes]);
        expect(selects).toEqual([[notes]]);
    });

    it('opens it with the tools of an array, and not at all without edit', async () => {
        const { el } = await mount({});
        el.addFiles([photo()]);
        await settle();
        expect(editing(el)).toBe(false);
        expect(el.value.map((f) => f.name)).toEqual(['photo.jpg']);

        const second = await mount({});
        second.el.edit = ['crop', 'rotate'];
        second.el.addFiles([photo()]);
        await opened(second.el);
        expect((part(second.el, 'editor') as HTMLElement & { tools: string[] }).tools).toEqual(['crop', 'rotate']);
    });

    it('edits several images in turn and emits one pdx-select with all of them', async () => {
        const { el, selects } = await mount({ edit: '', multiple: '' });
        const notes = new File(['t'], 'notes.txt', { type: 'text/plain' });
        el.addFiles([photo('a.jpg'), notes, photo('b.jpg')]);
        await apply(el);
        expect(selects).toEqual([]);
        expect(el.value).toEqual([]);
        await cancel(el);
        expect(el.value.map((f) => f.name)).toEqual(['a.jpg', 'notes.txt', 'b.jpg']);
        expect(await text(el.value[0])).toBe('edited');
        expect(el.value[2]).toBeInstanceOf(File);
        expect(await text(el.value[2])).toBe('pppppppppp');
        expect(selects).toHaveLength(1);
        expect(selects[0].map((f) => f.name)).toEqual(['a.jpg', 'notes.txt', 'b.jpg']);
    });

    it('adds what arrives during an edit after it, in order, counting max-files once', async () => {
        const { el, errors } = await mount({ edit: '', multiple: '', 'max-files': '2' });
        el.addFiles([photo('a.jpg')]);
        await opened(el);
        el.addFiles([new File(['t'], 'notes.txt', { type: 'text/plain' }), new File(['u'], 'more.txt', { type: 'text/plain' })]);
        await settle();
        expect(el.value).toEqual([]);
        part(el, 'editApply')!.click();
        await settle();
        expect(el.value.map((f) => f.name)).toEqual(['a.jpg', 'notes.txt']);
        expect(errors).toEqual(['more.txt']);
    });

    it('accepts a photo over max-size that the edit brought under it, and refuses one still over it', async () => {
        const { el, errors } = await mount({ edit: '', multiple: '', 'max-size': '8' });
        exported = 'small';
        el.addFiles([photo('big.jpg', 20)]);
        await apply(el);
        expect(el.value.map((f) => f.name)).toEqual(['big.jpg']);
        expect(errors).toEqual([]);

        exported = 'still far too large';
        el.addFiles([photo('huge.jpg', 30)]);
        await apply(el);
        expect(el.value.map((f) => f.name)).toEqual(['big.jpg']);
        expect(errors).toEqual(['huge.jpg']);
        expect(el.querySelector('[role="status"]')?.textContent).toContain('huge.jpg');
    });

    it('starts an auto upload only after the last image is edited', async () => {
        const { el } = await mount({ edit: '', multiple: '', auto: '' });
        const sent: string[] = [];
        el.uploader = (file: File) => { sent.push(file.name); return new Promise(() => {}); };
        el.addFiles([photo('a.jpg'), photo('b.jpg')]);
        await apply(el);
        expect(sent).toEqual([]);
        await apply(el);
        expect(sent).toEqual(['a.jpg', 'b.jpg']);
    });
});

describe('editedFile', () => {
    it('keeps the name when the type is kept, and changes only the extension when it is not', () => {
        const jpeg = photo('holiday.photo.jpg');
        expect(editedFile(jpeg, new Blob(['x'], { type: 'image/jpeg' })).name).toBe('holiday.photo.jpg');
        expect(editedFile(jpeg, new Blob(['x'], { type: 'image/png' })).name).toBe('holiday.photo.png');
        expect(editedFile(new File(['x'], 'scan', { type: 'image/tiff' }), new Blob(['x'], { type: 'image/png' })).name).toBe('scan.png');
    });
});
