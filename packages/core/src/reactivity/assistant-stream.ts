import type { AssistantProvider } from './assistant';

type Reply = Response | ReadableStream<Uint8Array>;

/** Return the original response or an unread HTTP client stream. Forward the signal to the transport. */
export type AssistantRequest = (prompt: string, signal: AbortSignal) => Reply | Promise<Reply>;

export interface AssistantStreamOptions<T> {
    /** Infer text/plain or text/event-stream from a response. A bare stream defaults to text. */
    format?: 'text' | 'sse';
    /** Total wire payload after decompression, including event headers. Defaults to 1 MiB. */
    maxBytes?: number;
    /** Decode a message or text event. Return null for metadata that has no text. */
    readText?(data: string): string | null;
    /** Validate a JSON proposal and return a command, or null to reject the reply. */
    parseProposal?(value: unknown): T | null;
}

/**
 * Adapt a streaming endpoint for createAssistant. A URL receives a JSON POST with { prompt }.
 * Text completes at EOF. Event streams require a final data: [DONE] message, so a dropped
 * connection cannot publish a pending command. Each reader belongs to one send.
 */
export function assistantStream<T = never>(request: string | AssistantRequest,
    options: AssistantStreamOptions<T> = {}): AssistantProvider<T> {
    const limit = options.maxBytes ?? 1048576;
    if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Invalid assistant byte limit');
    return async function* (prompt, signal) {
        if (signal.aborted) return;
        const reply = await (typeof request === 'string'
            ? fetch(request, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt }), signal })
            : request(prompt, signal));
        const body = 'body' in reply ? reply.body : reply;
        if (!body) throw new Error('Missing assistant stream');
        const reader = body.getReader();
        let closed = false;
        let cancelling: Promise<void> | undefined;
        function stop() { cancelling ??= reader.cancel(); }
        signal.addEventListener('abort', stop, { once: true });
        try {
            if (signal.aborted) return;
            let format = options.format;
            if ('body' in reply) {
                if (!reply.ok) throw new Error('Assistant HTTP ' + reply.status);
                if (!format) {
                    const mime = reply.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
                    if (mime === 'text/event-stream') format = 'sse';
                    else if (mime !== 'text/plain') throw new Error('Unexpected assistant content type');
                }
            }
            const events = format === 'sse' ? eventReader(options) : null;
            const decoder = new TextDecoder('utf-8', { fatal: true });
            let bytes = 0;
            while (!signal.aborted) {
                const { value, done } = await reader.read();
                closed = done;
                if (signal.aborted) return;
                bytes += value?.byteLength ?? 0;
                if (bytes > limit) throw new RangeError('Assistant byte limit exceeded');
                const chunk = decoder.decode(value, { stream: !done });
                if (events) {
                    try { events.feed(chunk); }
                    catch (reason) {
                        // A refused event must not erase the complete messages before it.
                        if (events.text) yield events.text;
                        throw reason;
                    }
                    if (events.text) yield events.text;
                    if (events.done) {
                        if (events.proposal !== null) yield { proposal: events.proposal };
                        return;
                    }
                    if (done) throw new Error('Incomplete assistant event stream');
                } else if (chunk) yield chunk;
                if (done) return;
            }
        } finally {
            signal.removeEventListener('abort', stop);
            if (!closed) stop();
            reader.releaseLock();
            await cancelling;
        }
    };
}

// Scan only newly decoded text. Preserve a split CRLF, and join data lines once per event.
// A network packet can contain many tokens. Publish one text update per packet.
function eventReader<T>({ readText, parseProposal }: AssistantStreamOptions<T>) {
    let line = '', cr = false, event = '';
    let data: string | null = null;
    return {
        text: '',
        done: false,
        proposal: null as T | null,
        feed(chunk: string) {
            this.text = '';
            if (!chunk) return;
            let start = cr && chunk[0] === '\n' ? 1 : 0;
            cr = false;
            // Keep cursors for both separators. Looking for a missing CR again on
            // every LF would make a large single packet quadratic.
            let lf = chunk.indexOf('\n', start);
            let nextCR = chunk.indexOf('\r', start);
            while (lf >= 0 || nextCR >= 0) {
                const carriage = nextCR >= 0 && (lf < 0 || nextCR < lf);
                const end = carriage ? nextCR : lf;
                const field = line + chunk.slice(start, end);
                line = '';
                start = end + 1;
                if (carriage) {
                    cr = start === chunk.length;
                    if (lf === start) start++;
                    nextCR = chunk.indexOf('\r', start);
                }
                if (lf >= 0 && lf < start) lf = chunk.indexOf('\n', start);
                if (field) {
                    if (field.startsWith('data:') || field === 'data') {
                        const value = field.slice(field[5] === ' ' ? 6 : 5);
                        data = data === null ? value : data + '\n' + value;
                    } else if (field.startsWith('event:') || field === 'event') {
                        event = field.slice(field[6] === ' ' ? 7 : 6);
                    }
                    continue;
                }
                const kind = event || 'message';
                event = '';
                if (data === null) continue;
                const value = data;
                data = null;
                if (kind === 'message' && value === '[DONE]') {
                    this.done = true;
                    return;
                }
                if (kind === 'proposal') {
                    const offer = parseProposal?.(JSON.parse(value));
                    if (offer == null) throw new Error('Invalid assistant proposal');
                    this.proposal = offer;
                } else if (kind === 'message' || kind === 'text') {
                    const part = readText ? readText(value) : value;
                    if (part === null) continue;
                    if (typeof part !== 'string') throw new Error('Invalid assistant text');
                    this.text += part;
                } else if (kind === 'error') throw new Error('Assistant stream failed');
            }
            line += chunk.slice(start);
        },
    };
}
