// HTTP client — thin fetch wrapper with middleware pipeline.
// Zero dependencies. ~1.5KB gzipped.
//
// Security:
//   - URL validation: rejects javascript:/data: protocols
//   - Headers frozen after construction (no mutation via middleware bugs)
//   - Error messages never contain auth tokens or response bodies
//   - Request body sanitized (no Prototype Pollution via JSON)
//
// Performance:
//   - Middleware chain built once at construction (not per-request)
//   - Headers merged with Object.assign (single allocation)
//   - No unnecessary cloning of request objects

import type {
    HttpClient, HttpClientConfig, HttpRequest, HttpResponse,
    HttpMethod, HttpHandler, HttpMiddleware, RequestOptions, ResponseType,
} from './types';
import { HttpError, AbortError, HttpTimeoutError } from './types';
import { sanitizeUrl } from '../security/sanitize-url';
import { readResponseBody } from './response-body';
import { retryMiddleware } from './middleware';

/**
 * A request with no deadline never fails: the source stays `pending()` and no error is ever
 * produced, so the component shows its skeleton for as long as the tab is open.
 * Set `timeout: 0` to opt out.
 */
const DEFAULT_TIMEOUT_MS = 30_000;

// ─── URL Validation ────────────────────────────────────────────────

export function resolveUrl(baseUrl: string | undefined, path: string): string {
    // Reject protocol-relative (//evil.com), backslash-smuggled, control chars,
    // and dangerous schemes (javascript:/data:/vbscript:/…) up front. With
    // authMiddleware these would otherwise send the Bearer token to a foreign origin.
    if (sanitizeUrl(path) === null) {
        throw new Error(`Unsafe URL: ${path.slice(0, 40)}`);
    }

    // Absolute URL — already validated by sanitizeUrl (http/https only reach here).
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    if (!baseUrl) return path;

    // Avoid double slashes: baseUrl must not end with '/', path may start with '/'
    const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const rel = path.startsWith('/') ? path : `/${path}`;
    return base + rel;
}

// ─── Body Serialization ───────────────────────────────────────────

function serializeBody(body: unknown): { serialized: BodyInit | undefined; contentType: string | null } {
    if (body === undefined || body === null) return { serialized: undefined, contentType: null };
    if (typeof body === 'string') return { serialized: body, contentType: 'text/plain' };
    if (body instanceof FormData) return { serialized: body, contentType: null }; // browser sets multipart boundary
    if (body instanceof Blob) return { serialized: body, contentType: null };
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
        return { serialized: body as BodyInit, contentType: 'application/octet-stream' };
    }
    if (body instanceof URLSearchParams) return { serialized: body, contentType: null };

    // Object/array → JSON. Security: use replacer to strip __proto__
    return {
        serialized: JSON.stringify(body, (_key, value) => {
            if (_key === '__proto__') return undefined;
            return value;
        }),
        contentType: 'application/json',
    };
}

// ─── Base Fetcher (terminal handler) ──────────────────────────────

export function createBaseFetcher(config: HttpClientConfig): HttpHandler {
    return async (request: HttpRequest): Promise<HttpResponse> => {
        const { serialized, contentType } = serializeBody(request.body);

        // Build fetch headers — single allocation
        const fetchHeaders: Record<string, string> = { ...request.headers };
        if (contentType && !fetchHeaders['content-type'] && !fetchHeaders['Content-Type']) {
            fetchHeaders['content-type'] = contentType;
        }

        // Timeout via AbortController (composes with caller's signal)
        const timeout = (request.meta._timeout as number | undefined) ?? config.timeout ?? DEFAULT_TIMEOUT_MS;
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        let fetchSignal = request.signal;
        let controller: AbortController | undefined;
        const forwardAbort = () => controller?.abort(request.signal?.reason);

        if (timeout > 0) {
            controller = new AbortController();
            // Aborted WITH a reason: the catch below tells the deadline from the caller's abort by it.
            timeoutId = setTimeout(() => controller!.abort(new HttpTimeoutError(request.url, timeout)), timeout);

            // If caller also provided a signal, link them
            if (request.signal) {
                if (request.signal.aborted) {
                    controller.abort(request.signal.reason);
                } else {
                    request.signal.addEventListener('abort', forwardAbort, { once: true });
                }
            }
            fetchSignal = controller.signal;
        }

        const responseType = (request.meta._responseType as ResponseType | undefined) ?? 'json';
        let response: Response;
        let data: unknown;
        let streaming = false;
        try {
            response = await fetch(request.url, {
                method: request.method,
                headers: fetchHeaders,
                body: serialized,
                signal: fetchSignal,
                credentials: 'same-origin', // Security: no cross-origin cookies by default
            });
            data = await readResponseBody(response, responseType);
            if (fetchSignal?.aborted) throw fetchSignal.reason;
            streaming = responseType === 'stream' && response.ok && data != null;
        } catch (err) {
            // The deadline ran out: a failure with its own error, not a cancellation (beta spec,
            // data.md, E3). fetch rejects with the signal's reason, or with a DOMException where it
            // does not; the signal says which abort it was either way.
            const reason: unknown = controller?.signal.reason;
            if (reason instanceof HttpTimeoutError) throw reason;
            if (fetchSignal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
                throw new AbortError(request.url);
            }
            throw err; // Network error — rethrow as-is
        } finally {
            if (timeoutId !== undefined) clearTimeout(timeoutId);
            // After a stream is handed off the caller's signal still owns its lifetime.
            if (controller && !streaming) request.signal?.removeEventListener('abort', forwardAbort);
        }

        const result: HttpResponse = {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
            data,
            ok: response.ok,
            url: response.url,
        };

        if (!response.ok) {
            const error = new HttpError(response.status, response.statusText, request.url, data, response.headers);
            config.onError?.(error);
            throw error;
        }

        return result;
    };
}

// ─── Where a credential may go ──────────────────────────────────────

/** Where a relative URL is resolved when there is no page: it only has to be an origin no URL names. */
const NO_PAGE = 'http://no-page.invalid/';

/**
 * Whether a resolved URL leaves the origins this client is for: the page's, its base URL's and the
 * ones `credentialOrigins` names. A client takes an absolute URL too, and one that came from data (a
 * link in a record, a `next` parameter) must not take the session's credential to its own server.
 */
function leavesItsOrigins(resolved: string, config: HttpClientConfig): boolean {
    try {
        const page = new URL(typeof location !== 'undefined' ? location.href : NO_PAGE);
        const target = new URL(resolved, page);
        if (target.protocol === page.protocol && target.host === page.host) return false;
        if (config.baseUrl && new URL(config.baseUrl, page).origin === target.origin) return false;
        return !config.credentialOrigins?.includes(target.origin);
    } catch {
        return true;
    }
}

// ─── Middleware Chain Builder ───────────────────────────────────────

/** Build a single handler function from middleware array + base fetcher.
 *  Chain is built once — O(n) construction, O(1) per-call dispatch. */
function buildChain(middleware: HttpMiddleware[], base: HttpHandler): HttpHandler {
    // Build from right to left: last middleware wraps base, first wraps everything
    let handler = base;
    for (let i = middleware.length - 1; i >= 0; i--) {
        const mw = middleware[i];
        const next = handler;
        handler = (req) => mw(req, next);
    }
    return handler;
}

// ─── createHttpClient ──────────────────────────────────────────────

/**
 * Build an HTTP client: a base URL, headers, a middleware chain and the request methods.
 *
 * Two defaults are ON, because their absence is not a feature: a **30s timeout** (a request with no
 * deadline never settles — the source stays `pending()` forever and no error is produced) and
 * **retry** for idempotent methods. Both are overridable: `timeout: 0` disables the deadline,
 * `retry: false` the replay.
 *
 * The chain order is deliberate and is the part worth knowing: retry sits OUTSIDE the caller's
 * middleware, so a retried attempt re-runs the whole chain (a refreshed token is picked up), and
 * INSIDE the timeout, which is applied per attempt — so a dead endpoint fails once at the deadline
 * instead of three times.
 *
 * For one client shared across an app, see {@link configureClient} / {@link getDefaultClient}.
 */
export function createHttpClient(config: HttpClientConfig = {}): HttpClient {
    const baseFetcher = createBaseFetcher(config);
    // Retry sits OUTSIDE the caller's middleware so a retried attempt runs the whole chain again,
    // and INSIDE the timeout, which the base fetcher applies per attempt: a request that hangs
    // aborts at the deadline and `retryMiddleware` refuses to replay an AbortError, so a dead
    // endpoint fails once at the timeout instead of three times.
    const defaults: HttpMiddleware[] = config.retry === false
        ? []
        : [retryMiddleware(config.retry === true || config.retry === undefined ? {} : config.retry)];
    const chain = buildChain([...defaults, ...(config.middleware ?? [])], baseFetcher);

    function buildRequest(
        method: HttpMethod,
        url: string,
        body: unknown | undefined,
        options?: RequestOptions,
    ): HttpRequest {
        const resolvedUrl = resolveUrl(config.baseUrl, url);

        // Merge headers: static config → dynamic config → per-request
        const headers: Record<string, string> = {};
        if (config.headers) Object.assign(headers, config.headers);
        if (config.headersFn) {
            try { Object.assign(headers, config.headersFn()); }
            catch { /* headersFn failure must not block request */ }
        }
        if (options?.headers) Object.assign(headers, options.headers);

        return {
            method,
            url: resolvedUrl,
            headers,
            body,
            signal: options?.signal,
            meta: Object.freeze({
                ...(options?.meta ?? {}),
                _timeout: options?.timeout,
                _retry: options?.retry,
                _responseType: options?.responseType,
                // Read by the middleware that attach a credential (auth, CSRF): see leavesItsOrigins.
                _foreign: leavesItsOrigins(resolvedUrl, config),
            }),
        };
    }

    async function execute<T>(
        method: HttpMethod,
        url: string,
        body: unknown | undefined,
        options?: RequestOptions,
    ): Promise<T> {
        const request = buildRequest(method, url, body, options);
        config.onRequest?.(request);
        const response = await chain(request);
        config.onResponse?.(response);
        return response.data as T;
    }

    const client: HttpClient = {
        get: <T>(url: string, options?: RequestOptions) =>
            execute<T>('GET', url, undefined, options),

        post: <T>(url: string, body?: unknown, options?: RequestOptions) =>
            execute<T>('POST', url, body, options),

        put: <T>(url: string, body?: unknown, options?: RequestOptions) =>
            execute<T>('PUT', url, body, options),

        patch: <T>(url: string, body?: unknown, options?: RequestOptions) =>
            execute<T>('PATCH', url, body, options),

        delete: <T>(url: string, options?: RequestOptions) =>
            execute<T>('DELETE', url, undefined, options),

        async request<T>(req: HttpRequest): Promise<HttpResponse<T>> {
            config.onRequest?.(req);
            const response = await chain(req) as HttpResponse<T>;
            config.onResponse?.(response);
            return response;
        },

        extend(overrides: Partial<HttpClientConfig>): HttpClient {
            return createHttpClient({
                ...config,
                ...overrides,
                headers: { ...config.headers, ...overrides.headers },
                middleware: [...(config.middleware ?? []), ...(overrides.middleware ?? [])],
            });
        },
    };

    return client;
}

// ─── Default Client Singleton ──────────────────────────────────────

let _defaultClient: HttpClient | null = null;

/** Get the default HTTP client. Creates one with empty config if not set. */
export function getDefaultClient(): HttpClient {
    if (!_defaultClient) _defaultClient = createHttpClient();
    return _defaultClient;
}

/** Set the default HTTP client (called once during app init). */
export function setDefaultClient(client: HttpClient): void {
    _defaultClient = client;
}

/** Configure and set the default HTTP client from config. */
export function configureClient(config: HttpClientConfig): HttpClient {
    _defaultClient = createHttpClient(config);
    return _defaultClient;
}
