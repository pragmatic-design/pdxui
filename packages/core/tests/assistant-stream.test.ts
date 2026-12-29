// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { assistantStream, createAssistant, createHttpClient } from '../src/index';

afterEach(() => { vi.unstubAllGlobals(); });
const encoder = new TextEncoder();
const eventHeaders = { 'Content-Type': 'text/event-stream; charset=utf-8' };
const data = (body: string) => new Response(body, { headers: eventHeaders });
const proposal = 'event: proposal\ndata: {"id":42}\n\n';
const done = 'data: [DONE]\n\n';
function approve(value: unknown) {
    return value && typeof value === 'object' && 'id' in value && value.id === 42 ? { id: 42 } : null;
}

it('posts only the prompt, decodes UTF-8 and renders markup as literal text', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response('München <em>⭐</em>'));
    vi.stubGlobal('fetch', fetch);
    const answer = createAssistant(assistantStream('/ask'));
    expect(fetch).not.toHaveBeenCalled();
    await answer.send('Résumé');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/ask');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ prompt: 'Résumé' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(answer.text()).toBe('München <em>⭐</em>');
    expect(answer.error()).toBeNull();
});

it('uses the existing HTTP client with middleware and an unread body', async () => {
    vi.stubGlobal('fetch', async () => data('data: Hello\n\n' + done));
    const client = createHttpClient({ retry: false });
    const answer = createAssistant(assistantStream((prompt, signal) =>
        client.post<ReadableStream<Uint8Array>>('/api', { prompt }, { signal, responseType: 'stream' }),
    { format: 'sse' }));
    await answer.send('Hello');
    expect(answer.text()).toBe('Hello');
    expect(answer.error()).toBeNull();
});

it('decodes BOM, comments, multiple lines, CR, LF and split CRLF at every byte boundary', async () => {
    const bytes = encoder.encode('\ufeff: keepalive\r\nid: 7\rdata: α🌍\r\ndata:  42\r\n\r\ndata: !\r\r' + proposal + done);
    for (let i = 0; i <= bytes.length; i++) {
        const stream = new ReadableStream<Uint8Array>({ start(c) {
            c.enqueue(bytes.slice(0, i)); c.enqueue(bytes.slice(i)); c.close();
        } });
        const answer = createAssistant(assistantStream(() => new Response(stream, { headers: eventHeaders }), {
            parseProposal: approve,
        }));
        await answer.send('x');
        expect(answer.error(), 'boundary ' + i).toBeNull();
        expect(answer.text()).toBe('α🌍\n 42!');
        expect(answer.proposal()).toEqual({ id: 42 });
        expect(stream.locked).toBe(false);
    }
});

it('shares the same adapter across owners and can read a provider-specific text delta', async () => {
    const provider = assistantStream(prompt => data('data: ' + JSON.stringify({ delta: prompt }) + '\n\n' + done), {
        readText: value => JSON.parse(value).delta,
    });
    const a = createAssistant(provider);
    const b = createAssistant(provider);
    await Promise.all([a.send('a'), b.send('b')]);
    expect([a.text(), b.text()]).toEqual(['a', 'b']);
});

it.each([
    ['no terminator', () => data(proposal)],
    ['truncated final record', () => data(proposal + 'data: [DONE]\n')],
    ['provider error', () => data(proposal + 'event: error\ndata: refused\n\n' + done)],
    ['malformed JSON', () => data(proposal + 'event: proposal\ndata: {\n\n' + done)],
    ['unknown record', () => data(proposal + 'event: proposal\ndata: {"id":7}\n\n' + done)],
    ['invalid UTF-8', () => new Response(new Uint8Array([0xc3]), { headers: { 'Content-Type': 'text/plain' } })],
    ['unexpected HTML', () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } })],
    ['refused', () => new Response('Private response', { status: 403 })],
    ['no body', () => new Response(null, { status: 204 })],
] as const)('leaves no actionable proposal on %s and permits retry', async (_, bad) => {
    let count = 0;
    const chat = createAssistant(assistantStream(() => count++ ? data(proposal + done) : bad(), { parseProposal: approve }));
    await chat.send('retry');
    expect(chat.error()).toBeInstanceOf(Error);
    expect(chat.error()?.message).not.toContain('Private response');
    expect(chat.proposal()).toBeNull();
    await chat.retry();
    expect(chat.error()).toBeNull();
    expect(chat.proposal()).toEqual({ id: 42 });
});

it('fails closed without a proposal parser and never treats text as a command', async () => {
    const chat = createAssistant(assistantStream(prompt => data(prompt + done)));
    await chat.send(proposal);
    expect(chat.error()).toBeInstanceOf(Error);
    expect(chat.proposal()).toBeNull();
    await chat.send('data: {"id":42}\n\n');
    expect(chat.text()).toBe('{"id":42}');
    expect(chat.proposal()).toBeNull();
});

it('bounds bytes across chunks, including incomplete lines', async () => {
    expect(() => assistantStream('/test', { maxBytes: -1 })).toThrow(RangeError);
    const cancelled = vi.fn();
    const chat = createAssistant(assistantStream(() => new ReadableStream<Uint8Array>({
        start(c) { c.enqueue(encoder.encode('data: ')); c.enqueue(encoder.encode('🌍')); },
        cancel: cancelled,
    }), { format: 'sse', maxBytes: 9 }));
    await chat.send('x');
    expect(chat.error()).toBeInstanceOf(RangeError);
    expect(cancelled).toHaveBeenCalledOnce();
});

it('releases the reader on a terminal frame even if the server never closes', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
        start(c) { c.enqueue(encoder.encode('data: first\n\n' + done + 'data: late\n\n')); },
        cancel,
    });
    const answer = createAssistant(assistantStream(() => stream, { format: 'sse' }));
    await answer.send('hello');
    expect(answer.text()).toBe('first');
    expect(cancel).toHaveBeenCalledOnce();
    expect(stream.locked).toBe(false);
});

it('stops an open stream before the next packet and keeps the partial answer inert', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
        start(c) { c.enqueue(encoder.encode('data: partial\n\n' + proposal)); },
        cancel,
    });
    const answer = createAssistant(assistantStream(() => stream, { format: 'sse', parseProposal: approve }));
    const first = answer.send('x');
    await vi.waitFor(() => expect(answer.text()).toBe('partial'));
    expect(answer.pending()).toBe(true);
    expect(answer.proposal()).toBeNull();
    answer.stop();
    await first;
    expect(cancel).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(stream.locked).toBe(false));
    expect(answer.text()).toBe('partial');
    expect(answer.error()).toBeNull();
    expect(answer.proposal()).toBeNull();
});

it('preserves complete text events before an error regardless of packet boundaries', async () => {
    const message = 'data: prior\n\n';
    const failure = 'event: error\ndata: denied\n\n';
    for (const packets of [[message, failure], [message + failure]]) {
        const answer = createAssistant(assistantStream(() => new ReadableStream<Uint8Array>({
            start(c) { for (const packet of packets) c.enqueue(encoder.encode(packet)); c.close(); },
        }), { format: 'sse' }));
        await answer.send('x');
        expect(answer.error()).toBeInstanceOf(Error);
        expect(answer.text()).toBe('prior');
    }
});

it('cancels a late transport response before reading any events', async () => {
    let release!: (response: Response) => void;
    const result = new Promise<Response>(resolve => { release = resolve; });
    const parsed = vi.fn(approve);
    const cancel = vi.fn();
    const chat = createAssistant(assistantStream(() => result, { parseProposal: parsed }));
    const first = chat.send('x');
    chat.stop();
    await first;
    release(new Response(new ReadableStream<Uint8Array>({
        start(c) { c.enqueue(encoder.encode(proposal + done)); }, cancel,
    }), { headers: eventHeaders }));
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    expect(parsed).not.toHaveBeenCalled();
    expect(chat.proposal()).toBeNull();
});

it('preserves empty data fields, ignores comments and emits one text update per packet', async () => {
    const message = 'event: text\r\ndata: a\r\ndata\n: comment\ndata: b\r\n\n' +
        'event: metrics\ndata: 42\n\ndata: c\n\n' + done;
    for (const size of [1, 2, 3, 5, 11, 19, message.length]) {
        const source = assistantStream(() => new ReadableStream<Uint8Array>({
            start(c) {
                for (let i = 0; i < message.length; i += size) c.enqueue(encoder.encode(message.slice(i, i + size)));
                c.close();
            },
        }), { format: 'sse' });
        const chunks = [];
        for await (const part of source('x', new AbortController().signal)) chunks.push(part);
        expect(chunks.join('')).toBe('a\n\nbc');
        if (size === message.length) expect(chunks).toHaveLength(1);
    }
});
