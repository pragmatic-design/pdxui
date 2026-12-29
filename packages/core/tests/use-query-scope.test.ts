// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createCache } from '../src/reactivity/cache';
import { useQuery } from '../src/reactivity/use-query';

it('shares a query inside one SSR request and isolates concurrent requests using the same key', async () => {
    vi.useFakeTimers();
    const left = createCache({ gcInterval: 0 });
    const right = createCache({ gcInterval: 0 });
    const fetchLeft = vi.fn(async () => 'left');
    const fetchRight = vi.fn(async () => 'right');
    const key = 'catalogue:shared';
    const list = useQuery(fetchLeft, { cache: left, key });
    const detail = useQuery(fetchLeft, { cache: left, key });
    const other = useQuery(fetchRight, { cache: right, key });
    try {
        await vi.advanceTimersByTimeAsync(0);
        expect([list.data(), detail.data(), other.data()]).toEqual(['left', 'left', 'right']);
        expect(fetchLeft).toHaveBeenCalledOnce();
        expect(fetchRight).toHaveBeenCalledOnce();
        list.mutate('edited');
        expect(detail.data()).toBe('edited');
        expect(other.data()).toBe('right');
    } finally {
        list.dispose();
        detail.dispose();
        other.dispose();
        left.dispose();
        right.dispose();
        vi.useRealTimers();
    }
});

it('polling checks the flight in the chosen cache and the last reader owns cancellation', async () => {
    vi.useFakeTimers();
    const cache = createCache({ gcInterval: 0 });
    const requests: AbortSignal[] = [];
    const key = 'catalogue:slow';
    const first = useQuery(({ signal }) => {
        requests.push(signal);
        return new Promise<string>(() => {});
    }, { cache, key });
    const second = useQuery(async () => 'replacement', { cache, key, refetchInterval: 10 });
    try {
        await vi.advanceTimersByTimeAsync(30);
        expect(requests).toHaveLength(1);
        first.dispose();
        expect(requests[0].aborted).toBe(false);
        second.dispose();
        expect(requests[0].aborted).toBe(true);
    } finally {
        first.dispose();
        second.dispose();
        cache.dispose();
        vi.useRealTimers();
    }
});
