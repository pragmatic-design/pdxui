// ── The HTTP file provider (#1710) ─────────────────────────────────
// A FileProvider over a small REST contract, one route per operation, JSON in and out. The contract is
// on the site's providers page (packages/site/content/docs/providers.md, "Files"); a server that
// speaks it needs no adapter on the client. Every refusal comes back as a FileProviderError: the
// status says which (404 not-found, 409 conflict, 403 forbidden, 400 and 422 invalid), and a body's
// `code`, when it is one of those, wins.

import { effect, uploadFile, HttpError } from '@pdxui/core';
import {
    FileProviderError, normalizePath,
    type FileDownloadOptions, type FileEntry, type FileErrorCode, type FileListing, type FileProvider, type FileUploadOptions,
} from './file-provider';

/** Headers every request carries, or the function that gives them at each request (a token that expires). */
export type FileProviderHeaders = Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);

export interface HttpFileProviderOptions {
    /** Where the routes live, as `/api/files`. Must not end with `/`. */
    baseUrl: string;
    headers?: FileProviderHeaders;
    /** The fetch the JSON routes and downloads use. Default: the global one. */
    fetch?: typeof fetch;
    /** The server has `GET /thumbnail`: images show a picture instead of an icon. Default false. */
    thumbnails?: boolean;
    /** The server has `POST /replace`: an edited file is saved over itself instead of as a copy. Default false. */
    replace?: boolean;
}

const CODES: Record<number, FileErrorCode> = { 400: 'invalid', 403: 'forbidden', 404: 'not-found', 409: 'conflict', 422: 'invalid' };
const isCode = (c: unknown): c is FileErrorCode => c === 'not-found' || c === 'conflict' || c === 'forbidden' || c === 'invalid';

/** The FileProviderError a refused request means, or null when the status is not a refusal. */
function refusal(status: number, body: unknown, path: string): FileProviderError | null {
    const sent = body && typeof body === 'object' ? (body as { code?: unknown; message?: unknown }) : {};
    const code = isCode(sent.code) ? sent.code : CODES[status];
    if (!code) return null;
    return new FileProviderError(code, path, typeof sent.message === 'string' ? sent.message : undefined);
}

/** A response's body: parsed when it is JSON, else its text, null when empty. */
async function bodyOf(res: Response): Promise<unknown> {
    const text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch { return text; }
}

/** `url` without the `/`s it ends with. One scan back, not a `/\/+$/`, which is polynomial on a run of `/`. */
function withoutTrailingSlashes(url: string): string {
    let end = url.length;
    while (end > 0 && url[end - 1] === '/') end--;
    return url.slice(0, end);
}

export function createHttpFileProvider(options: HttpFileProviderOptions): FileProvider {
    const base = withoutTrailingSlashes(options.baseUrl);
    const send = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
    const headers = async (): Promise<Record<string, string>> =>
        typeof options.headers === 'function' ? await options.headers() : { ...options.headers };
    const url = (route: string, query: Record<string, string> = {}) => {
        const q = new URLSearchParams(query).toString();
        return `${base}/${route}${q ? `?${q}` : ''}`;
    };

    /** A request whose answer is JSON (or nothing, a 204); a refusal throws its FileProviderError. */
    async function call<T>(method: 'GET' | 'POST', route: string, path: string, query: Record<string, string>, body?: unknown): Promise<T> {
        const res = await send(url(route, query), {
            method,
            headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(await headers()) },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const parsed = await bodyOf(res);
        if (!res.ok) throw refusal(res.status, parsed, path) ?? new Error(`${method} ${route} failed: ${res.status} ${res.statusText}`);
        return parsed as T;
    }

    /**
     * A file sent multipart in the field `file` to `route?path=<path>`, through core's uploadFile, whose
     * answer is the entry: an upload names the folder, a replace the file.
     */
    async function sendFile(route: 'upload' | 'replace', path: string, file: File, opts: FileUploadOptions = {}): Promise<FileEntry> {
        const sent = await headers();
        // Checked after the headers are read, which may wait for a token: nothing is sent once aborted.
        opts.signal?.throwIfAborted();
        const handle = uploadFile(url(route, { path }), file, { fieldName: 'file', headers: sent });
        const onAbort = () => handle.abort();
        opts.signal?.addEventListener('abort', onAbort, { once: true });
        // The handle's progress is signals: a reader that only wants the numbers gets them as they change.
        const stop = opts.onProgress ? effect(() => opts.onProgress!({ loaded: handle.loaded(), total: handle.total() })) : null;
        try {
            const entry = (await handle.result) as FileEntry;
            opts.onProgress?.({ loaded: file.size, total: file.size });
            return entry;
        } catch (error) {
            // Aborted through the signal: its reason, as every provider rejects, not core's own AbortError.
            opts.signal?.throwIfAborted();
            if (error instanceof HttpError) throw refusal(error.status, error.data, path) ?? error;
            throw error;
        } finally {
            stop?.();
            opts.signal?.removeEventListener('abort', onAbort);
        }
    }

    const provider: FileProvider = {
        list: (path) => call<FileListing>('GET', 'list', path, { path: normalizePath(path) }),
        stat: (path) => call<FileEntry>('GET', 'stat', path, { path: normalizePath(path) }),
        createFolder: (path) => call<FileEntry>('POST', 'folders', path, {}, { path: normalizePath(path) }),
        rename: (path, name) => call<FileEntry>('POST', 'rename', path, {}, { path: normalizePath(path), name }),
        move: async (paths, to) => { await call('POST', 'move', to, {}, { paths: paths.map(normalizePath), to: normalizePath(to) }); },
        copy: async (paths, to) => { await call('POST', 'copy', to, {}, { paths: paths.map(normalizePath), to: normalizePath(to) }); },
        remove: async (paths) => { await call('POST', 'remove', paths[0] ?? '/', {}, { paths: paths.map(normalizePath) }); },

        upload: (path, file, opts) => sendFile('upload', normalizePath(path), file, opts),

        async download(path: string, { signal, maxBytes }: FileDownloadOptions = {}): Promise<Blob> {
            const p = normalizePath(path);
            const requestHeaders = await headers();
            signal?.throwIfAborted();
            const res = await send(url('download', { path: p }), { headers: requestHeaders, signal });
            if (!res.ok) throw refusal(res.status, await bodyOf(res), p) ?? new Error(`download failed: ${res.status} ${res.statusText}`);
            if (maxBytes === undefined) return res.blob();
            if (!res.body) {
                const blob = await res.blob();
                if (blob.size > maxBytes) throw new RangeError('maxBytes');
                return blob;
            }
            const reader = res.body.getReader();
            const parts: BlobPart[] = [];
            let remaining = maxBytes;
            try {
                for (;;) {
                    const { done, value } = await reader.read();
                    signal?.throwIfAborted();
                    if (done) return new Blob(parts, { type: res.headers.get('Content-Type') ?? '' });
                    remaining -= value.byteLength;
                    if (!(remaining >= 0)) {
                        await reader.cancel();
                        throw new RangeError('maxBytes');
                    }
                    parts.push(value);
                }
            } finally {
                reader.releaseLock();
            }
        },
    };

    if (options.replace) {
        provider.replace = (path, file, opts) => sendFile('replace', normalizePath(path), file, opts);
    }
    if (options.thumbnails) {
        provider.thumbnail = async (path, size) => url('thumbnail', { path: normalizePath(path), size: String(size) });
    }
    return provider;
}
