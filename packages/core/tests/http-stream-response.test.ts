// `responseType: 'stream'` (#1883): the client hands back the response's body unread, so a caller can
// read a stream that has not ended — a server-sent event stream — through the client's middleware,
// which is what adds the token and the tenant. The deadline covers the wait for the response, not the
// stream after it: a stream is open for as long as the server keeps it open.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { createHttpClient, HttpError } from '../src/index';

const encoder = new TextEncoder();

it('keeps the timeout active until a buffered body has arrived', async () => {
    vi.useFakeTimers();
    const { body, release } = heldStream('{"ok":', 'true}');
    let active!: AbortSignal;
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
        active = init.signal!;
        return new Response(body);
    });
    const client = createHttpClient({ timeout: 500, retry: false });
    const outcome = client.get('/slow').catch(e => e);
    await vi.advanceTimersByTimeAsync(501);
    release();
    expect(active.aborted).toBe(true);
    expect(await outcome).toMatchObject({ name: 'HttpTimeoutError' });
});

it('removes the caller abort listener after a completed response', async () => {
    const owner = new AbortController();
    const add = vi.spyOn(owner.signal, 'addEventListener');
    const remove = vi.spyOn(owner.signal, 'removeEventListener');
    vi.stubGlobal('fetch', async () => new Response('{}'));
    await createHttpClient({ timeout: 500 }).get('/fast', { signal: owner.signal });
    expect(remove.mock.calls.length).toBe(add.mock.calls.length);
});

it('does not call middleware after abort during retry backoff', async () => {
    vi.useFakeTimers();
    const owner = new AbortController();
    const fetcher = vi.fn(async () => { throw TypeError('network'); });
    vi.stubGlobal('fetch', fetcher);
    const request = createHttpClient().get('/api', { signal: owner.signal }).catch(e => e);
    await vi.advanceTimersByTimeAsync(0);
    owner.abort();
    await vi.advanceTimersByTimeAsync(500);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(await request).toMatchObject({ name: 'AbortError' });
});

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

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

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
