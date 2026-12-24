import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PREFETCH_TTL_MS, prefetchLoaderCall, resetLoaderPrefetch, takePrefetchedLoaderCall } from '../src/loader-prefetch';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
    resetLoaderPrefetch();
    vi.useRealTimers();
});

it('expires unused loaders without a click and ignores late replies even if the request ignores abort', async () => {
    const kept = vi.fn();
    let finish!: (value: string) => void;
    let pending!: AbortSignal;
    prefetchLoaderCall('unused', signal => {
        pending = signal;
        return new Promise<string>(resolve => { finish = resolve; });
    }, kept);
    await vi.advanceTimersByTimeAsync(PREFETCH_TTL_MS);
    expect(pending.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(pending.aborted).toBe(true);
    finish('late');
    await vi.advanceTimersByTimeAsync(0);
    expect(kept).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
});

it('uses one timer for the queue and transfers ownership to a navigation', async () => {
    prefetchLoaderCall('first', () => 1);
    await vi.advanceTimersByTimeAsync(200);
    for (let i = 0; i < 200; i++) prefetchLoaderCall(String(i), () => i);
    const taken = takePrefetchedLoaderCall('123')!;
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(PREFETCH_TTL_MS - 100);
    expect(takePrefetchedLoaderCall('2')).toBeDefined();
    await vi.advanceTimersByTimeAsync(101);
    expect(vi.getTimerCount()).toBe(0);
    expect(taken.controller.signal.aborted).toBe(false);
});

it('clears the timer when nothing is held anymore', async () => {
    prefetchLoaderCall('error', () => Promise.reject(new Error('offline')));
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
    prefetchLoaderCall('used', () => 1);
    takePrefetchedLoaderCall('used');
    expect(vi.getTimerCount()).toBe(0);
    prefetchLoaderCall('left', () => 2);
    resetLoaderPrefetch();
    expect(vi.getTimerCount()).toBe(0);
});

it('does not publish an expired result before a throttled alarm can run', async () => {
    const keep = vi.fn();
    prefetchLoaderCall('late', () => 1, keep);
    vi.setSystemTime(Date.now() + PREFETCH_TTL_MS + 1);
    await Promise.resolve();
    await Promise.resolve();
    expect(keep).not.toHaveBeenCalled();
});
