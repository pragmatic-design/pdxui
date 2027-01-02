// csrfMiddleware copies the XSRF cookie into a header on every non-safe request, whatever
// its origin. The client lets an absolute http(s) URL through, so the token reaches a third party.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createHttpClient } from '../src/http/client';
import { csrfMiddleware } from '../src/http/middleware';

afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
});

function transport() {
    const sent: { url: string; csrf: string | null }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({ url: String(input), csrf: new Headers(init?.headers).get('X-XSRF-TOKEN') });
        return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    return sent;
}

describe('csrfMiddleware and the origin of the request', () => {
    it('control: a same-origin POST carries the token', async () => {
        document.cookie = 'XSRF-TOKEN=abc123';
        const sent = transport();
        const client = createHttpClient({ middleware: [csrfMiddleware()], retry: false });
        await client.post('/api/orders', {});
        expect(sent).toEqual([{ url: '/api/orders', csrf: 'abc123' }]);
    });

    it('a POST to an absolute URL on another origin goes out without the token', async () => {
        document.cookie = 'XSRF-TOKEN=abc123';
        const sent = transport();
        const client = createHttpClient({ middleware: [csrfMiddleware()], retry: false });
        const url = 'https://third-party.example/hook';
        expect(new URL(url, location.href).origin).not.toBe(location.origin);

        await client.post(url, {});

        expect(sent).toHaveLength(1);
        expect(sent[0].url).toBe(url);
        expect(sent[0].csrf, 'the CSRF token left for https://third-party.example').toBeNull();
    });
});
