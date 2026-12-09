// pdx-file-manager's preview pane (#1710): with `show-preview`, the entry selected is shown beside the
// files: an image as a picture (the provider's thumbnail, or its content), a PDF as a link that opens
// it, any entry with its name, kind, size and date. Driven by the in-memory provider.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';

import '../../src/file-manager/pdx-file-manager.pdx';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import type { FileProvider } from '../../src/shared/file-provider';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(20); await frame(); await frame(); await tick(); await frame(); await tick(); };

type Manager = HTMLElement & Record<string, any>;

const SEED = [
    { path: '/docs/' },
    { path: '/logo.png', content: 'png-bytes', mime: 'image/png' },
    { path: '/photo.jpg', content: 'jpg-bytes', mime: 'image/jpeg' },
    { path: '/report.pdf', content: '%PDF-1.7', mime: 'application/pdf' },
    { path: '/notes.txt', content: 'hello', mime: 'text/plain' },
];

async function mount(attrs: Record<string, string> = { 'show-preview': '' }, provider: FileProvider = createMemoryFileProvider({ entries: SEED })): Promise<Manager> {
    const el = document.createElement('pdx-file-manager') as Manager;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.provider = provider;
    document.body.appendChild(el);
    await settle();
    return el;
}

const part = (el: Element, name: string) => el.querySelector(`[data-part="${name}"]`) as HTMLElement | null;
const select = async (el: Manager, paths: string[]) => { el.selected = paths; await settle(); };

let made = 0;
beforeEach(() => {
    cleanup();
    made = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:pdx-test-${++made}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); });

describe('pdx-file-manager: the preview pane (#1710)', () => {
    it('is not there without show-preview', async () => {
        const el = await mount({});
        expect(part(el, 'preview')).toBeNull();
    });

    it('says what to do with nothing selected, and how many with more than one', async () => {
        const el = await mount();
        const pane = part(el, 'preview')!;
        expect(pane.getAttribute('aria-label')).toBe('Preview');
        expect(part(el, 'previewEmpty')!.textContent).toMatch(/Select a file/);
        await select(el, ['/logo.png', '/notes.txt']);
        expect(part(el, 'previewEmpty')!.textContent).toMatch(/2 selected/);
        expect(part(el, 'previewImage')).toBeNull();
    });

    it('shows an image selected from its content, and lets the last picture go when another is selected', async () => {
        const el = await mount();
        await select(el, ['/logo.png']);
        const img = part(el, 'previewImage') as HTMLImageElement;
        expect(img.getAttribute('src')).toBe('blob:pdx-test-1');
        expect(img.getAttribute('alt')).toBe('logo.png');
        expect(part(el, 'previewName')!.textContent).toBe('logo.png');
        await select(el, ['/photo.jpg']);
        expect(part(el, 'previewImage')!.getAttribute('src')).toBe('blob:pdx-test-2');
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
    });

    it('takes the provider\'s thumbnail when it has one, and does not download the file', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        const download = vi.spyOn(base, 'download');
        const provider: FileProvider = { ...base, download, thumbnail: async (path, size) => `https://cdn.test${path}?w=${size}` };
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/logo.png']);
        expect(part(el, 'previewImage')!.getAttribute('src')).toMatch(/^https:\/\/cdn\.test\/logo\.png\?w=\d+$/);
        expect(download).not.toHaveBeenCalled();
    });

    it('opens a PDF given as content in a new tab, typed as a PDF whatever the provider said', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const base = createMemoryFileProvider({ entries: SEED });
        const provider: FileProvider = { ...base, download: async () => new Blob(['<script>x</script>'], { type: 'text/html' }) };
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/report.pdf']);
        const button = part(el, 'previewOpen')!;
        expect(button.localName).toBe('button');
        expect(URL.createObjectURL).not.toHaveBeenCalled();
        button.click();
        button.click();
        const made = (URL.createObjectURL as unknown as { mock: { calls: Blob[][] } }).mock.calls;
        expect(made).toHaveLength(1);
        expect(made[0][0].type).toBe('application/pdf');
        expect(open).toHaveBeenCalledWith('blob:pdx-test-1', '_blank', 'noopener');
        expect(part(el, 'previewImage')).toBeNull();
        await select(el, ['/notes.txt']);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
    });

    it('links a PDF the provider gives a URL for, and drops a URL that would run script', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        const provider: FileProvider = { ...base, download: async (path) => (path === '/report.pdf' ? `https://files.test${path}` : 'javascript:alert(1)') };
        await base.upload('/', new File(['x'], 'evil.pdf', { type: 'application/pdf' }));
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/report.pdf']);
        const link = part(el, 'previewOpen') as HTMLAnchorElement;
        expect(link.localName).toBe('a');
        expect(link.getAttribute('href')).toBe('https://files.test/report.pdf');
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noopener');
        await select(el, ['/evil.pdf']);
        expect(part(el, 'previewOpen')!.getAttribute('href') ?? '').not.toMatch(/javascript/);
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('shows any other entry by its details, and downloads nothing for it', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        const download = vi.spyOn(base, 'download');
        const el = await mount({ 'show-preview': '' }, base);
        await select(el, ['/notes.txt']);
        expect(part(el, 'previewName')!.textContent).toBe('notes.txt');
        expect(part(el, 'previewDetails')!.textContent).toMatch(/text\/plain/);
        expect(part(el, 'previewDetails')!.textContent).toMatch(/5 B/);
        await select(el, ['/docs']);
        expect(part(el, 'previewName')!.textContent).toBe('docs');
        expect(part(el, 'previewDetails')!.textContent).toMatch(/Folder/);
        expect(download).not.toHaveBeenCalled();
        expect(part(el, 'previewImage')).toBeNull();
        expect(part(el, 'previewOpen')).toBeNull();
    });

    it('says so when the file cannot be read', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        const provider: FileProvider = { ...base, download: async () => { throw new Error('gone'); } };
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/logo.png']);
        expect(part(el, 'previewImage')).toBeNull();
        expect(part(el, 'previewError')!.textContent).toMatch(/No preview/);
    });

    it('says so when the picture cannot be drawn, its bytes not an image', async () => {
        const el = await mount();
        await select(el, ['/logo.png']);
        part(el, 'previewImage')!.dispatchEvent(new Event('error'));
        await settle();
        expect(part(el, 'previewImage')).toBeNull();
        expect(part(el, 'previewIcon')).not.toBeNull();
        expect(part(el, 'previewError')!.textContent).toMatch(/No preview/);
    });

    it('shows the last entry selected, not one that loaded late', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        let release!: () => void;
        const slow = new Promise<void>((r) => { release = r; });
        const provider: FileProvider = {
            ...base,
            download: async (path) => { if (path === '/logo.png') await slow; return base.download(path); },
        };
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/logo.png']);
        await select(el, ['/photo.jpg']);
        release();
        await settle();
        expect(part(el, 'previewName')!.textContent).toBe('photo.jpg');
        const img = part(el, 'previewImage')!;
        expect(img.getAttribute('alt')).toBe('photo.jpg');
        // The late picture was not made at all: one object URL, the photo's.
        expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
        expect(img.getAttribute('src')).toBe('blob:pdx-test-1');
    });

    it('lets its picture go when the pane is turned off, the selection kept', async () => {
        const el = await mount();
        await select(el, ['/logo.png']);
        el.showPreview = false;
        await settle();
        expect(part(el, 'preview')).toBeNull();
        expect(el.selected).toEqual(['/logo.png']);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
    });

    it('lets its picture go when the file manager leaves the page', async () => {
        const el = await mount();
        await select(el, ['/logo.png']);
        el.remove();
        await settle();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
    });
});
