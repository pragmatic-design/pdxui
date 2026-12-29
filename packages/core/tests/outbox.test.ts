// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { collectDisposers } from '../src/reactivity/signal';
import { createOutbox } from '../src/http/outbox';
import type { HttpRequest } from '../src/http/types';

function delivered(request: HttpRequest) {
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), data: request.body, url: request.url };
}

it('sends JSON without a transport adapter and propagates an HTTP refusal', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ revision: 1 }))
        .mockResolvedValueOnce(Response.json({ reason: 'denied' }, { status: 403 }));
    vi.stubGlobal('fetch', fetch);
    const box = createOutbox();
    try {
        expect(await box.send('PUT', '/item', { count: 2 })).toEqual({ queued: false, data: { revision: 1 } });
        expect(fetch).toHaveBeenCalledWith('/item', expect.objectContaining({ method: 'PUT', body: '{"count":2}' }));
        await expect(box.send('POST', '/item', {})).rejects.toMatchObject({ status: 403 });
        expect(box.pending()).toEqual([]);
    } finally {
        box.dispose();
        vi.unstubAllGlobals();
    }
});

it('shares queue state, isolates owners, and joins concurrent flushes without a probe GET', async () => {
    let connected = false;
    const transport = vi.fn(async (request: HttpRequest) => delivered(request));
    const options = { isOnline: () => connected, transport };
    const edits = createOutbox(options);
    const other = createOutbox(options);
    const input = { name: 'first' };
    expect(await edits.send('PUT', '/item', input)).toEqual({ queued: true });
    input.name = 'second';
    await edits.send('PUT', '/item', input);
    expect(edits.pending().map(row => row.body)).toEqual([{ name: 'first' }, { name: 'second' }]);
    expect(other.pending()).toEqual([]);
    expect(transport).not.toHaveBeenCalled();
    connected = true;
    await Promise.all([edits.sync(), edits.sync()]);
    expect(transport.mock.calls.map(([r]) => r.body)).toEqual([{ name: 'first' }, { name: 'second' }]);
    expect(edits.pending()).toEqual([]);
    expect(await edits.send('POST', '/item', 0)).toEqual({ queued: false, data: 0 });
    edits.dispose();
    other.dispose();
});

it('reports replay refusal and keeps immediate failures distinct from offline writes', async () => {
    let online = false;
    const fail = new Error('Rejected');
    const onReplay = vi.fn();
    const box = createOutbox({ isOnline: () => online, transport: async () => { throw fail; }, onReplay });
    await box.send('PATCH', '/item', 42);
    online = true;
    await box.sync();
    expect(onReplay).toHaveBeenCalledWith(expect.objectContaining({ body: 42 }), fail);
    await expect(box.send('PATCH', '/item', 43)).rejects.toBe(fail);
    expect(box.pending()).toEqual([]);
    box.dispose();
});

it('cancels work on scope disposal and ignores late replies', async () => {
    let active!: AbortSignal;
    let finish!: () => void;
    const [box, dispose] = collectDisposers(() => createOutbox({
        async transport(request) {
            active = request.signal!;
            await new Promise<void>(resolve => { finish = resolve; });
            return delivered(request);
        },
    }));
    const writing = box.send('POST', '/item', 1);
    await vi.waitFor(() => expect(active).toBeDefined());
    dispose();
    expect(active.aborted).toBe(true);
    finish();
    await expect(writing).rejects.toMatchObject({ name: 'AbortError' });
    await expect(box.sync()).rejects.toMatchObject({ name: 'AbortError' });
});
