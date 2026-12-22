// auth-store: reactive expiry, Bearer allowlist, UTF-8 decoding.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createAuthStore } from '../src/auth/auth-store';

/** A fake JWT (header.payload.signature) with an arbitrary payload, base64url. */
function fakeJwt(claims: Record<string, unknown>): string {
    const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    // encodeURIComponent/unescape: btoa only takes latin1 — we serialise the UTF-8 into bytes
    const payload = b64url(unescape(encodeURIComponent(JSON.stringify(claims))));
    return `${b64url('{"alg":"none"}')}.${payload}.x`;
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('isAuthenticated is reactive to expiry', () => {
    it('changes when only the token expiration changes', () => {
        vi.useFakeTimers();
        const store = createAuthStore({ decodeUser: c => c.sub });
        for (const seconds of [-60, 60, -60]) {
            store.setTokens({ access: fakeJwt({ sub: 'same', exp: Date.now() / 1000 + seconds }) });
            expect(store.isAuthenticated()).toBe(seconds > 0);
        }
    });

    it('preserves Request headers unless init overrides them', async () => {
        vi.stubGlobal('fetch', async (input: Request, init: RequestInit) =>
            new Response(null, { headers: new Request(input, init).headers }));
        const req = new Request('https://example.test/', { headers: { 'X-Example': 'old' } });
        const store = createAuthStore();
        expect((await store.authFetch(req)).headers.get('X-Example')).toBe('old');
        expect((await store.authFetch(req, { headers: { 'X-Example': 'new' } })).headers.get('X-Example')).toBe('new');
    });
    it('flips to false when the token expires', async () => {
        vi.useFakeTimers();
        const exp = Math.floor(Date.now() / 1000) + 2; // expires in 2s
        const store = createAuthStore();
        store.setTokens({ access: fakeJwt({ sub: 'u1', exp }) });
        expect(store.isAuthenticated()).toBe(true);

        await vi.advanceTimersByTimeAsync(3_000);
        expect(store.isAuthenticated()).toBe(false); // not reactive, it would stay true
    });

    it('a token with no exp stays authenticated', () => {
        const store = createAuthStore();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });
        expect(store.isAuthenticated()).toBe(true);
    });
});

it('keeps tokens in memory when the storage API is absent during static rendering', () => {
    vi.stubGlobal('localStorage', undefined);
    const store = createAuthStore({ storageKey: 'session' });
    const access = fakeJwt({ sub: 'server' });
    store.setTokens({ access });
    expect(store.getToken()).toBe(access);
    store.clear();
    expect(store.getToken()).toBeNull();
});

it('requires explicit consent for memory-only sign-in and reports incomplete logout', () => {
    const old = fakeJwt({ sub: 'old' });
    const next = fakeJwt({ sub: 'next' });
    const storageKey = 'session';
    vi.stubGlobal('localStorage', {
        getItem: () => JSON.stringify({ access: old }),
        setItem: () => { throw Error('quota'); },
        removeItem: () => { throw Error('denied'); },
    });
    const store = createAuthStore({ storageKey });
    expect(() => store.setTokens({ access: next })).toThrow('quota');
    expect(store.getToken()).toBe(old);
    expect(() => store.clear()).toThrow('denied');
    expect(store.isAuthenticated()).toBe(false);
    const onStorageError = vi.fn();
    const reopened = createAuthStore({ storageKey, onStorageError });
    expect(reopened.getToken()).toBe(old);
    reopened.setTokens({ access: next });
    expect(reopened.getToken()).toBe(next);
    reopened.clear();
    expect(reopened.getToken()).toBeNull();
    expect(onStorageError.mock.calls.map(args => args[1])).toEqual(['set', 'clear']);
});

describe('authFetch — the Bearer only goes to trusted origins', () => {
    it('does not send the token to a third-party origin', async () => {
        const calls: { url: string; auth: string | null }[] = [];
        vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const headers = new Headers(init?.headers);
            calls.push({ url: String(input), auth: headers.get('Authorization') });
            return new Response('{}');
        }));

        const store = createAuthStore();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });

        await store.authFetch('/api/data'); // relative → same origin → token OK
        await store.authFetch('https://evil.example.com/steal'); // a third-party origin → NO token

        expect(calls[0].auth).toMatch(/^Bearer /);
        expect(calls[1].auth).toBeNull(); // with no allowlist, the Bearer would leave for evil
    });

    it('an origin on the allowlist gets the token', async () => {
        const calls: { auth: string | null }[] = [];
        vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
            calls.push({ auth: new Headers(init?.headers).get('Authorization') });
            return new Response('{}');
        }));

        const store = createAuthStore({ allowedOrigins: ['https://api.example.com'] });
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });
        await store.authFetch('https://api.example.com/v1/x');
        expect(calls[0].auth).toMatch(/^Bearer /);
    });
});

describe('decodeJwt UTF-8', () => {
    it('claims with non-ASCII characters are decoded correctly', () => {
        const store = createAuthStore<{ name: string }>();
        store.setTokens({ access: fakeJwt({ name: 'Càffè Größe' }) });
        expect(store.user()?.name).toBe('Càffè Größe'); // decoded as latin1, it would be garbled
    });
});

// #43: the store kept the refresh token and gave no way to read it, so an app refreshing a session
// had to store the token a second time itself.
describe('getRefreshToken — the refresh token the store holds', () => {
    afterEach(() => { localStorage.clear(); });

    it('returns what setTokens stored, and null after clear', () => {
        const store = createAuthStore();
        expect(store.getRefreshToken()).toBeNull();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }), refresh: 'r1' });
        expect(store.getRefreshToken()).toBe('r1');
        store.setTokens({ access: fakeJwt({ sub: 'u1' }) });
        expect(store.getRefreshToken(), 'a token set without a refresh token leaves none').toBeNull();
        store.setTokens({ access: fakeJwt({ sub: 'u1' }), refresh: 'r2' });
        store.clear();
        expect(store.getRefreshToken()).toBeNull();
    });

    it('is read back from storage by a new store', () => {
        createAuthStore({ storageKey: 'auth-43' }).setTokens({ access: fakeJwt({ sub: 'u1' }), refresh: 'r1' });
        expect(createAuthStore({ storageKey: 'auth-43' }).getRefreshToken()).toBe('r1');
    });
});
