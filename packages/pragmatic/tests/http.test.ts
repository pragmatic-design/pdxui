// pragmaticHttp (#1711): the backend's wire conventions, on core's HttpClient.
//
// Every response body here is the shape the backend writes, read at its source:
// - a problem is RFC 9457 `application/problem+json` with a `code` extension (ErrorExtensions.cs,
//   `ToProblemDetails`), and `retryAfter` in seconds for a transient error
//   (DefaultProblemDetailsFactory.cs:63-65);
// - a validation failure is 422, `code: "VALIDATION_ERROR"`, its `errors` map holding message KEYS
//   and `messages` the localized text, aligned one for one (ValidationError.cs, `WriteExtensions`);
// - a binding failure is a 400 of the same shape whose `errors` hold a reason (BindingFailure.cs:22-43).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createHttpClient, createAuthStore, HttpError, initI18n, setLocale, loadTranslations } from '@pdxui/core';
import { resetI18n, clearTranslations } from '@pdxui/core/i18n';
import { pragmaticHttp } from '../src/http';

interface Sent { url: string; method: string; headers: Record<string, string> }

let sent: Sent[] = [];
let answers: Array<() => Response> = [];

function problem(status: number, body: Record<string, unknown>, headers: Record<string, string> = {}): () => Response {
    return () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/problem+json', ...headers } });
}
function ok(body: unknown = {}): () => Response {
    return () => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

beforeEach(() => {
    sent = [];
    answers = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
        sent.push({ url, method: String(init.method), headers: { ...(init.headers as Record<string, string>) } });
        const next = answers.shift();
        if (!next) throw new Error(`no answer queued for ${String(init.method)} ${url}`);
        return next();
    }));
});

afterEach(() => {
    vi.unstubAllGlobals();
    resetI18n();
    clearTranslations();
});

/** The rejection of `call`, which must reject. */
async function rejection(call: Promise<unknown>): Promise<HttpError> {
    const err = await call.then(() => undefined, (e: unknown) => e);
    expect(err, 'the request did not fail').toBeInstanceOf(HttpError);
    return err as HttpError;
}

const client = (options: Parameters<typeof pragmaticHttp>[0] = {}) =>
    createHttpClient({ baseUrl: 'https://api.example.test', middleware: pragmaticHttp(options) });

describe('a problem becomes an HttpError whose data says what the backend said', () => {
    it('carries code, title, detail and status', async () => {
        answers.push(problem(404, {
            type: 'https://httpstatuses.io/404', title: 'Not Found', status: 404,
            detail: 'Reservation 7 does not exist.', code: 'NOT_FOUND',
        }));
        const err = await rejection(client().get('/reservations/7'));
        expect(err.status).toBe(404);
        expect(err.data).toMatchObject({ code: 'NOT_FOUND', title: 'Not Found', detail: 'Reservation 7 does not exist.', status: 404 });
    });

    it('carries retryAfter when the backend sends it', async () => {
        answers.push(problem(503, { title: 'Service Unavailable', status: 503, code: 'UNAVAILABLE', retryAfter: 30 }));
        const err = await rejection(client().post('/reservations', {}, { retry: false }));
        expect((err.data as { retryAfter?: number }).retryAfter).toBe(30);
    });

    it('leaves a response that is not a problem as it was', async () => {
        answers.push(() => new Response('<h1>Bad gateway</h1>', { status: 502, headers: { 'content-type': 'text/html' } }));
        const err = await rejection(client().post('/reservations', {}, { retry: false }));
        expect(err.data).toBe('<h1>Bad gateway</h1>');
    });
});

describe('a validation failure carries words, not keys', () => {
    it('takes the text from `messages` when the server resolved it, and keeps the keys apart', async () => {
        answers.push(problem(422, {
            title: 'Validation Failed', status: 422, code: 'VALIDATION_ERROR',
            errors: { email: ['validation.required'], 'lines[0].quantity': ['validation.min'] },
            messages: { email: ['L\'e-mail est obligatoire'], 'lines[0].quantity': ['Au moins 1'] },
        }));
        const err = await rejection(client().post('/orders', {}));
        const data = err.data as { errors: Record<string, string[]>; keys: Record<string, string[]>; code: string };
        expect(data.code).toBe('VALIDATION_ERROR');
        expect(data.errors).toEqual({ email: ['L\'e-mail est obligatoire'], 'lines[0].quantity': ['Au moins 1'] });
        expect(data.keys, 'the stable half, which a client matches on, is gone')
            .toEqual({ email: ['validation.required'], 'lines[0].quantity': ['validation.min'] });
    });

    it('translates a key with the app\'s translations when the server sent keys only', async () => {
        initI18n({ locales: ['en', 'fr'], default: 'en', detect: false });
        loadTranslations('fr', { validation: { required: 'Champ obligatoire' } });
        setLocale('fr');
        answers.push(problem(422, {
            status: 422, code: 'VALIDATION_ERROR',
            errors: { email: ['validation.required'], name: ['validation.unknown_rule'] },
        }));
        const err = await rejection(client().post('/orders', {}));
        expect((err.data as { errors: unknown }).errors).toEqual({
            email: ['Champ obligatoire'],
            // Neither the server nor the app knows it: the key itself, rather than nothing.
            name: ['validation.unknown_rule'],
        });
    });

    it('a message the server could not resolve is the key again, and the app\'s translation wins', async () => {
        // ValidationError.cs: "A key the resolver does not know keeps its place as the key".
        initI18n({ locales: ['en'], default: 'en', detect: false });
        loadTranslations('en', { validation: { required: 'Required' } });
        answers.push(problem(422, {
            status: 422, code: 'VALIDATION_ERROR',
            errors: { email: ['validation.required', 'validation.email'] },
            messages: { email: ['validation.required', 'Not an email address'] },
        }));
        const err = await rejection(client().post('/orders', {}));
        expect((err.data as { errors: unknown }).errors).toEqual({ email: ['Required', 'Not an email address'] });
    });

    it('a binding failure (400, the same shape) keeps its reason', async () => {
        answers.push(problem(400, {
            title: 'Bad Request', status: 400, detail: 'The request could not be bound: not a number.',
            errors: { quantity: ['not a number'] },
        }));
        const err = await rejection(client().post('/orders', {}));
        expect((err.data as { errors: unknown }).errors).toEqual({ quantity: ['not a number'] });
    });
});

describe('the headers the backend reads', () => {
    it('a write carries all four, and the bearer token from the auth store', async () => {
        initI18n({ locales: ['en', 'fr'], default: 'en', detect: false });
        setLocale('fr');
        const auth = createAuthStore();
        auth.setTokens({ access: 'header.e30.signature' });
        answers.push(ok());
        await client({ auth, tenant: () => 'acme' }).post('/orders', {});
        const h = sent[0].headers;
        expect(h['Accept-Language']).toBe('fr');
        expect(h['X-Timezone']).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
        expect(h['X-Tenant-Id']).toBe('acme');
        expect(h['Idempotency-Key']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        expect(h.Authorization).toBe('Bearer header.e30.signature');
    });

    it('Accept-Language follows the locale from one request to the next', async () => {
        initI18n({ locales: ['en', 'fr'], default: 'en', detect: false });
        answers.push(ok(), ok());
        const c = client();
        await c.get('/a');
        setLocale('fr');
        await c.get('/b');
        expect(sent.map(s => s.headers['Accept-Language'])).toEqual(['en', 'fr']);
    });

    it('a read carries no Idempotency-Key, and no tenant, locale or token the app has not got', async () => {
        answers.push(ok());
        await client({ tenant: () => null }).get('/orders');
        const h = sent[0].headers;
        expect(h['Idempotency-Key']).toBeUndefined();
        expect(h['X-Tenant-Id']).toBeUndefined();
        expect(h.Authorization).toBeUndefined();
        // Core's locale is 'en' until the app configures one: that is not a language the app chose.
        expect(h['Accept-Language']).toBeUndefined();
    });

    it('every write method carries a key, a different one each request', async () => {
        answers.push(ok(), ok(), ok(), ok());
        const c = client();
        await c.post('/a', {});
        await c.put('/a', {});
        await c.patch('/a', {});
        await c.delete('/a');
        const keys = sent.map(s => s.headers['Idempotency-Key']);
        expect(keys.every(Boolean), `a write went without a key: ${keys.join(', ')}`).toBe(true);
        expect(new Set(keys).size).toBe(4);
    });

    it('a retried POST sends the same Idempotency-Key again', async () => {
        // The retry sits OUTSIDE the caller's middleware in core's client, so a key made per attempt
        // would differ on the retry, and the backend would apply the write twice.
        answers.push(problem(503, { status: 503, title: 'Service Unavailable', code: 'UNAVAILABLE' }, { 'Retry-After': '0' }), ok());
        await client().post('/orders', {}, { retry: 1 });
        expect(sent.length, 'the POST was not retried').toBe(2);
        expect(sent[1].headers['Idempotency-Key']).toBe(sent[0].headers['Idempotency-Key']);
    });
});
