// `responseType: 'stream'` (#1883): the client hands back the response's body unread, so a caller can
// read a stream that has not ended — a server-sent event stream — through the client's middleware,
// which is what adds the token and the tenant. The deadline covers the wait for the response, not the
// stream after it: a stream is open for as long as the server keeps it open.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { createHttpClient, HttpError } from '../src/index';

const encoder = new TextEncoder();

/** A body that sends `first`, then `second` once `release` is called, then ends. */
function heldStream(first: string, second: string) {
    let release!: () => void;
    const released = new Promise<void>((resolve) => { release = resolve; });
    const body = new ReadableStream<Uint8Array>({
        async start(controller) {
            controller.enqueue(encoder.encode(first));
            await released;
            controller.enqueue(encoder.encode(second));
            controller.close();
        },
    });
    return { body, release };
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        text += decoder.decode(value, { stream: true });
    }
}

afterEach(() => vi.unstubAllGlobals());

describe("responseType: 'stream'", () => {
    it('answers the body unread, through the middleware', async () => {
        const { body, release } = heldStream('data: 1\n\n', 'data: 2\n\n');
        const seen: Record<string, string>[] = [];
        vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
            seen.push(init.headers as Record<string, string>);
            return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }));
        const client = createHttpClient({
            baseUrl: 'https://api.example.test',
            middleware: [(request, next) => next({ ...request, headers: { ...request.headers, Authorization: 'Bearer t' } })],
        });
        const stream = await client.get<ReadableStream<Uint8Array>>('/feed', { responseType: 'stream' });
        expect(stream).toBeInstanceOf(ReadableStream);
        expect(seen[0].Authorization).toBe('Bearer t');
        // The client returned before the body ended: the second chunk is not sent yet.
        release();
        expect(await readAll(stream)).toBe('data: 1\n\ndata: 2\n\n');
    });

    it('keeps reading after the deadline, which covers the wait for the response only', async () => {
        const { body, release } = heldStream('a', 'b');
        vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 200 })));
        const client = createHttpClient({ baseUrl: 'https://api.example.test', timeout: 20 });
        const stream = await client.get<ReadableStream<Uint8Array>>('/feed', { responseType: 'stream' });
        const reading = readAll(stream);
        setTimeout(release, 60);
        expect(await reading).toBe('ab');
    });

    it('a refused request is still an HttpError with the parsed body', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ title: 'Forbidden', status: 403 }), {
            status: 403, statusText: 'Forbidden', headers: { 'content-type': 'application/problem+json' },
        })));
        const client = createHttpClient({ baseUrl: 'https://api.example.test', retry: false });
        const err = await client.get('/feed', { responseType: 'stream' }).catch((e: unknown) => e);
        expect(err).toBeInstanceOf(HttpError);
        expect((err as HttpError).status).toBe(403);
        expect((err as HttpError).data).toEqual({ title: 'Forbidden', status: 403 });
    });
});
