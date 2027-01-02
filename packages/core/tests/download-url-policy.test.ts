// downloadFile hands its url to fetch as given, where uploadFile and the HTTP client pass it
// through resolveUrl (which refuses //host, backslash-smuggled hosts and dangerous schemes). A
// caller-supplied header therefore follows a protocol-relative URL to another host.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { uploadFile, downloadFile } from '../src/http/upload';

class FakeXHR {
    upload = { onprogress: null };
    onload = null; onerror = null; onabort = null; ontimeout = null;
    timeout = 0;
    open = vi.fn();
    setRequestHeader = vi.fn();
    send = vi.fn();
    abort = vi.fn();
}

afterEach(() => { vi.unstubAllGlobals(); });

const UNSAFE = ['//evil.example/x', '/\\evil.example/x'];

describe('downloadFile applies the URL policy uploadFile applies', () => {
    it.each(UNSAFE)('control: uploadFile(%j) rejects with "Unsafe URL"', async (url) => {
        vi.stubGlobal('XMLHttpRequest', FakeXHR);
        const h = uploadFile(url, new Blob(['x']), { headers: { Authorization: 'Bearer t' } });
        await expect(h.result).rejects.toThrow(/Unsafe URL/);
    });

    it.each(UNSAFE)('downloadFile(%j) rejects the same way and sends nothing', async (url) => {
        expect(new URL(url, location.href).origin).toBe('http://evil.example');
        const sent: { url: string; auth: string | null }[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            sent.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization') });
            return new Response('data');
        }));

        const h = downloadFile(url, { headers: { Authorization: 'Bearer t' } });
        const outcome = await h.result.then(() => 'resolved', (e: Error) => e.message);

        expect(sent, 'the request, with its Authorization header, left for evil.example').toEqual([]);
        expect(outcome).toMatch(/Unsafe URL/);
    });
});
