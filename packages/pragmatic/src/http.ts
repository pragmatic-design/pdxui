// The backend's wire conventions, as middleware for core's HttpClient.
//
// What every endpoint of a Pragmatic backend shares, whatever the app declares on its actions:
// - its errors are RFC 9457 problems (problem.ts);
// - `Accept-Language` picks the culture of its messages (Pragmatic.Internationalization,
//   I18nContextMiddleware.cs);
// - `X-Timezone` is the caller's IANA zone (Pragmatic.Temporal, TemporalAspNetCoreOptions.cs);
// - `X-Tenant-Id` names the tenant (Pragmatic.MultiTenancy, MultiTenancyOptions.cs);
// - `Idempotency-Key` lets an `[Idempotent]` endpoint answer a repeated write once
//   (Pragmatic.Endpoints, IdempotencyOptions.cs);
// - the bearer token is the one Pragmatic.Identity issued.

import { $t, HttpError, authMiddleware, getLocale, getSupportedLocales } from '@pdxui/core';
import type { HttpMiddleware, HttpRequest } from '@pdxui/core';
import { isProblem, readProblem } from './problem.js';

export interface PragmaticHttpOptions {
    /** Where the bearer token comes from: the auth store (`createAuthStore`). */
    auth?: { getToken(): string | null };
    /** The tenant to address, read per request; `null` or `undefined` sends no `X-Tenant-Id`. */
    tenant?: () => string | null | undefined;
    /**
     * How a message key the server did not resolve becomes text. Default: core's `$t`, which returns
     * the key itself when the app's translations do not hold it.
     */
    translate?: (key: string) => string;
}

const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** A random version-4 UUID: `crypto.randomUUID` exists only in a secure context, `getRandomValues` everywhere. */
function uuid(): string {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * An `Idempotency-Key` on every write, the same on every attempt of it.
 *
 * Core's client runs its retry OUTSIDE the caller's middleware, so this runs once per attempt. The
 * key belongs to the request, not to the attempt: the retry hands the same request object to each
 * attempt, and the key is kept against that object. A key made per attempt would let the backend
 * apply a write twice, which is the one thing the header is for.
 */
function idempotencyKey(): HttpMiddleware {
    const keys = new WeakMap<HttpRequest, string>();
    return (request, next) => {
        if (!WRITES.has(request.method) || request.headers['Idempotency-Key']) return next(request);
        let key = keys.get(request);
        if (!key) {
            key = uuid();
            keys.set(request, key);
        }
        return next({ ...request, headers: { ...request.headers, 'Idempotency-Key': key } });
    };
}

/** `Accept-Language`, `X-Timezone` and `X-Tenant-Id`, read per request. */
function conventionHeaders(options: PragmaticHttpOptions): HttpMiddleware {
    return (request, next) => {
        const headers: Record<string, string> = { ...request.headers };
        // Core's locale is 'en' until the app configures one: not a language the app chose. Peeked,
        // so a request made inside an effect does not subscribe it to the locale.
        if (getSupportedLocales().length > 0 && !headers['Accept-Language']) headers['Accept-Language'] = getLocale().peek();
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (zone && !headers['X-Timezone']) headers['X-Timezone'] = zone;
        const tenant = options.tenant?.();
        if (tenant && !headers['X-Tenant-Id']) headers['X-Tenant-Id'] = tenant;
        return next({ ...request, headers });
    };
}

/** A problem answer becomes an `HttpError` whose `data` is a {@link PragmaticProblem}. */
function problems(translate: (key: string) => string): HttpMiddleware {
    return async (request, next) => {
        try {
            return await next(request);
        } catch (err) {
            if (!(err instanceof HttpError) || !isProblem(err.headers) || !err.data || typeof err.data !== 'object') throw err;
            const data = readProblem(err.data as Record<string, unknown>, err.status, translate);
            throw new HttpError(err.status, err.statusText, err.url, data, err.headers);
        }
    };
}

/**
 * The middleware that speaks to a Pragmatic backend, for core's client:
 *
 * ```ts
 * configureClient({ baseUrl: '/api', middleware: pragmaticHttp({ auth: session }) });
 * ```
 *
 * Put it first in `middleware`: the idempotency key is kept against the request the retry hands in.
 */
export function pragmaticHttp(options: PragmaticHttpOptions = {}): HttpMiddleware[] {
    const translate = options.translate ?? ((key: string) => $t(key));
    const auth = options.auth;
    return [
        idempotencyKey(),
        conventionHeaders(options),
        problems(translate),
        ...(auth ? [authMiddleware({ getToken: () => auth.getToken() })] : []),
    ];
}
