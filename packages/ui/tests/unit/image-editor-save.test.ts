// pdx-image-editor saving through a file provider (#1860), in happy-dom on the in-memory provider.
// happy-dom has no canvas: the decoding is stood in for, and the export is stubbed to a blob of the type
// asked, so what is measured is where the save goes, not its pixels. That a rotated image is read back
// rotated is measured in Chromium (image-editor.spec.ts).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

vi.mock('../../src/image-editor/image-editor-render', async (original) => ({
    ...(await original<typeof import('../../src/image-editor/image-editor-render')>()),
    exportBlob: async (_bitmap: unknown, _edits: unknown, _limits: unknown, type: string) => new Blob(['edited'], { type }),
}));

import '../../src/image-editor/pdx-image-editor.pdx';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import type { FileEntry, FileProvider } from '../../src/shared/file-provider';
import { editedName } from '../../src/image-editor/image-editor-file';

type Editor = HTMLElement & { provider: FileProvider | null; path: string; type: string; tool: string; save(): Promise<void> };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); await tick(); };
const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement;

let decoded: Blob[] = [];

beforeEach(() => {
    decoded = [];
    vi.stubGlobal('createImageBitmap', async (blob: Blob) => { decoded.push(blob); return { width: 100, height: 50, close() {} }; });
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

const photo = (permissions?: { write: boolean; delete: boolean }) => createMemoryFileProvider({
    entries: [{ path: '/images/photo.jpg', content: 'original', mime: 'image/jpeg', permissions }],
});

/** A provider without replace: the memory one with it taken off. */
function withoutReplace(p: FileProvider): FileProvider {
    const { replace: _replace, ...rest } = p;
    return rest;
}

async function mount(provider: FileProvider, props: Partial<Editor> = {}): Promise<Editor> {
    const el = document.createElement('pdx-image-editor') as Editor;
    Object.assign(el, { provider, path: '/images/photo.jpg', ...props });
    document.body.appendChild(el);
    await settle();
    return el;
}

/** One step in the history: a quarter turn. */
async function turn(el: Editor): Promise<void> {
    el.tool = 'rotate';
    await settle();
    part(el, 'rotateRightButton').click();
    await settle();
}

const savesOf = (el: Editor) => {
    const saves: { blob: Blob; entry?: FileEntry }[] = [];
    el.addEventListener('pdx-save', (e) => saves.push((e as CustomEvent).detail));
    return saves;
};
const errorsOf = (el: Editor) => {
    const errors: unknown[] = [];
    el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent).detail.error));
    return errors;
};
const names = async (p: FileProvider) => (await p.list('/images')).entries.map((e) => e.name).sort();

describe('pdx-image-editor: saving through a file provider', () => {
    it('opens the file at path from the provider when src is null', async () => {
        const el = await mount(photo());
        expect(decoded).toHaveLength(1);
        expect(await decoded[0].text()).toBe('original');
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(true);
    });

    it('a save with replace keeps the path, download gives the new blob, pdx-save carries the entry, and the history is cleared', async () => {
        const p = photo();
        const el = await mount(p);
        const saves = savesOf(el);
        await turn(el);
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(false);
        await el.save();
        expect(saves).toHaveLength(1);
        expect(saves[0].entry).toMatchObject({ path: '/images/photo.jpg', name: 'photo.jpg', mime: 'image/jpeg' });
        expect(await saves[0].blob.text()).toBe('edited');
        expect(await names(p)).toEqual(['photo.jpg']);
        expect(await ((await p.download('/images/photo.jpg')) as Blob).text()).toBe('edited');
        await settle();
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(true);
        expect(part(el, 'status').textContent).toBe('Saved');
    });

    it('after a replace the file written is the source, and the edits start again empty: reopening does not apply them twice', async () => {
        const p = photo();
        const el = await mount(p) as Editor & { edits: { rotation: number } };
        await turn(el);
        expect(el.edits.rotation).toBe(90);
        await el.save();
        await settle();
        expect(el.edits.rotation).toBe(0);
        expect(decoded).toHaveLength(2);
        expect(await decoded[1].text()).toBe('edited');
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(true);
    });

    it('after a copy the file at path is unchanged, so the edits stay on it', async () => {
        const el = await mount(withoutReplace(photo())) as Editor & { edits: { rotation: number } };
        await turn(el);
        await el.save();
        await settle();
        expect(el.edits.rotation).toBe(90);
        expect(decoded).toHaveLength(1);
    });

    it('a provider without replace creates photo (edited).jpg, then photo (edited 2).jpg', async () => {
        const p = withoutReplace(photo());
        const el = await mount(p);
        const saves = savesOf(el);
        await el.save();
        await el.save();
        expect(saves.map((s) => s.entry?.path)).toEqual(['/images/photo (edited).jpg', '/images/photo (edited 2).jpg']);
        expect(await names(p)).toEqual(['photo (edited 2).jpg', 'photo (edited).jpg', 'photo.jpg']);
        expect(await ((await p.download('/images/photo.jpg')) as Blob).text()).toBe('original');
        await settle();
        expect(part(el, 'status').textContent).toBe('Saved as photo (edited 2).jpg');
    });

    it('two saves asked at once run one after the other: two copies, no name taken twice', async () => {
        const p = withoutReplace(photo());
        const el = await mount(p);
        const errors = errorsOf(el);
        await Promise.all([el.save(), el.save()]);
        expect(errors).toEqual([]);
        expect(await names(p)).toEqual(['photo (edited 2).jpg', 'photo (edited).jpg', 'photo.jpg']);
    });

    it('a JPEG source exported as PNG creates photo (edited).png and leaves photo.jpg', async () => {
        const p = photo();
        const el = await mount(p, { type: 'image/png' });
        const saves = savesOf(el);
        await el.save();
        expect(saves[0].entry).toMatchObject({ path: '/images/photo (edited).png', mime: 'image/png' });
        expect(await ((await p.download('/images/photo.jpg')) as Blob).text()).toBe('original');
    });

    it('a read-only file saves a copy', async () => {
        const p = photo({ write: false, delete: false });
        const el = await mount(p);
        const saves = savesOf(el);
        await el.save();
        expect(saves[0].entry?.path).toBe('/images/photo (edited).jpg');
        expect(await ((await p.download('/images/photo.jpg')) as Blob).text()).toBe('original');
    });

    it('a refused upload emits pdx-error and keeps the history', async () => {
        const base = withoutReplace(photo());
        const refused = new Error('the server said no');
        const p: FileProvider = { ...base, upload: async () => { throw refused; } };
        const el = await mount(p);
        const saves = savesOf(el);
        const errors = errorsOf(el);
        await turn(el);
        await el.save();
        await settle();
        expect(errors).toEqual([refused]);
        expect(saves).toEqual([]);
        expect(part(el, 'undoButton').hasAttribute('disabled')).toBe(false);
        expect(part(el, 'status').textContent).toBe('The image could not be saved.');
    });

    it('without a provider, pdx-save carries the blob alone', async () => {
        const el = document.createElement('pdx-image-editor') as Editor & { src: Blob };
        el.src = new Blob([new Uint8Array(4)], { type: 'image/png' });
        document.body.appendChild(el);
        await settle();
        const saves = savesOf(el);
        await el.save();
        expect(saves).toHaveLength(1);
        expect(saves[0].entry).toBeUndefined();
    });
});

describe('editedName', () => {
    it('numbers the copy past the names taken, and takes the extension of a new type', () => {
        expect(editedName('photo.jpg', true, 'image/jpeg', new Set())).toBe('photo (edited).jpg');
        expect(editedName('photo.jpg', true, 'image/jpeg', new Set(['photo (edited).jpg', 'photo (edited 2).jpg']))).toBe('photo (edited 3).jpg');
        expect(editedName('photo.jpeg', false, 'image/webp', new Set())).toBe('photo (edited).webp');
        expect(editedName('scan', true, 'image/png', new Set())).toBe('scan (edited)');
        expect(editedName('.hidden.png', true, 'image/png', new Set())).toBe('.hidden (edited).png');
    });
});
