// authFetch decides "relative, therefore same origin" on the string, but the URL parser fetch
// uses treats a backslash as a slash and strips leading whitespace and embedded tabs/newlines. A
// string that passes as relative can resolve to another origin, and the Bearer must not follow it.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createAuthStore } from '../src/auth/auth-store';

function fakeJwt(claims: Record<string, unknown>): string {
    const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify(claims))}.x`;
}

afterEach(() => { vi.unstubAllGlobals(); });

const SMUGGLED = [
    ['slash, backslash', '/\\evil.example/c'],
    ['two backslashes', '\\\\evil.example/c'],
    ['leading space before //', ' //evil.example/c'],
    ['a tab between the slashes', '/\t/evil.example/c'],
    ['a tab before the scheme', '\thttps://evil.example/c'],
] as const;

describe('authFetch: a URL the parser resolves to another origin gets no Bearer', () => {
    it.each(SMUGGLED)('%s', async (_label, url) => {
        // The premise, with the parser fetch uses: this string leaves the page's origin.
        expect(new URL(url, location.href).hostname).toBe('evil.example');
        expect(new URL(url, location.href).origin).not.toBe(location.origin);

        const sent: (string | null)[] = [];
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
            sent.push(new Headers(init?.headers).get('Authorization'));
            return new Response('{}');
        }));
        const store = createAuthStore();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });

        await store.authFetch(url);

        expect(sent, 'the Bearer left for evil.example').toEqual([null]);
    });

    it('control: a plain relative path still gets the Bearer', async () => {
        const sent: (string | null)[] = [];
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
            sent.push(new Headers(init?.headers).get('Authorization'));
            return new Response('{}');
        }));
        const store = createAuthStore();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });
        await store.authFetch('/api/data');
        expect(sent[0]).toMatch(/^Bearer /);
    });
});
