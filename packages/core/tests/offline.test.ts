// Coverage (network): offlineMiddleware — queues mutations offline, replays online.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { offlineMiddleware } from '../src/http/offline';
import { retryMiddleware } from '../src/http/middleware';
import { AbortError, OfflineError, type HttpRequest, type HttpResponse } from '../src/http/types';
import { onGlobalError } from '../src/component/global-error';

function setOnline(value: boolean): void {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
}
afterEach(() => setOnline(true));

function req(method: HttpRequest['method'], url = '/api/x', body?: unknown): HttpRequest {
    return { method, url, headers: {}, body, meta: {} };
}
const okResponse = (r: HttpRequest): Promise<HttpResponse> => Promise.resolve({
    status: 200, statusText: 'OK', headers: new Headers(), data: null, ok: true, url: r.url,
});
const tick = () => new Promise(r => setTimeout(r, 0));

describe('offlineMiddleware', () => {
    it('releases the online listener when its session ends and rejects subsequent use', async () => {
        setOnline(false);
        const owner = new AbortController();
        const next = vi.fn(okResponse);
        const mw = offlineMiddleware({ signal: owner.signal });
        await expect(mw(req('POST'), next)).rejects.toBeInstanceOf(OfflineError);
        owner.abort();
        setOnline(true);
        window.dispatchEvent(new Event('online'));
        await tick();
        expect(next).not.toHaveBeenCalled();
        await expect(mw(req('POST'), next)).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('cancels the current replay and does not send its tail or notify a disposed owner', async () => {
        setOnline(false);
        const owner = new AbortController();
        const onReplay = vi.fn();
        const mw = offlineMiddleware({ signal: owner.signal, onReplay });
        const next = vi.fn((request: HttpRequest) => {
            owner.abort();
            return okResponse(request);
        });
        for (const url of ['/one', '/two']) {
            await expect(mw(req('POST', url), next)).rejects.toBeInstanceOf(OfflineError);
        }
        setOnline(true);
        await expect(mw(req('POST', '/three'), next)).rejects.toMatchObject({ name: 'AbortError' });
        expect(next).toHaveBeenCalledOnce();
        expect(next.mock.calls[0][0].signal?.aborted).toBe(true);
        expect(onReplay).not.toHaveBeenCalled();
    });

    it('reports expired entries without sending them, then replays fresh entries', async () => {
        setOnline(false);
        const onReplay = vi.fn();
        const next = vi.fn(okResponse);
        const owner = new AbortController();
        const mw = offlineMiddleware({ signal: owner.signal, maxAgeMs: 500, onReplay });
        const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
        try {
            await expect(mw(req('PUT', '/old'), next)).rejects.toBeInstanceOf(OfflineError);
            now.mockReturnValue(1600);
            await expect(mw(req('PUT', '/fresh'), next)).rejects.toBeInstanceOf(OfflineError);
            setOnline(true);
            await mw(req('POST', '/last'), next);
            expect(next.mock.calls.map(([r]) => r.url)).toEqual(['/fresh', '/last']);
            expect(onReplay.mock.calls[0][1]).toMatchObject({ message: 'Offline request expired' });
            expect(onReplay.mock.calls[1][1]).toMatchObject({ status: 200 });
        } finally {
            owner.abort();
            now.mockRestore();
        }
    });

    it.each(['normal', 'cancelled', 'accepted'] as const)('two owners drain a durable FIFO in order after a %s replay', async scenario => {
        const rows = new Map([1, 2].map(id => [id, { id, request: req('POST', String(id)), timestamp: id }]));
        function request(result: unknown) {
            const op = { result, onsuccess: () => {} };
            queueMicrotask(() => op.onsuccess());
            return op;
        }
        let tail = Promise.resolve();
        const store = {
            getAll: () => request([...rows.values()]),
            clear: () => request(rows.clear()),
            delete: (key: number) => request(rows.delete(key)),
        };
        vi.stubGlobal('navigator', {
            onLine: true,
            locks: { request: (_name: string, run: () => Promise<void>) => (tail = tail.then(run)) },
        });
        vi.stubGlobal('indexedDB', { open: () => request({
            transaction: () => {
                const tx = { objectStore: () => store, oncomplete: () => {} };
                queueMicrotask(() => tx.oncomplete());
                return tx;
            }, close: () => {},
        }) });
        try {
            if (scenario !== 'normal') {
                const session = new AbortController();
                const onReplay = vi.fn();
                const first = offlineMiddleware({ persist: true, signal: session.signal, onReplay });
                const interrupted = vi.fn(async (r: HttpRequest) => {
                    session.abort();
                    if (scenario === 'cancelled') throw new AbortError(r.url);
                    return okResponse(r);
                });
                await expect(first(req('GET'), interrupted)).rejects.toBeInstanceOf(AbortError);
                expect(interrupted).toHaveBeenCalledOnce();
                expect(onReplay).not.toHaveBeenCalled();
            }
            const owners = [offlineMiddleware({ persist: true }), offlineMiddleware({ persist: true })];
            const writes: [string, number][] = [];
            const next = (r: HttpRequest) => {
                if (r.method === 'POST') writes.push([r.url, rows.size]);
                return okResponse(r);
            };
            await Promise.all(owners.map(mw => mw(req('GET'), next)));
            expect(writes).toEqual(scenario === 'accepted' ? [['2', 1]] : [['1', 2], ['2', 1]]);
            expect(rows.size).toBe(0);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('a throwing replay observer cannot poison the restored queue or deliver a result twice', async () => {
        function request(result: unknown) {
            const op = { result, onsuccess: () => {} };
            queueMicrotask(() => op.onsuccess());
            return op;
        }
        const store = {
            getAll: () => request([{ id: 1, request: req('PUT', 'A'), timestamp: 1 }]),
            delete: () => request(undefined),
            clear: () => request(undefined),
        };
        vi.stubGlobal('indexedDB', { open: () => request({
            transaction: () => {
                const tx = { objectStore: () => store, oncomplete: () => {} };
                queueMicrotask(() => tx.oncomplete());
                return tx;
            }, close: () => {},
        }) });
        const onReplay = vi.fn(() => { throw Error('observer'); });
        const errors: Error[] = [];
        const off = onGlobalError(error => { errors.push(error); return true; });
        const calls: string[] = [];
        const next = (r: HttpRequest) => { calls.push(r.url); return okResponse(r); };
        try {
            const mw = offlineMiddleware({ persist: true, onReplay });
            const results = await Promise.allSettled([mw(req('PUT', 'B'), next), mw(req('PUT', 'C'), next)]);
            await expect(mw(req('GET', 'D'), next)).resolves.toMatchObject({ url: 'D' });
            expect(results.map(r => r.status)).toEqual(['fulfilled', 'fulfilled']);
            expect(calls).toEqual(['A', 'B', 'C', 'D']);
            expect(onReplay).toHaveBeenCalledOnce();
            expect(errors.map(e => e.message)).toEqual(['observer']);
        } finally {
            off();
            vi.unstubAllGlobals();
        }
    });
    it('keeps concurrent requests in order across initial restoration', async () => {
        const mw = offlineMiddleware({ persist: true });
        const calls: string[] = [];
        const next = (r: HttpRequest) => { calls.push(r.url); return okResponse(r); };
        const results = await Promise.all(['B', 'C'].map(url => mw(req('PUT', url), next)));
        expect(calls).toEqual(['B', 'C']);
        expect(results.map(r => r.url)).toEqual(['B', 'C']);
    });
    it('passes GET requests through (any connectivity)', async () => {
        setOnline(false);
        const next = vi.fn(okResponse);
        const mw = offlineMiddleware();
        await mw(req('GET'), next);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('passes mutations through when online', async () => {
        setOnline(true);
        const next = vi.fn(okResponse);
        await offlineMiddleware()(req('POST'), next);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('queues a mutation offline and throws OfflineError', async () => {
        setOnline(false);
        const onQueued = vi.fn();
        const next = vi.fn(okResponse);
        const mw = offlineMiddleware({ onQueued });
        await expect(mw(req('POST', '/api/save', { a: 1 }), next)).rejects.toBeInstanceOf(OfflineError);
        expect(next).not.toHaveBeenCalled();
        expect(onQueued).toHaveBeenCalledWith(expect.objectContaining({ method: 'POST' }), 1);
    });

    it('replays the queue when the connection returns', async () => {
        setOnline(false);
        const onReplay = vi.fn();
        const next = vi.fn(okResponse);
        const mw = offlineMiddleware({ onReplay });
        await expect(mw(req('PUT', '/api/item/1', { x: 1 }), next)).rejects.toBeInstanceOf(OfflineError);

        setOnline(true);
        window.dispatchEvent(new Event('online'));
        await tick();

        expect(next).toHaveBeenCalledTimes(1);
        expect(next.mock.calls[0][0].url).toBe('/api/item/1');
        expect(onReplay).toHaveBeenCalledTimes(1);
    });

    it('caps the queue to maxQueueSize (drops oldest)', async () => {
        setOnline(false);
        const onQueued = vi.fn();
        const mw = offlineMiddleware({ maxQueueSize: 2, onQueued });
        const next = vi.fn(okResponse);
        for (const u of ['/a', '/b', '/c']) {
            await mw(req('POST', u), next).catch(() => {});
        }
        // Last onQueued call reports a queue size capped at 2.
        const lastSize = onQueued.mock.calls.at(-1)![1];
        expect(lastSize).toBeLessThanOrEqual(2);
    });

    // `retryMiddleware` sits OUTSIDE the caller's middleware, so every
    // retry re-enters this one — and this one queues before it throws. Without a guard, one offline
    // PUT is queued once per attempt and the server receives the same write that many times on
    // reconnect. The guard is in retryMiddleware; this is the fast half of the net,
    // and `offline-queue.spec.ts` is the half that uses a network.
    it('an idempotent mutation retried by retryMiddleware is queued once, not once per attempt', async () => {
        setOnline(false);
        const onQueued = vi.fn();
        const offline = offlineMiddleware({ onQueued });
        const retry = retryMiddleware({ maxRetries: 3, baseDelay: 1 });
        const next = vi.fn(okResponse);

        // The real chain order: retry outside, offline inside.
        await expect(retry(req('PUT', '/api/item/1'), (r) => offline(r, next))).rejects.toBeInstanceOf(OfflineError);

        expect(onQueued).toHaveBeenCalledTimes(1);
        expect(next).not.toHaveBeenCalled();
    });
});

it('snapshots a persisted body before handing the caller control', async () => {
    setOnline(false);
    const replay = vi.fn(okResponse);
    const body = { count: 1 };
    const handler = offlineMiddleware({ persist: true, dbName: 'snapshot' });
    const sending = handler(req('POST', '/copy', body), replay);
    body.count = 2;
    await expect(sending).rejects.toBeInstanceOf(OfflineError);
    setOnline(true);
    await handler(req('GET'), replay);
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(replay.mock.calls.some(([r]) => r.method === 'POST')).toBe(true));
    expect(replay.mock.calls.find(([r]) => r.method === 'POST')![0].body).toEqual({ count: 1 });
});

it('does not probe blocked storage or report a global error on every online mutation', async () => {
    const open = vi.fn(() => { throw new DOMException('blocked', 'SecurityError'); });
    const lock = vi.fn((_name: string, run: () => Promise<void>) => run());
    vi.stubGlobal('navigator', { onLine: true, locks: { request: lock } });
    vi.stubGlobal('indexedDB', { open });
    const owner = new AbortController();
    const errors: Error[] = [];
    const off = onGlobalError(error => { errors.push(error); return true; });
    try {
        const mw = offlineMiddleware({ persist: true, signal: owner.signal });
        const next = vi.fn(okResponse);
        for (const url of ['/one', '/two', '/three']) await mw(req('POST', url), next);
        expect(next).toHaveBeenCalledTimes(3);
        expect(lock).toHaveBeenCalledOnce();
        expect(open).toHaveBeenCalledOnce();
        expect(errors).toEqual([]);
    } finally {
        owner.abort();
        off();
        vi.unstubAllGlobals();
    }
});

it('restores an empty durable queue once, then skips storage until reconnect', async () => {
    const getAll = vi.fn(() => {
        const op = { result: [], onsuccess: () => {} };
        queueMicrotask(() => op.onsuccess());
        return op;
    });
    const open = vi.fn(() => {
        const db = { transaction: () => ({ objectStore: () => ({ getAll }) }), close: () => {} };
        const op = { result: db, onsuccess: () => {} };
        queueMicrotask(() => op.onsuccess());
        return op;
    });
    const owner = new AbortController();
    // Give this owner its own event source. Older tests create page-lifetime queues.
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('indexedDB', { open });
    try {
        const mw = offlineMiddleware({ persist: true, signal: owner.signal });
        await mw(req('GET'), okResponse);
        await mw(req('PUT'), okResponse);
        await mw(req('POST'), okResponse);
        expect(getAll).toHaveBeenCalledOnce();
        window.dispatchEvent(new Event('online'));
        await mw(req('PUT'), okResponse);
        expect(getAll).toHaveBeenCalledTimes(2);
    } finally {
        owner.abort();
        vi.unstubAllGlobals();
    }
});
