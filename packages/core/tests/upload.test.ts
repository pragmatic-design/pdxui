// Coverage (network): uploadFile (XHR) + downloadFile (fetch/stream) with mocks.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { effect } from '../src/reactivity/signal';
import { uploadFile, downloadFile } from '../src/http/upload';
import { AbortError, HttpError, HttpTimeoutError } from '../src/http/types';

class FakeXHR {
    static instances: FakeXHR[] = [];
    upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    status = 0;
    statusText = '';
    responseText = '';
    method = '';
    url = '';
    headers: Record<string, string> = {};
    sent: unknown;
    open(m: string, u: string) { this.method = m; this.url = u; }
    setRequestHeader(k: string, v: string) { this.headers[k] = v; }
    send(body: unknown) { this.sent = body; FakeXHR.instances.push(this); }
    abort() { this.onabort?.(); }
}

afterEach(() => { vi.unstubAllGlobals(); FakeXHR.instances = []; });

describe('uploadFile', () => {
    it('tracks progress and resolves with parsed JSON on success', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const file = new Blob(['x'.repeat(100)]);
        const h = uploadFile('/api/upload', file, { fieldName: 'avatar', headers: { 'X-T': '1' } });
        const xhr = FakeXHR.instances[0];

        expect(h.total()).toBe(100);
        expect(xhr.method).toBe('POST');
        expect(xhr.headers['X-T']).toBe('1');
        expect(xhr.sent).toBeInstanceOf(FormData);

        xhr.upload.onprogress!({ lengthComputable: true, loaded: 50, total: 100 });
        expect(h.progress()).toBe(50);
        expect(h.loaded()).toBe(50);

        xhr.status = 200;
        xhr.responseText = '{"ok":true}';
        xhr.onload!();
        await expect(h.result).resolves.toEqual({ ok: true });
        expect(h.status()).toBe('done');
        expect(h.progress()).toBe(100);
    });

    it('sends a raw blob when no fieldName, and rejects on HTTP error', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const file = new Blob(['data']);
        const h = uploadFile('/api/upload', file);
        const xhr = FakeXHR.instances[0];
        expect(xhr.sent).toBe(file);
        xhr.status = 500;
        xhr.statusText = 'Server Error';
        xhr.onload!();
        const error = await h.result.then(() => null, (e: unknown) => e);
        expect(error).toBeInstanceOf(HttpError);
        expect((error as HttpError).status).toBe(500);
        expect(h.status()).toBe('error');
    });

    // #1814: the same typed errors as the HTTP client, so a caller branches on the status and reads
    // the server's body instead of parsing a message.
    it('rejects with an HttpError that carries the status and the parsed body', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const h = uploadFile('/api/upload', new Blob(['a']));
        const xhr = FakeXHR.instances[0];
        xhr.status = 409;
        xhr.statusText = 'Conflict';
        xhr.responseText = '{"code":"conflict","message":"taken"}';
        xhr.onload!();
        const error = await h.result.then(() => null, (e: unknown) => e);
        expect(error).toBeInstanceOf(HttpError);
        expect(error).toMatchObject({ status: 409, statusText: 'Conflict', url: '/api/upload', data: { code: 'conflict', message: 'taken' } });
    });

    it('keeps a body that is not JSON as its text', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const h = uploadFile('/u', new Blob(['a']));
        const xhr = FakeXHR.instances[0];
        xhr.status = 403;
        xhr.responseText = 'no';
        xhr.onload!();
        await expect(h.result).rejects.toMatchObject({ status: 403, data: 'no' });
    });

    it('rejects on network error, with an AbortError on abort, and with an HttpTimeoutError on its timeout', async () => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const h1 = uploadFile('/u', new Blob(['a']));
        FakeXHR.instances[0].onerror!();
        await expect(h1.result).rejects.toThrow('network error');

        const h2 = uploadFile('/u', new Blob(['a']));
        h2.abort();
        await expect(h2.result).rejects.toBeInstanceOf(AbortError);

        const h3 = uploadFile('/u', new Blob(['a']), { timeout: 50 });
        (FakeXHR.instances[2] as unknown as { ontimeout: () => void }).ontimeout();
        const timedOut = await h3.result.then(() => null, (e: unknown) => e);
        expect(timedOut).toBeInstanceOf(HttpTimeoutError);
        expect((timedOut as HttpTimeoutError).timeout).toBe(50);
    });
});

describe('downloadFile', () => {
    it('leaves the downloading state when the request is aborted', async () => {
        vi.stubGlobal('fetch', vi.fn((_url, init: RequestInit) => new Promise((_resolve, reject) => {
            init.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        })));
        const h = downloadFile('/api/file');
        h.abort();
        await expect(h.result).rejects.toMatchObject({ name: 'AbortError' });
        expect(h.status()).toBe('error');
    });

    it('aborting from the progress callback wins over a buffered final chunk', async () => {
        const body = new ReadableStream<Uint8Array>({
            start(c) { c.enqueue(new Uint8Array(20)); c.close(); },
        });
        vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, headers: new Headers(), body })));
        const h = downloadFile('/api/file');
        const dispose = effect(() => { if (h.loaded()) h.abort(); });
        try {
            await expect(h.result).rejects.toMatchObject({ name: 'AbortError' });
            expect(h.status()).toBe('error');
            expect(body.locked).toBe(false);
        } finally {
            dispose();
        }
    });

    it('counts decoded bytes without comparing them to a compressed Content-Length', async () => {
        let step = 0;
        const body = new ReadableStream<Uint8Array>({
            start(c) { c.enqueue(new Uint8Array(20)); c.close(); },
        });
        vi.stubGlobal('fetch', vi.fn(async () => ({
            ok: true, headers: new Headers({ 'Content-Length': '8', 'Content-Encoding': 'gzip' }), body,
        })));
        const h = downloadFile('/api/file');
        const unsubscribe = effect(() => { step = Math.max(step, h.progress()); });
        const blob = await h.result;
        unsubscribe();
        expect.soft(step).toBeLessThanOrEqual(100);
        expect.soft(h.total()).toBe(0);
        expect(h.loaded()).toBe(20);
        expect(blob.size).toBe(20);
        expect(body.locked).toBe(false);
    });

    it('streams chunks and resolves with a Blob', async () => {
        let read = false;
        const body = {
            getReader: () => ({
                releaseLock() {},
                read: async () => read ? { done: true, value: undefined } : (read = true, { done: false, value: new Uint8Array([1, 2, 3]) }),
            }),
        };
        vi.stubGlobal('fetch', vi.fn(async () => ({
            ok: true,
            status: 200,
            statusText: 'OK',
            headers: new Headers({ 'Content-Length': '3', 'Content-Type': 'text/plain' }),
            body,
        })));
        const h = downloadFile('/api/file');
        const blob = await h.result;
        expect(blob).toBeInstanceOf(Blob);
        expect(h.status()).toBe('done');
        expect(h.progress()).toBe(100);
        expect(h.total()).toBe(3);
    });

    it('falls back to blob() when no stream body', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => ({
            ok: true, status: 200, statusText: 'OK',
            headers: new Headers(), body: null,
            blob: async () => new Blob(['hello']),
        })));
        const h = downloadFile('/api/file');
        await expect(h.result).resolves.toBeInstanceOf(Blob);
        expect(h.status()).toBe('done');
        expect(h.loaded()).toBe(5);
    });

    it('rejects on non-ok response', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => ({
            ok: false, status: 404, statusText: 'Not Found', headers: new Headers(), body: null,
        })));
        const h = downloadFile('/api/missing');
        await expect(h.result).rejects.toThrow('Download failed: 404');
        expect(h.status()).toBe('error');
    });
});
