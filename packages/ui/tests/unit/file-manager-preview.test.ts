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
    it('loads only when shown and releases the current URL when hidden', async () => {
        const el = await mount({});
        expect(part(el, 'preview')).toBeNull();
        expect(customElements.get('pdx-file-preview')).toBeUndefined();
        el.selected = ['/logo.png'];
        el.showPreview = true;
        await vi.waitFor(() => expect(part(el, 'previewImage')?.getAttribute('src')).toBe('blob:pdx-test-1'));
        el.showPreview = false;
        await vi.waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1'));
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

describe('bounded previews', () => {
    it('does not download after a stale thumbnail misses and aborts active reads on close', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        let finish!: (value: null) => void;
        const download = vi.fn(base.download);
        const provider: FileProvider = { ...base, download, thumbnail: () => new Promise(resolve => { finish = resolve; }) };
        const el = await mount({ 'show-preview': '' }, provider);
        await select(el, ['/logo.png']);
        await select(el, ['/report.pdf']);
        finish(null);
        await settle();
        expect(download).toHaveBeenCalledTimes(1);
        const signal = download.mock.calls[0]![1]!.signal!;
        el.remove();
        await settle();
        expect(signal.aborted).toBe(true);
    });

    it('reads text on demand as literal text and never renders active content', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        const download = vi.fn(async () => new Blob(['<em>hello</em>'], { type: 'text/plain' }));
        const el = await mount({ 'show-preview': '' }, { ...base, download });
        await select(el, ['/notes.txt']);
        expect(download).not.toHaveBeenCalled();
        part(el, 'previewRead')!.click();
        await settle();
        expect(part(el, 'previewText')!.textContent).toBe('<em>hello</em>');
        expect(part(el, 'previewText')!.querySelector('em')).toBeNull();
    });

    it('releases media when the selection changes and skips unknown formats', async () => {
        const base = createMemoryFileProvider({ entries: [
            { path: '/film.mp4', content: 'bytes', mime: 'video/mp4' },
            { path: '/archive.bin', content: 'bytes', mime: 'application/octet-stream' },
        ] });
        const download = vi.fn(base.download);
        const el = await mount({ 'show-preview': '' }, { ...base, download });
        await select(el, ['/film.mp4']);
        part(el, 'previewRead')!.click();
        await settle();
        const video = el.querySelector('video[controls]')!;
        expect(video.hasAttribute('autoplay')).toBe(false);
        const pause = vi.spyOn(video as HTMLVideoElement, 'pause').mockImplementation(() => {});
        await select(el, ['/archive.bin']);
        expect(pause).toHaveBeenCalled();
        expect(video.hasAttribute('src')).toBe(false);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
        expect(part(el, 'previewRead')).toBeNull();
        expect(download).toHaveBeenCalledOnce();
    });
});

it('refuses oversized text before download and checks a provider that understates its size', async () => {
    const content = new Blob(['a'.repeat(65537)], { type: 'text/plain' });
    const base = createMemoryFileProvider({ entries: [
        { path: '/large.txt', content, mime: 'text/plain' },
        { path: '/small.txt', content: 'a', mime: 'text/plain' },
    ] });
    const download = vi.fn(async () => content);
    const el = await mount({ 'show-preview': '' }, { ...base, download });
    for (const name of ['large', 'small']) {
        await select(el, ['/' + name + '.txt']);
        part(el, 'previewRead')!.click();
        await settle();
        expect(part(el, 'previewError')).not.toBeNull();
        expect(part(el, 'previewText')).toBeNull();
        expect(download).toHaveBeenCalledTimes(name === 'large' ? 0 : 1);
    }
});

describe('file content permissions', () => {
    const permissions = { read: false, write: false, delete: false };
    const locked = { path: '/private.png', content: 'bytes', mime: 'image/png', permissions };

    it('does not ask for a thumbnail, content or a pick when only metadata is available', async () => {
        const base = createMemoryFileProvider({ entries: [locked, ...SEED] });
        const thumbnail = vi.fn(async () => null);
        const download = vi.fn(base.download);
        const el = await mount({ 'show-preview': '', pick: '' }, { ...base, thumbnail, download });
        await select(el, [locked.path]);
        expect(thumbnail).not.toHaveBeenCalled();
        expect(download).not.toHaveBeenCalled();
        expect(part(el, 'previewError')?.textContent).toContain('not allowed');
        expect(part(el, 'choose')?.hasAttribute('disabled')).toBe(true);
        await select(el, [locked.path, '/logo.png']);
        expect(part(el, 'choose')?.hasAttribute('disabled')).toBe(true);
    });

    it('revokes an existing preview when only the permission changes on refresh', async () => {
        const base = createMemoryFileProvider({ entries: SEED });
        let restricted = false;
        const el = await mount({ 'show-preview': '' }, {
            ...base,
            async list(path) {
                const listing = await base.list(path);
                if (restricted) for (const entry of listing.entries) entry.permissions = permissions;
                return listing;
            },
        });
        await select(el, ['/logo.png']);
        expect(part(el, 'previewImage')).not.toBeNull();
        restricted = true;
        await el.refresh();
        await settle();
        expect(part(el, 'previewImage')).toBeNull();
        expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
        restricted = false;
        await el.refresh();
        await settle();
        expect(part(el, 'previewImage')).not.toBeNull();
    });

    it('refuses direct downloads and copies of a folder containing a restricted file', async () => {
        const base = createMemoryFileProvider({ entries: [{ ...locked, path: '/a/private.png' }, { path: '/b/' }] });
        await expect(base.download('/a/private.png')).rejects.toMatchObject({ code: 'forbidden' });
        await expect(base.copy!(['/a'], '/b')).rejects.toMatchObject({ code: 'forbidden' });
        expect((await base.list('/b')).entries).toEqual([]);
    });
});

it('releases failed media immediately and offers another attempt for a readable file', async () => {
    const base = createMemoryFileProvider({ entries: [{ path: '/note.wav', content: 'bytes', mime: 'audio/wav' }] });
    const el = await mount({ 'show-preview': '' }, base);
    await select(el, ['/note.wav']);
    part(el, 'previewRead')!.click();
    await settle();
    const audio = el.querySelector('audio')!;
    audio.dispatchEvent(new Event('error'));
    await settle();
    expect(part(el, 'previewError')).not.toBeNull();
    expect(el.querySelector('audio')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pdx-test-1');
    part(el, 'previewRead')!.click();
    await settle();
    expect(el.querySelector('audio')?.getAttribute('src')).toBe('blob:pdx-test-2');
    expect(part(el, 'previewError')).toBeNull();
});
