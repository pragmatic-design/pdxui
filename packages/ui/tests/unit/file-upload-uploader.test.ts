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
    action: string;
    concurrency: number;
    multiple: boolean;
    clear(): void;
    addFiles(files: File[]): void;
    uploadAll(): void;
    retryFile(index: number): void;
    value: File[];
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
    it('releases the slot when a native request cannot even start', async () => {
        const el = await mount(e => { e.action = '/upload'; e.multiple = true; e.concurrency = 1; });
        const failed = vi.fn();
        el.addEventListener('pdx-error', failed);
        el.addFiles([file(), file()]);
        el.uploadAll();
        await tick();
        expect(failed).toHaveBeenCalledTimes(2);
    });

    it('limits starts, skips removed files, releases errors and cancels the backlog on clear', async () => {
        const spy = uploaderSpy();
        const el = await mount(e => { e.uploader = spy.fn; e.multiple = true; e.concurrency = 2; });
        const files = Array.from({ length: 6 }, (_, index) => new File(['x'], index + '.txt'));
        const started = vi.fn();
        el.addEventListener('pdx-upload', started);
        el.addFiles(files);
        el.uploadAll();
        el.uploadAll();
        await tick();
        expect(spy.calls.map(call => call.file.name)).toEqual(['0.txt', '1.txt']);
        expect(started).toHaveBeenCalledTimes(2);
        el.removeFile(2);
        spy.calls[0].reject(new Error('Retry later'));
        await tick();
        expect(spy.calls[2].file).toBe(files[3]);
        el.removeFile(1);
        await tick();
        expect(spy.calls[1].options.signal.aborted).toBe(true);
        expect(spy.calls[3].file).toBe(files[4]);
        el.clear();
        await tick();
        expect(spy.calls).toHaveLength(4);
        expect(spy.calls.slice(2).every(call => call.options.signal.aborted)).toBe(true);
    });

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

    it('does not send files removed by a synchronous upload listener', async () => {
        const spy = uploaderSpy();
        const el = await mount(e => { e.uploader = spy.fn; });
        el.value = [file(), file()];
        await tick();
        el.addEventListener('pdx-upload', () => { el.remove(); }, { once: true });
        el.uploadAll();
        await tick();
        expect(spy.calls).toHaveLength(0);
    });

    it('aborts only removed files on external replacement, including repeated references', async () => {
        const spy = uploaderSpy();
        const el = await mount(e => { e.uploader = spy.fn; });
        const keep = file();
        el.value = [keep, file()];
        await tick();
        const success = vi.fn();
        el.addEventListener('pdx-success', success);
        el.uploadAll();
        await tick();
        el.value = [keep, keep];
        await tick();
        expect.soft(spy.calls.map(c => c.options.signal.aborted)).toEqual([false, true]);
        spy.calls[1].resolve(true);
        await tick();
        expect.soft(success).not.toHaveBeenCalled();
        el.uploadAll();
        await tick();
        expect.soft(spy.calls).toHaveLength(3);
        el.remove();
        await tick();
        expect(spy.calls.every(c => c.options.signal.aborted)).toBe(true);
    });

    it('retries one failure, ignores late progress and does not resubmit successes', async () => {
        const spy = uploaderSpy();
        const el = await mount(e => { e.uploader = spy.fn; });
        el.value = [file(), file()];
        await tick();
        el.uploadAll();
        await tick();
        spy.calls[0].reject(new Error('Try again'));
        spy.calls[1].resolve(true);
        await tick();
        const progress = vi.fn();
        el.addEventListener('pdx-progress', progress);
        spy.calls[0].options.onProgress(92);
        expect.soft(progress).not.toHaveBeenCalled();
        el.retryFile(0);
        el.retryFile(0);
        el.retryFile(1);
        await tick();
        expect(spy.calls).toHaveLength(3);
        expect(row(el).textContent).not.toContain('Try again');
        expect(row(el).querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('0');
        spy.calls[2].resolve(true);
        await tick();
        expect(el.querySelectorAll('.pdx-file-success')).toHaveLength(2);
    });

    it('a synchronous uploader failure does not strand later files', async () => {
        const spy = uploaderSpy();
        const el = await mount(e => {
            e.uploader = (f, options) => {
                if (f.name === 'bad') throw new Error('Rejected');
                return spy.fn(f, options);
            };
        });
        el.value = [new File(['bad'], 'bad'), file()];
        await tick();
        el.uploadAll();
        await tick();
        expect(row(el).textContent).toContain('Rejected');
        expect(spy.calls).toHaveLength(1);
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
