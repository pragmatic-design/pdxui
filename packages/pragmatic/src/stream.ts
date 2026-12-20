// A reader for the backend's `[Sse]` endpoints, through core's client.
//
// What the backend writes (Pragmatic.Endpoints.AspNetCore, Sse/SseStreamResult.cs):
// - `text/event-stream; charset=utf-8`, one `data: {json}\n\n` frame per item, flushed on its own;
// - `: hb\n\n` in an idle gap, when the endpoint asks for a heartbeat;
// - a failure after the stream opened, when the status is already 200, as a last frame
//   `event: error\ndata: {json}\n\n` holding an `SseError` in camelCase: `code`, `title`, `detail`
//   (null when absent) and `status` (Responses/SseError.cs). The stream ends after it.
//
// It reads with `fetch` through the client, not with `EventSource`: the client's `pragmaticHttp()`
// middleware adds the bearer token and the tenant, which `EventSource` cannot send. The frames are
// parsed as the HTML standard's event-stream rules say, for what this backend writes: lines end in
// LF, CRLF or CR; a line starting with `:` is a comment; `data` lines are joined with a newline; a
// blank line ends the event; an event left unfinished when the stream ends is dropped.

import { computed, fromCallback, getDefaultClient, onDispose, signal } from '@pdxui/core';
import type { Dispose, HttpClient, ReadonlySignal } from '@pdxui/core';

/** The `event: error` frame of a stream, which ends it. */
export class PragmaticStreamError extends Error {
    /** Machine-readable error code. */
    readonly code: string;
    /** Human-readable title. */
    readonly title: string;
    /** The detail, when the backend gave one. */
    readonly detail: string | null;
    /** The HTTP status the failure stands for. */
    readonly status: number;

    constructor(payload: { code?: unknown; title?: unknown; detail?: unknown; status?: unknown }) {
        const title = typeof payload.title === 'string' ? payload.title : 'Stream error';
        super(title);
        this.name = 'PragmaticStreamError';
        this.code = typeof payload.code === 'string' ? payload.code : '';
        this.title = title;
        this.detail = typeof payload.detail === 'string' ? payload.detail : null;
        this.status = typeof payload.status === 'number' ? payload.status : 0;
    }
}

export interface PragmaticStreamOptions {
    /** Ends the stream: the loop stops, with no error, and the connection is released. */
    signal?: AbortSignal;
    /** The client to send through. Default: core's default client, with its middleware. */
    client?: HttpClient;
}

/**
 * The items of an `[Sse]` endpoint, in order, as they arrive:
 *
 * ```ts
 * for await (const change of pragmaticStream<OrderChange>('/v1/orders/changes', { signal })) {
 *     orders.applyServerChange(change.type, change.order);
 * }
 * ```
 *
 * An `event: error` frame throws a {@link PragmaticStreamError}. A request the backend refuses
 * before the stream opens throws the client's `HttpError`, with the problem as its `data`.
 */
export async function* pragmaticStream<T>(url: string, options: PragmaticStreamOptions = {}): AsyncGenerator<T, void, undefined> {
    const outer = options.signal;
    if (outer?.aborted) return;
    // The caller's signal is not handed to the client: aborting a fetch errors its body, which leaves
    // the reader nothing to cancel. Before the response it aborts the request; after, it cancels the
    // reader, which ends the pending read and releases the connection.
    const inner = new AbortController();
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    let cancelling: Promise<void> | null = null;
    const onAbort = () => {
        if (reader) cancelling = reader.cancel();
        else inner.abort();
    };
    outer?.addEventListener('abort', onAbort, { once: true });

    let finished = false;
    try {
        let body: ReadableStream<Uint8Array> | null;
        try {
            body = await (options.client ?? getDefaultClient()).get<ReadableStream<Uint8Array> | null>(url, {
                responseType: 'stream',
                signal: inner.signal,
                headers: { Accept: 'text/event-stream' },
            });
        } catch (err) {
            if (outer?.aborted) return;
            throw err;
        }
        if (!body) { finished = true; return; }
        reader = body.getReader();

        const decoder = new TextDecoder();
        let buffer = '';
        let data: string[] = [];
        let event = '';
        for (;;) {
            const { done, value } = await reader.read();
            if (done) { finished = true; return; }
            buffer += decoder.decode(value, { stream: true });
            // A CR at the end may be the first half of a CRLF still on its way.
            const lines = buffer.split(/\r\n|\r(?!$)|\n/);
            buffer = lines.pop() ?? '';
            for (const line of lines) {
                if (line === '') {
                    if (data.length > 0) {
                        const payload: unknown = JSON.parse(data.join('\n'));
                        if (event === 'error') throw new PragmaticStreamError(payload as Record<string, unknown>);
                        yield payload as T;
                    }
                    data = [];
                    event = '';
                    continue;
                }
                if (line.startsWith(':')) continue;
                const colon = line.indexOf(':');
                const field = colon < 0 ? line : line.slice(0, colon);
                const raw = colon < 0 ? '' : line.slice(colon + 1);
                const fieldValue = raw.startsWith(' ') ? raw.slice(1) : raw;
                if (field === 'data') data.push(fieldValue);
                else if (field === 'event') event = fieldValue;
            }
        }
    } finally {
        outer?.removeEventListener('abort', onAbort);
        if (cancelling) await cancelling;
        else if (reader && !finished) await reader.cancel();
        else reader?.releaseLock();
    }
}

/** The latest item of a stream, its error, and the disposer that closes it. */
export type StreamSignal<T> = ReadonlySignal<T> & {
    /** The error that ended the stream, or null while it is open or after it ended cleanly. */
    error: ReadonlySignal<unknown>;
    /** Closes the stream. Inside a component's setup it closes on its own when the component is destroyed. */
    dispose: Dispose;
};

/**
 * The latest item of an `[Sse]` endpoint as a signal, `initial` until the first one arrives:
 *
 * ```ts
 * const progress = streamSignal<ImportProgress>('/v1/imports/42/progress', { done: 0, total: 0 });
 * ```
 *
 * Created in a component's setup, the stream closes when the component is destroyed. The error that
 * ends a stream, an `event: error` frame or a refused request, is in `error`, and the signal keeps
 * the last item.
 */
export function streamSignal<T>(url: string, initial: T, options: Omit<PragmaticStreamOptions, 'signal'> = {}): StreamSignal<T> {
    const failure = signal<unknown>(null);
    const abort = new AbortController();
    const latest = fromCallback<T>((set) => {
        void (async () => {
            for await (const item of pragmaticStream<T>(url, { ...options, signal: abort.signal })) set(item);
        })().catch((err: unknown) => failure.set(err));
        return () => abort.abort();
    }, initial);
    onDispose(latest.dispose);
    const read = (() => latest() ?? initial) as StreamSignal<T>;
    read.peek = () => latest.peek() ?? initial;
    read.error = computed(() => failure());
    read.dispose = latest.dispose;
    return read;
}
