// auth-store.ts — flow-agnostic token/session store for SPA auth (UI-15b, the safely-reusable half).
// It owns token persistence, the reactive user (decoded from the JWT), expiry, and an auth-aware fetch.
// It does NOT prescribe a login flow: the app performs OIDC (Authorization Code + PKCE, recommended) or any
// other flow and calls `setTokens()`. This avoids baking a specific (and, for ROPC, non-production) flow
// into the framework while removing the boilerplate every app re-implements.

import { signal, computed, batch } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

export interface AuthTokens {
    access: string;
    refresh?: string | null;
}

export interface AuthStore<TUser> {
    /** Reactive current user (null when signed out), decoded from the access token. */
    readonly user: ReadonlySignal<TUser | null>;
    /** Reactive flag: a non-expired access token is present. */
    readonly isAuthenticated: ReadonlySignal<boolean>;
    /** Current access token (null if none). */
    getToken(): string | null;
    /**
     * Current refresh token (null if none): what the app sends to its token endpoint to get a new
     * access token, then hands back through `setTokens()`.
     */
    getRefreshToken(): string | null;
    /** Store tokens (persists if configured) and refresh the user signal. */
    setTokens(tokens: AuthTokens): void;
    /** Clear tokens + user (sign out). */
    clear(): void;
    /** True if there is no token or it is past its `exp`. */
    isExpired(): boolean;
    /** fetch() wrapper that attaches `Authorization: Bearer <token>` when present. */
    authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface AuthStoreOptions<TUser> {
    /** localStorage key for token persistence. Omit to keep tokens in memory only. */
    storageKey?: string;
    /** Opt in to memory-only updates if storage fails. A failed clear can restore the old session on reload. */
    onStorageError?: (error: unknown, operation: 'read' | 'set' | 'clear') => void;
    /** Map decoded JWT claims → your user shape. Default: returns the raw claims. */
    decodeUser?: (claims: Record<string, unknown>) => TUser;
    /** Extra origins (beyond the same origin) authFetch may send the
     *  Bearer to. Default: same-origin only — an attacker-influenced URL towards a third
     *  origin must never receive the token. */
    allowedOrigins?: string[];
}

function decodeJwt(token: string): Record<string, unknown> | null {
    try {
        const part = token.split('.')[1];
        if (!part) return null;
        // atob returns latin1: UTF-8 claims (accented names) have to be re-decoded
        // byte by byte, otherwise they arrive garbled.
        const binary = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const json = new TextDecoder('utf-8').decode(bytes);
        return JSON.parse(json) as Record<string, unknown>;
    } catch {
        return null;
    }
}

/** Where a relative URL is resolved when there is no page: it only has to be an origin no URL names. */
const NO_PAGE = 'http://no-page.invalid/';

/**
 * Same origin as the page → trusted; another origin only when it is in the allowlist.
 *
 * The origin the request will go to decides, not the look of the text. The parser `fetch` uses reads
 * a backslash as a slash and drops leading spaces, tabs and newlines, so a text with no scheme and no
 * leading `//` can still name another host: `/\host/path`, ` //host/path`.
 */
function isTrustedUrl(url: string, allowedOrigins: Set<string>): boolean {
    try {
        const page = new URL(typeof location !== 'undefined' ? location.href : NO_PAGE);
        const target = new URL(url, page);
        if (target.protocol === page.protocol && target.host === page.host) return true;
        return allowedOrigins.has(target.origin);
    } catch {
        return false;
    }
}

/**
 * Session state: the access and refresh tokens, the decoded user, and reactive `isAuthenticated`.
 *
 * Tokens are attached only to trusted origins — same-origin, plus whatever `allowedOrigins` names.
 * That check is the point of the store: a bearer token appended to a URL that came from data is how
 * a credential leaves for someone else's server, and a store that attaches it to anything is one
 * redirect away from doing that.
 *
 * `storageKey` persists across reloads, which trades the XSS exposure of anything in localStorage
 * for not asking the user to log in on every refresh; omit it to keep the session in memory only.
 * `decodeUser` turns claims into your own user type.
 */
export function createAuthStore<TUser = Record<string, unknown>>(
    options?: AuthStoreOptions<TUser>
): AuthStore<TUser> {
    const storageKey = options?.storageKey;
    const decode = options?.decodeUser ?? ((c) => c as unknown as TUser);
    const allowedOrigins = new Set(options?.allowedOrigins ?? []);

    let access: string | null = null;
    let refresh: string | null = null;
    // An expiry tick: isAuthenticated is a computed and with no time
    // dependency it would never flip to false when the token expires. A timer armed
    // on `exp` bumps the tick and forces the re-evaluation.
    const _expiryTick = signal(0);
    let expiryTimer: ReturnType<typeof setTimeout> | null = null;

    function armExpiryTimer(): void {
        if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
        if (!access) return;
        const claims = decodeJwt(access) as { exp?: number } | null;
        if (!claims?.exp) return;
        const delay = claims.exp * 1000 - Date.now();
        if (delay <= 0) return; // already expired: expired() sees it straight away
        // Delays larger than a signed 32-bit integer can fire immediately.
        // Recheck long sessions in stages, including after a suspended tab wakes.
        expiryTimer = setTimeout(() => {
            expiryTimer = null;
            if (expired(access)) _expiryTick.set(v => v + 1);
            else armExpiryTimer();
        }, Math.min(delay + 50, 0x7fffffff));
    }

    // Restore from storage (if configured + available).
    if (storageKey) {
        try {
            const saved = typeof localStorage === 'undefined' ? null
                : JSON.parse(localStorage.getItem(storageKey) || 'null') as AuthTokens | null;
            if (saved?.access) { access = saved.access; refresh = saved.refresh ?? null; }
        } catch (error) { options?.onStorageError?.(error, 'read'); }
    }

    const _user = signal<TUser | null>(access ? userFrom(access) : null);
    if (access) queueMicrotask(armExpiryTimer);

    function userFrom(token: string): TUser | null {
        const claims = decodeJwt(token);
        return claims ? decode(claims) : null;
    }

    function expired(token: string | null): boolean {
        if (!token) return true;
        const claims = decodeJwt(token) as { exp?: number } | null;
        if (!claims?.exp) return false; // no exp claim → treat as non-expiring
        return Date.now() >= claims.exp * 1000;
    }

    function persist(tokens: AuthTokens | null): void {
        if (!storageKey) return;
        try {
            // No storage API during SSG. An existing API that denies access still reports the failure.
            if (typeof localStorage === 'undefined') return;
            if (tokens) localStorage.setItem(storageKey, JSON.stringify({ access: tokens.access, refresh: tokens.refresh ?? null }));
            else localStorage.removeItem(storageKey);
        } catch (error) {
            if (!options?.onStorageError) throw error;
            options.onStorageError(error, tokens ? 'set' : 'clear');
        }
    }

    const store: AuthStore<TUser> = {
        user: computed(() => _user()),
        isAuthenticated: computed(() => {
            _expiryTick(); // a dependency on time: re-evaluates at expiry
            return _user() !== null && !expired(access);
        }),
        getToken: () => access,
        getRefreshToken: () => refresh,
        setTokens(tokens) {
            const user = userFrom(tokens.access);
            persist(tokens);
            renewals?.delete(store);
            access = tokens.access;
            refresh = tokens.refresh ?? null;
            armExpiryTimer();
            batch(() => {
                _user.setRaw(user);
                _expiryTick.set(tick => tick + 1);
            });
        },
        clear() {
            renewals?.delete(store);
            access = null; refresh = null;
            if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
            try { persist(null); } finally { _user.set(null); }
        },
        isExpired: () => expired(access),
        authFetch(input, init) {
            const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
            // The Bearer only goes to the same origin or to an origin in the
            // allowlist: without the check, an attacker-influenced absolute URL
            // would exfiltrate the token (the same policy as resolveUrl in http/client).
            if (access && isTrustedUrl(String(input instanceof Request ? input.url : input), allowedOrigins)) {
                headers.set('Authorization', `Bearer ${access}`);
            }
            return fetch(input, { ...init, headers });
        },
    };
    return store;
}

// Allocate only for callers that opt in. setTokens and clear invalidate a pending
// exchange even when the next login happens to receive the same credentials.
let renewals: WeakMap<AuthStore<unknown>, Promise<boolean>> | undefined;

/**
 * Share one token exchange per store across concurrent requests. Return null from
 * exchange for a definitive refusal, or throw for a transient failure. An omitted
 * refresh token is retained. A replaced or cleared session ignores a late reply.
 */
export function refreshAuthSession(
    store: AuthStore<unknown>,
    exchange: (refresh: string) => Promise<AuthTokens | null>,
): Promise<boolean> {
    const refresh = store.getRefreshToken();
    if (!refresh) return Promise.resolve(false);
    const pending = renewals ??= new WeakMap<AuthStore<unknown>, Promise<boolean>>();
    const previous = pending.get(store);
    if (previous) return previous;
    const access = store.getToken();
    const current = () => pending.get(store) === job && store.getToken() === access && store.getRefreshToken() === refresh;
    // Register the job before exchange can synchronously re-enter the store.
    const job: Promise<boolean> = Promise.resolve().then(async () => {
        if (!current()) return false;
        const tokens = await exchange(refresh);
        if (!current()) return false;
        if (!tokens) {
            store.clear();
            return false;
        }
        store.setTokens({ access: tokens.access, refresh: tokens.refresh === undefined ? refresh : tokens.refresh });
        return true;
    }).finally(() => {
        if (pending.get(store) === job) pending.delete(store);
    });
    pending.set(store, job);
    return job;
}
