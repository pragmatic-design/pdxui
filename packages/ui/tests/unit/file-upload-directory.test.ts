// pdx-file-upload takes whole folders (#1704): with `directory`, the picker opens a folder and a dropped
// folder is read through its entries, recursively. Each file keeps its path in the folder, which the
// events carry and the upload sends as the file's name; a folder over max-files is refused whole.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';

type Upload = HTMLElement & { uploadAll(): void };

interface Selected { files: File[]; relativePaths: string[] }
interface Refused { file: File; files?: File[]; error: string }

async function mount(attrs: Record<string, string> = {}): Promise<{ el: Upload; selected: Selected[]; errors: Refused[] }> {
    const el = document.createElement('pdx-file-upload') as Upload;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const selected: Selected[] = [];
    const errors: Refused[] = [];
    el.addEventListener('pdx-select', (e) => selected.push((e as CustomEvent).detail as Selected));
    el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent).detail as Refused));
    document.body.appendChild(el);
    await tick(20);
    return { el, selected, errors };
}

// ─── A stubbed entry tree, the shape of the File and Directory Entries API ───────────────

interface FakeEntry { isFile: boolean; isDirectory: boolean; name: string; fullPath: string }

function fileEntry(path: string, bytes = 4): FakeEntry & { file(ok: (f: File) => void): void } {
    const name = path.split('/').pop()!;
    return { isFile: true, isDirectory: false, name, fullPath: '/' + path, file: (ok) => ok(new File(['x'.repeat(bytes)], name, { type: 'text/plain' })) };
}

/** A folder whose reader hands its children two at a time, as a browser does in batches, then []. */
function dirEntry(path: string, children: FakeEntry[]): FakeEntry & { createReader(): { readEntries(ok: (e: FakeEntry[]) => void): void } } {
    return {
        isFile: false, isDirectory: true, name: path.split('/').pop()!, fullPath: '/' + path,
        createReader: () => {
            let at = 0;
            return { readEntries: (ok) => { const batch = children.slice(at, at + 2); at += batch.length; setTimeout(() => ok(batch), 0); } };
        },
    };
}

function drop(target: Element, entries: FakeEntry[]): void {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    const items = entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry }));
    Object.defineProperty(event, 'dataTransfer', { value: { items, files: [] } });
    target.dispatchEvent(event);
}

/** photos/ holding a.txt, b.txt and trip/c.txt: three files, one of them two levels down. */
const photos = () => dirEntry('photos', [
    fileEntry('photos/a.txt'),
    fileEntry('photos/b.txt'),
    dirEntry('photos/trip', [fileEntry('photos/trip/c.txt')]),
]);

const dropzone = (el: Element) => el.querySelector('.pdx-file-dropzone') as HTMLElement;
const settle = async () => { for (let i = 0; i < 6; i++) await tick(5); };
/**
 * A dropped folder is read by a chunk the component imports on the drop, so how long it takes is the
 * module graph's, not a number of ticks: wait for what the test reads, then for the render after it.
 */
const settled = (seen: () => number) => vi.waitFor(() => expect(seen()).toBeGreaterThan(0), { timeout: 5000 }).then(() => tick());

beforeEach(cleanup);

describe('a dropped folder', () => {
    it('comes out as its files, nested ones included, each with its path in the folder', async () => {
        const { el, selected } = await mount({ directory: '', multiple: '' });
        drop(dropzone(el), [photos()]);
        await settled(() => selected.length);
        expect(selected).toHaveLength(1);
        expect(selected[0].files.map(f => f.name)).toEqual(['a.txt', 'b.txt', 'c.txt']);
        expect(selected[0].relativePaths).toEqual(['photos/a.txt', 'photos/b.txt', 'photos/trip/c.txt']);
        // The list says where each one came from.
        expect([...el.querySelectorAll('.pdx-file-name')].map(n => n.textContent)).toEqual(['photos/a.txt', 'photos/b.txt', 'photos/trip/c.txt']);
    });

    it('over max-files is refused whole, with one pdx-error', async () => {
        const { el, selected, errors } = await mount({ directory: '', multiple: '', 'max-files': '2' });
        drop(dropzone(el), [photos()]);
        await settled(() => errors.length);
        expect(selected).toEqual([]);
        expect(errors).toHaveLength(1);
        expect(errors[0].files?.map(f => f.name)).toEqual(['a.txt', 'b.txt', 'c.txt']);
        expect(errors[0].error).toBe('Too many files (max 2)');
        expect(el.querySelectorAll('.pdx-file-item')).toHaveLength(0);
        expect(el.querySelector('.pdx-file-rejections')!.textContent).toContain('photos: Too many files (max 2)');
    });

    it('max-size still applies to each of its files', async () => {
        const { el, selected, errors } = await mount({ directory: '', multiple: '', 'max-size': '10' });
        drop(dropzone(el), [dirEntry('docs', [fileEntry('docs/small.txt', 4), fileEntry('docs/big.txt', 20)])]);
        await settled(() => selected.length);
        expect(selected[0].relativePaths).toEqual(['docs/small.txt']);
        expect(errors.map(e => `${e.file.name}: ${e.error}`)).toEqual(['big.txt: File too large (max 10 B)']);
    });

    it('control — without `directory`, a drop adds the files the browser hands over and reads no entry', async () => {
        const { el, selected } = await mount({ multiple: '' });
        const event = new Event('drop', { bubbles: true, cancelable: true });
        const entry = vi.fn(() => photos());
        Object.defineProperty(event, 'dataTransfer', { value: { items: [{ kind: 'file', webkitGetAsEntry: entry }], files: [new File(['x'], 'loose.txt')] } });
        dropzone(el).dispatchEvent(event);
        await settle();
        expect(selected.map(s => s.files.map(f => f.name))).toEqual([['loose.txt']]);
        expect(entry).not.toHaveBeenCalled();
    });
});

describe('the picker', () => {
    it('opens a folder with `directory`', async () => {
        const { el } = await mount({ directory: '' });
        expect(el.querySelector('input[type="file"]')!.hasAttribute('webkitdirectory')).toBe(true);
    });

    it('control — opens files without it', async () => {
        const { el } = await mount();
        expect(el.querySelector('input[type="file"]')!.hasAttribute('webkitdirectory')).toBe(false);
    });

    it('a picked folder keeps the path the browser gives each file', async () => {
        const { el, selected } = await mount({ directory: '', multiple: '' });
        const input = el.querySelector('input[type="file"]') as HTMLInputElement;
        const picked = ['site/index.html', 'site/css/main.css'].map((p) => {
            const f = new File(['x'], p.split('/').pop()!);
            Object.defineProperty(f, 'webkitRelativePath', { value: p });
            return f;
        });
        Object.defineProperty(input, 'files', { value: picked, configurable: true });
        input.dispatchEvent(new Event('change'));
        await settle();
        expect(selected[0].relativePaths).toEqual(['site/index.html', 'site/css/main.css']);
    });
});

describe('the drop area says it takes a folder', () => {
    type WithSnippet = Upload & { dropzone?: (dragging: boolean, disabled: boolean, directory: boolean) => Node };
    const snippet = (_dragging: boolean, _disabled: boolean, directory: boolean): Node => {
        const p = document.createElement('p');
        p.className = 'custom';
        p.textContent = directory ? 'Drop a folder' : 'Drop files';
        return p;
    };

    it('the dropzone snippet gets `directory` as its third argument', async () => {
        const el = document.createElement('pdx-file-upload') as WithSnippet;
        el.setAttribute('directory', '');
        el.dropzone = snippet;
        document.body.appendChild(el);
        await tick(20);
        expect(dropzone(el).querySelector('.custom')?.textContent).toBe('Drop a folder');
        el.removeAttribute('directory');
        await tick();
        expect(dropzone(el).querySelector('.custom')?.textContent).toBe('Drop files');
    });

    it('the default label speaks of a folder with `directory`', async () => {
        const { el } = await mount({ directory: '' });
        expect(dropzone(el).querySelector('.pdx-file-dropzone-label')?.textContent).toBe('Drop a folder here or click to browse');
    });
});

/** The request the component sends, held by hand: no network. */
class FakeXhr {
    static sent: FormData[] = [];
    status = 0;
    responseText = '';
    upload = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    open(): void {}
    send(body: FormData): void { FakeXhr.sent.push(body); }
    abort(): void {}
}

describe('uploading a folder', () => {
    beforeEach(() => { FakeXhr.sent = []; vi.stubGlobal('XMLHttpRequest', FakeXhr); });
    afterEach(() => vi.unstubAllGlobals());

    it('sends each file under its path in the folder, as the field\'s filename', async () => {
        const { el } = await mount({ directory: '', multiple: '', action: '/upload', name: 'doc' });
        drop(dropzone(el), [photos()]);
        await settled(() => el.querySelectorAll('.pdx-file-item').length);
        el.uploadAll();
        await tick();
        expect(FakeXhr.sent.map(body => (body.get('doc') as File).name)).toEqual(['photos/a.txt', 'photos/b.txt', 'photos/trip/c.txt']);
    });
});
