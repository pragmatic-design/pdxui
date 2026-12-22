import { afterEach, it, expect, vi } from 'vitest';
import { resource } from '../src/reactivity/resource';
import { createCache } from '../src/reactivity/cache';
import { signal } from '../src/reactivity/signal';

afterEach(() => vi.useRealTimers());

it('counts active readers across cache entry creation and replacement', () => {
    const cache = createCache({ gcInterval: 0 });
    const release = cache.subscribe('a');
    cache.set('a', 1);
    expect(cache.get('a')?.subscribers).toBe(1);
    cache.invalidate('a');
    cache.set('a', 2);
    expect(cache.get('a')?.subscribers).toBe(1);
    release();
    expect(cache.get('a')?.subscribers).toBe(0);
});

it.each(['tags', 'transform'])('ends pending when %s throws', async key => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const r = resource(async () => 5, { cache: createCache({ gcInterval: 0 }), onError, [key]: () => { throw Error(key); } });
    await vi.advanceTimersByTimeAsync(0);
    expect(r.pending()).toBe(false);
    expect(r.state()).toBe('error');
    expect(onError).toHaveBeenCalledOnce();
    r.dispose();
});

it.each(['cached', 'disabled'])('releases the previous request on %s', async mode => {
    const cache = createCache({ gcInterval: 0 });
    cache.set('b', 42, { staleTime: 30000 });
    const key = signal('a');
    const enabled = signal(true);
    let active!: AbortSignal;
    const r = resource(({ signal }) => { active = signal; return new Promise<number>(() => {}); }, { cache, key, enabled });
    if (mode === 'cached') key.set('b');
    else enabled.set(false);
    expect(active.aborted).toBe(true);
    r.dispose();
});

it('aborts a pending retry before it can fire', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => { throw new TypeError('network'); });
    const r = resource(fetcher, { retry: 1, cache: createCache({ gcInterval: 0 }) });
    await vi.advanceTimersByTimeAsync(0);
    r.abort();
    await vi.runAllTimersAsync();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(r.pending()).toBe(false);
    r.dispose();
});

it('cancels the second backoff after another reader completes the retry', async () => {
    vi.useFakeTimers();
    const cache = createCache({ gcInterval: 0 });
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.9);
    const fetcher = vi.fn(async () => 'ok').mockRejectedValueOnce(Error('network'));
    const a = resource(fetcher, { key: 'retry', cache, retry: 1 });
    const b = resource(fetcher, { key: 'retry', cache, retry: 1 });
    try {
        await vi.advanceTimersByTimeAsync(500);
        expect(fetcher).toHaveBeenCalledTimes(2);
        expect([a.data(), b.data()]).toEqual(['ok', 'ok']);
    } finally {
        random.mockRestore();
        a.dispose();
        b.dispose();
    }
});

it('publishes identical shared data once and notifies each reader once', async () => {
    vi.useFakeTimers();
    const cache = createCache({ gcInterval: 0 });
    const publish = vi.spyOn(cache, 'set');
    const fetcher = vi.fn(async () => 1);
    const onSuccess = vi.fn();
    const readers = Array.from({ length: 20 }, () => resource(fetcher, { cache, key: 'shared', onSuccess }));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(onSuccess).toHaveBeenCalledTimes(20);
    expect(publish).toHaveBeenCalledOnce();
    expect(cache.get('shared')?.subscribers).toBe(20);
    for (const r of readers) r.dispose();
    expect(cache.get('shared')?.subscribers).toBe(0);
});
