// The HTTP file provider (#1710) against the contract every provider runs. The server is the REST
// contract of the site's providers page, written here over the in-memory provider: if the client and
// this server pass the same suite as the memory provider, a server that speaks the contract needs no
// adapter.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createHttpFileProvider } from '../../src/shared/http-file-provider';
import { createMemoryFileProvider } from '../../src/shared/memory-file-provider';
import { FileProviderError, type FileProvider } from '../../src/shared/file-provider';
import { describeFileProvider, SEED } from './file-provider-contract';

const STATUS = { 'not-found': 404, conflict: 409, forbidden: 403, invalid: 400 } as const;
const BASE = 'http://files.test/api/files';

/** The contract's routes over `store`: what a server does, answering as the providers page says. */
async function serve(store: FileProvider, method: string, url: URL, body: unknown): Promise<Response> {
    const q = (k: string) => url.searchParams.get(k) ?? '';
    const b = (body ?? {}) as { path?: string; name?: string; paths?: string[]; to?: string };
    const json = (data: unknown, status = 200) => new Response(data === undefined ? null : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
    try {
        switch (`${method} ${url.pathname.replace('/api/files/', '')}`) {
            case 'GET list': return json(await store.list(q('path')));
            case 'GET stat': return json(await store.stat(q('path')));
            case 'POST folders': return json(await store.createFolder(b.path!), 201);
            case 'POST rename': return json(await store.rename(b.path!, b.name!));
            case 'POST move': await store.move(b.paths!, b.to!); return new Response(null, { status: 204 });
            case 'POST copy': await store.copy!(b.paths!, b.to!); return new Response(null, { status: 204 });
            case 'POST remove': await store.remove(b.paths!); return new Response(null, { status: 204 });
            case 'GET download': return new Response(await store.download(q('path')) as Blob, { status: 200 });
            default: return json({ message: 'no such route' }, 404);
        }
    } catch (error) {
        if (error instanceof FileProviderError) return json({ code: error.code, message: error.message }, STATUS[error.code]);
        throw error;
    }
}

/** The upload and replace routes, reached through XMLHttpRequest as core's uploadFile sends them. */
function fakeXhr(store: () => FileProvider, seen: { headers: Record<string, string>[]; xhr: { method: string; url: string }[] }) {
    return class {
        upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 0;
        statusText = '';
        responseText = '';
        private method = '';
        private url = '';
        private headers: Record<string, string> = {};
        private aborted = false;
        open(m: string, u: string) { this.method = m; this.url = u; }
        setRequestHeader(k: string, v: string) { this.headers[k] = v; }
        abort() { this.aborted = true; this.onabort?.(); }
        send(fd: FormData) {
            seen.headers.push(this.headers);
            seen.xhr.push({ method: this.method, url: this.url });
            const file = fd.get('file') as File;
            const target = new URL(this.url);
            const path = target.searchParams.get('path') ?? '';
            const write = (): Promise<unknown> => {
                if (target.pathname.endsWith('/upload')) return store().upload(path, file);
                if (target.pathname.endsWith('/replace')) return store().replace!(path, file);
                throw new Error(`no such route: ${target.pathname}`);
            };
            // A task later, as a network answers: a test can abort between the send and the answer.
            setTimeout(async () => {
                if (this.aborted) return;
                this.upload.onprogress?.({ lengthComputable: true, loaded: file.size, total: file.size });
                try {
                    const entry = await write();
                    this.status = target.pathname.endsWith('/upload') ? 201 : 200;
                    this.responseText = JSON.stringify(entry);
                } catch (error) {
                    if (!(error instanceof FileProviderError)) throw error;
                    this.status = STATUS[error.code];
                    this.responseText = JSON.stringify({ code: error.code, message: error.message });
                }
                if (!this.aborted) this.onload?.();
            }, 0);
        }
    };
}

function httpOver(seed: Parameters<typeof createMemoryFileProvider>[0], extra: Partial<Parameters<typeof createHttpFileProvider>[0]> = {}) {
    const store = createMemoryFileProvider(seed);
    const seen = { headers: [] as Record<string, string>[], xhr: [] as { method: string; url: string }[], requests: [] as { url: string; headers: Record<string, string> }[] };
    vi.stubGlobal('XMLHttpRequest', fakeXhr(() => store, seen));
    const provider = createHttpFileProvider({
        baseUrl: BASE,
        fetch: async (input, init) => {
            const url = new URL(String(input));
            seen.requests.push({ url: url.toString(), headers: (init?.headers ?? {}) as Record<string, string> });
            return serve(store, init?.method ?? 'GET', url, init?.body ? JSON.parse(String(init.body)) : undefined);
        },
        ...extra,
    });
    return { provider, seen };
}

afterEach(() => vi.unstubAllGlobals());

describeFileProvider('createHttpFileProvider', (seed) => httpOver({ entries: seed }, { replace: true }).provider);

describe('createHttpFileProvider', () => {
    it('sends the path in the query of a read and in the JSON body of a change', async () => {
        const { provider, seen } = httpOver({ entries: SEED });
        await provider.list('/docs/');
        await provider.rename('/docs/readme.txt', 'intro.txt');
        expect(seen.requests[0].url).toBe(`${BASE}/list?path=%2Fdocs`);
        expect(seen.requests[1].url).toBe(`${BASE}/rename`);
        expect(seen.requests[1].headers['Content-Type']).toBe('application/json');
    });

    it('reads a baseUrl written with trailing slashes as the same base', async () => {
        const urls: string[] = [];
        const provider = createHttpFileProvider({
            baseUrl: `${BASE}//`,
            fetch: async (input) => { urls.push(String(input)); return new Response(JSON.stringify({ entries: [] })); },
        });
        await provider.list('/');
        expect(urls).toEqual([`${BASE}/list?path=%2F`]);
    });

    it('asks for the headers at every request, so a token that changes is the one sent', async () => {
        let token = 'a';
        const { provider, seen } = httpOver({ entries: SEED }, { headers: () => ({ Authorization: `Bearer ${token}` }) });
        await provider.stat('/notes.txt');
        token = 'b';
        await provider.stat('/notes.txt');
        await provider.upload('/docs', new File(['x'], 'up.txt'));
        expect(seen.requests.map((r) => r.headers.Authorization)).toEqual(['Bearer a', 'Bearer b']);
        expect(seen.headers[0].Authorization).toBe('Bearer b');
    });

    it('reads the refusal from the status when the body carries no code', async () => {
        const provider = createHttpFileProvider({
            baseUrl: BASE,
            fetch: async () => new Response('nope', { status: 403 }),
        });
        const error = await provider.stat('/x').then(() => null, (e: unknown) => e);
        expect(error).toBeInstanceOf(FileProviderError);
        expect((error as FileProviderError).code).toBe('forbidden');
    });

    it('rejects with a plain error on a status that is not a refusal', async () => {
        const provider = createHttpFileProvider({ baseUrl: BASE, fetch: async () => new Response('', { status: 500, statusText: 'Server Error' }) });
        const error = await provider.list('/').then(() => null, (e: unknown) => e);
        expect(error).toBeInstanceOf(Error);
        expect(error).not.toBeInstanceOf(FileProviderError);
    });

    it('aborts an upload already sent, rejects with the signal\'s reason, and the server keeps nothing', async () => {
        const { provider, seen } = httpOver({ entries: SEED });
        const controller = new AbortController();
        const reason = new Error('cancelled by the user');
        const upload = provider.upload('/docs', new File(['x'], 'cut.txt'), { signal: controller.signal });
        // Until the request is sent, in microtasks only: the server answers a task later, so it has not yet.
        for (let i = 0; i < 100 && seen.headers.length === 0; i++) await Promise.resolve();
        expect(seen.headers).toHaveLength(1);
        controller.abort(reason);
        await expect(upload).rejects.toBe(reason);
        expect((await provider.list('/docs')).entries.map((e) => e.name)).not.toContain('cut.txt');
    });

    it('has no replace without replace: true', () => {
        expect(httpOver({ entries: SEED }).provider.replace).toBeUndefined();
    });

    it('sends a replace to POST {baseUrl}/replace with the file path', async () => {
        const { provider, seen } = httpOver({ entries: SEED }, { replace: true });
        const entry = await provider.replace!('/images/logo.png', new File(['new'], 'x.png', { type: 'image/png' }));
        expect(seen.xhr).toEqual([{ method: 'POST', url: `${BASE}/replace?path=%2Fimages%2Flogo.png` }]);
        expect(entry).toMatchObject({ path: '/images/logo.png', size: 3 });
    });

    it('offers thumbnails only when the server has them', async () => {
        expect(httpOver({ entries: SEED }).provider.thumbnail).toBeUndefined();
        const { provider } = httpOver({ entries: SEED }, { thumbnails: true });
        expect(await provider.thumbnail!('/images/logo.png', 96)).toBe(`${BASE}/thumbnail?path=%2Fimages%2Flogo.png&size=96`);
    });
});

describe('preview download constraints', () => {
    it('checks a buffered response when the transport offers no stream', async () => {
        const response = new Response('1234567');
        Object.defineProperty(response, 'body', { value: null });
        vi.spyOn(response, 'blob').mockResolvedValue(new Blob(['1234567']));
        const provider = createHttpFileProvider({ baseUrl: BASE, fetch: async () => response });
        await expect(provider.download('/image.jpg', { maxBytes: 6 })).rejects.toBeInstanceOf(RangeError);
    });

    it('stops a chunked body over budget and never buffers the entire response', async () => {
        const cancel = vi.fn();
        const provider = createHttpFileProvider({ baseUrl: BASE, fetch: async () => new Response(new ReadableStream({
            start(controller) { controller.enqueue(new Uint8Array(4)); controller.enqueue(new Uint8Array(3)); },
            cancel,
        })) });
        await expect(provider.download('/image.jpg', { maxBytes: 6, signal: AbortSignal.timeout(1000) })).rejects.toBeInstanceOf(RangeError);
        expect(cancel).toHaveBeenCalledOnce();
    });

    it('does not initiate a request if aborted while waiting for headers', async () => {
        const fetch = vi.fn(async () => new Response('bytes'));
        const controller = new AbortController();
        const provider = createHttpFileProvider({ baseUrl: BASE, fetch });
        const pending = provider.download('/note.txt', { signal: controller.signal });
        controller.abort();
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        expect(fetch).not.toHaveBeenCalled();
    });
});
