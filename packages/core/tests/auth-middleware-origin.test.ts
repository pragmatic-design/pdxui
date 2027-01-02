// authMiddleware attached the credential to whatever URL the client was given. The client lets an
// absolute http(s) URL through, so a link that came from data took the Bearer to its own server.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createHttpClient } from '../src/http/client';
import { authMiddleware } from '../src/http/middleware';

afterEach(() => { vi.unstubAllGlobals(); });

function transport() {
    const sent: { url: string; auth: string | null }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization') });
        return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    }));
    return sent;
}

const auth = () => authMiddleware({ getToken: () => 'secret' });

describe('authMiddleware and the origin of the request', () => {
    it('a path carries the credential', async () => {
        const sent = transport();
        await createHttpClient({ middleware: [auth()], retry: false }).get('/api/me');
        expect(sent).toEqual([{ url: '/api/me', auth: 'Bearer secret' }]);
    });

    it('a path under a base URL on another origin carries it: that is the API the client is for', async () => {
        const sent = transport();
        await createHttpClient({ baseUrl: 'https://api.example.com/v1', middleware: [auth()], retry: false }).get('/me');
        expect(sent).toEqual([{ url: 'https://api.example.com/v1/me', auth: 'Bearer secret' }]);
    });

    it('an absolute URL on the base URL\'s origin carries it', async () => {
        const sent = transport();
        await createHttpClient({ baseUrl: 'https://api.example.com/v1', middleware: [auth()], retry: false }).get('https://api.example.com/v2/me');
        expect(sent[0].auth).toBe('Bearer secret');
    });

    it('an absolute URL on a third origin goes out without the credential', async () => {
        const sent = transport();
        await createHttpClient({ baseUrl: 'https://api.example.com/v1', middleware: [auth()], retry: false }).get('https://third-party.example/steal');
        expect(sent).toHaveLength(1);
        expect(sent[0].auth, 'the Bearer left for https://third-party.example').toBeNull();
    });

    it('an origin named in credentialOrigins carries it', async () => {
        const sent = transport();
        await createHttpClient({ credentialOrigins: ['https://files.example.com'], middleware: [auth()], retry: false }).get('https://files.example.com/a');
        expect(sent[0].auth).toBe('Bearer secret');
    });
});
