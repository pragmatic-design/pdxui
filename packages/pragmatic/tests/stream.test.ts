// pragmaticStream and streamSignal (#1883): an `[Sse]` endpoint's stream read through core's client,
// against bodies built byte for byte as the backend's SseStreamResult writes them:
// - an item is `data: {json}\n\n`, flushed on its own (WriteItemAsync);
// - an idle gap is `: hb\n\n` (Heartbeat);
// - a failure after the stream opened is `event: error\ndata: {json}\n\n`, the SseError in camelCase
//   (`code`, `title`, `detail`, `status`), and the stream ends (WriteErrorAsync);
// - the content type is `text/event-stream; charset=utf-8`.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { component, createHttpClient, html } from '@pdxui/core';
import { tick } from '@pdxui/core/testing';
import { pragmaticHttp } from '../src/http';
import { pragmaticStream, streamSignal, PragmaticStreamError } from '../src/stream';

const encoder = new TextEncoder();
const BASE = 'https://api.example.test';

const item = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;
const HEARTBEAT = ': hb\n\n';
const error = (code: string, title: string, detail: string | null, status: number) =>
    `event: error\ndata: ${JSON.stringify({ code, title, detail, status })}\n\n`;

interface Feed {
    /** Every body handed out, with whether its reader was cancelled. */
    cancelled: number;
    requests: { url: string; headers: Record<string, string> }[];
    /** Sends the next chunk of the open stream; `end()` closes it. */
    push(chunk: string | Uint8Array): void;
    end(): void;
}

/**
 * A fetch answering with one stream, fed by `push` chunk by chunk. The stream exists before the
 * request does, so a test can push before the reader has asked: the chunks wait in its queue, as
 * the bytes of a real response wait in the socket.
 */
function feed(): Feed {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const state: Feed = {
        cancelled: 0,
        requests: [],
        push: (chunk) => controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk),
        end: () => controller.close(),
    };
    const body = new ReadableStream<Uint8Array>({
        start(c) { controller = c; },
        cancel() { state.cancelled++; },
    });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
        state.requests.push({ url, headers: init.headers as Record<string, string> });
        return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
    }));
    return state;
}

const client = () => createHttpClient({ baseUrl: BASE, middleware: pragmaticHttp({ auth: { getToken: () => 'tok' }, tenant: () => 'acme' }) });

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
    const out: T[] = [];
    for await (const value of iterable) out.push(value);
    return out;
}

afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('pragmaticStream', () => {
    it('yields the items in order, through the middleware, and ends with the stream', async () => {
        const f = feed();
        const reading = collect(pragmaticStream<{ n: number }>('/v1/feed', { client: client() }));
        f.push(item({ n: 1 }));
        f.push(item({ n: 2 }));
        f.push(item({ n: 3 }));
        f.end();
        expect(await reading).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
        expect(f.requests[0].url).toBe(`${BASE}/v1/feed`);
        expect(f.requests[0].headers.Authorization).toBe('Bearer tok');
        expect(f.requests[0].headers['X-Tenant-Id']).toBe('acme');
        expect(f.requests[0].headers.Accept).toBe('text/event-stream');
    });

    it('ignores a heartbeat between items', async () => {
        const f = feed();
        const reading = collect(pragmaticStream<number>('/v1/feed', { client: client() }));
        f.push(item(1));
        f.push(HEARTBEAT);
        f.push(HEARTBEAT);
        f.push(item(2));
        f.end();
        expect(await reading).toEqual([1, 2]);
    });

    it('joins a frame split across chunks, a character split across them too', async () => {
        const f = feed();
        const reading = collect(pragmaticStream<{ city: string }>('/v1/feed', { client: client() }));
        const bytes = encoder.encode(item({ city: 'Zürich' }) + item({ city: 'Roma' }));
        const umlaut = bytes.indexOf(0xc3);
        f.push(bytes.slice(0, umlaut + 1));
        f.push(bytes.slice(umlaut + 1, umlaut + 9));
        f.push(bytes.slice(umlaut + 9));
        f.end();
        expect(await reading).toEqual([{ city: 'Zürich' }, { city: 'Roma' }]);
    });

    it('joins the lines of a multi-line data frame with a newline, CRLF lines too', async () => {
        const f = feed();
        const reading = collect(pragmaticStream<{ a: number; b: number }>('/v1/feed', { client: client() }));
        f.push('data: {"a": 1,\ndata: "b": 2}\n\n');
        f.push('data: {"a": 3,\r\ndata: "b": 4}\r\n\r\n');
        f.end();
        expect(await reading).toEqual([{ a: 1, b: 2 }, { a: 3, b: 4 }]);
    });

    it('throws a PragmaticStreamError with the SseError\'s fields on event: error, after the items before it', async () => {
        const f = feed();
        const got: number[] = [];
        const reading = (async () => { for await (const n of pragmaticStream<number>('/v1/feed', { client: client() })) got.push(n); })();
        f.push(item(1));
        f.push(error('stock.unavailable', 'Out of stock', 'The item sold out.', 409));
        const err = await reading.catch((e: unknown) => e);
        expect(got).toEqual([1]);
        expect(err).toBeInstanceOf(PragmaticStreamError);
        expect(err).toMatchObject({ code: 'stock.unavailable', title: 'Out of stock', detail: 'The item sold out.', status: 409, message: 'Out of stock' });
    });

    it('stops when its signal aborts, with nothing left pending and the reader released', async () => {
        const f = feed();
        const abort = new AbortController();
        const got: number[] = [];
        const reading = (async () => { for await (const n of pragmaticStream<number>('/v1/feed', { client: client(), signal: abort.signal })) got.push(n); })();
        f.push(item(1));
        await vi.waitFor(() => expect(got).toEqual([1]));
        abort.abort();
        await expect(reading).resolves.toBeUndefined();
        expect(got).toEqual([1]);
        expect(f.cancelled).toBe(1);
    });

    it('releases the reader when the loop leaves early', async () => {
        const f = feed();
        f.push(item(1));
        f.push(item(2));
        for await (const n of pragmaticStream<number>('/v1/feed', { client: client() })) {
            expect(n).toBe(1);
            break;
        }
        expect(f.cancelled).toBe(1);
    });
});

describe('streamSignal', () => {
    it('holds the latest item, starting from the initial value', async () => {
        const f = feed();
        const latest = streamSignal<number>('/v1/feed', 0, { client: client() });
        expect(latest()).toBe(0);
        f.push(item(5));
        await vi.waitFor(() => expect(latest()).toBe(5));
        f.push(item(6));
        await vi.waitFor(() => expect(latest()).toBe(6));
        latest.dispose();
        expect(f.cancelled).toBe(1);
    });

    it('a component that reads it releases its reader when it is destroyed', async () => {
        const f = feed();
        component('probe-stream-reader', {
            setup: () => ({ latest: streamSignal<string>('/v1/feed', '-', { client: client() }) }),
            render: (ctx) => html`<output>${() => ctx.latest()}</output>`,
        });
        const el = document.createElement('probe-stream-reader');
        document.body.appendChild(el);
        await tick();
        f.push(item('first'));
        await vi.waitFor(() => expect(el.textContent).toBe('first'));
        expect(f.cancelled).toBe(0);
        el.remove();
        await vi.waitFor(() => expect(f.cancelled).toBe(1));
    });

    it('keeps the last item when the stream ends in an error, and reports the error', async () => {
        const f = feed();
        const latest = streamSignal<number>('/v1/feed', 0, { client: client() });
        f.push(item(1));
        f.push(error('internal', 'Internal Server Error', 'The stream terminated unexpectedly.', 500));
        await vi.waitFor(() => expect(latest.error()).toBeInstanceOf(PragmaticStreamError));
        expect(latest()).toBe(1);
        expect(latest.error()).toMatchObject({ code: 'internal', status: 500 });
    });
});
