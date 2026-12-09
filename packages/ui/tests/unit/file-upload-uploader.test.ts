// pdx-file-upload uploads through a function the app gives it, `uploader` (#1710): a file provider, a
// client with its own auth, any backend that is not one URL taking a multipart POST. The rows follow
// it as they follow the built-in request: progress, the check, the failure's message; removing a file
// aborts it through its signal.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/file-upload/pdx-file-upload.pdx';
import type { FileUploader, FileUploaderOptions } from '../../src/file-upload/file-upload-request';

type Upload = HTMLElement & {
    uploader: FileUploader | null;
    auto: boolean;
    addFiles(files: File[]): void;
    uploadAll(): void;
    removeFile(index: number): void;
};

/** One call to the uploader, held open until the test settles it. */
interface Call {
    file: File;
    options: FileUploaderOptions;
    resolve(value: unknown): void;
    reject(error: unknown): void;
}

function uploaderSpy(): { fn: FileUploader; calls: Call[] } {
    const calls: Call[] = [];
    const fn: FileUploader = (file, options) => new Promise((resolve, reject) => { calls.push({ file, options, resolve, reject }); });
    return { fn, calls };
}

async function mount(set: (el: Upload) => void): Promise<Upload> {
    const el = document.createElement('pdx-file-upload') as Upload;
    set(el);
    document.body.appendChild(el);
    await tick(20);
    return el;
}

const row = (el: Element) => el.querySelector('.pdx-file-item') as HTMLElement;
const file = () => new File(['abcd'], 'a.txt', { type: 'text/plain' });

class NoXhr {
    constructor() { throw new Error('the built-in request was used'); }
}

beforeEach(() => {
    cleanup();
    vi.stubGlobal('XMLHttpRequest', NoXhr);
});
afterEach(() => vi.unstubAllGlobals());

describe('pdx-file-upload with an uploader', () => {
    it('hands each file to it, with its path, and the row follows its progress to the check', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; });
        const events: string[] = [];
        for (const name of ['pdx-upload', 'pdx-progress', 'pdx-success']) el.addEventListener(name, () => events.push(name));
        el.addFiles([file()]);
        await tick();
        el.uploadAll();
        await tick();

        expect(spy.calls).toHaveLength(1);
        expect(spy.calls[0].file.name).toBe('a.txt');
        expect(spy.calls[0].options.relativePath).toBe('');
        expect(row(el).className).toContain('pdx-file-uploading');

        spy.calls[0].options.onProgress(40);
        await tick();
        expect(row(el).querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40');

        spy.calls[0].resolve({ id: 7 });
        await tick();
        expect(row(el).className).toContain('pdx-file-success');
        expect(events).toEqual(['pdx-upload', 'pdx-progress', 'pdx-success']);
    });

    it('wins over action, and with auto uploads as the files arrive', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; e.auto = true; e.setAttribute('action', '/upload'); });
        el.addFiles([file()]);
        await tick();
        expect(spy.calls).toHaveLength(1);
    });

    it('shows the message of the Error it rejects with, as the row\'s failure', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; });
        const errors: string[] = [];
        el.addEventListener('pdx-error', (e) => errors.push((e as CustomEvent<{ error: string }>).detail.error));
        el.addFiles([file()]);
        await tick();
        el.uploadAll();
        await tick();
        spy.calls[0].reject(new Error('A file with this name is already there'));
        await tick();
        expect(row(el).className).toContain('pdx-file-error');
        expect(row(el).querySelector('.pdx-file-info .pdx-file-error')?.textContent).toBe('A file with this name is already there');
        expect(errors).toEqual(['A file with this name is already there']);
    });

    it('shows the network error for a rejection that is not an Error', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; });
        el.addFiles([file()]);
        await tick();
        el.uploadAll();
        await tick();
        spy.calls[0].reject('down');
        await tick();
        expect(row(el).querySelector('.pdx-file-info .pdx-file-error')?.textContent).toBe('Network error');
    });

    it('aborts the upload through its signal when the file is removed, and reports no failure', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; });
        const errors: unknown[] = [];
        el.addEventListener('pdx-error', (e) => errors.push(e));
        el.addFiles([file()]);
        await tick();
        el.uploadAll();
        await tick();
        const { signal } = spy.calls[0].options;
        expect(signal.aborted).toBe(false);
        el.removeFile(0);
        expect(signal.aborted).toBe(true);
        spy.calls[0].reject(signal.reason);
        await tick();
        expect(errors).toEqual([]);
        expect(el.querySelector('.pdx-file-item')).toBeNull();
    });

    it('aborts what is running when the element goes', async () => {
        const spy = uploaderSpy();
        const el = await mount((e) => { e.uploader = spy.fn; });
        el.addFiles([file()]);
        await tick();
        el.uploadAll();
        await tick();
        el.remove();
        await tick();
        expect(spy.calls[0].options.signal.aborted).toBe(true);
    });
});
