import { describe, expect, it, vi } from 'vitest';
import { createDataSource, delayTransport, restTransport } from '../src/index';

describe('read cancellation', () => {
    it.each([0, 100])('a new filter invalidates a settled response before its continuation (%i ms)', async debounceMs => {
        vi.useFakeTimers();
        try {
            const signals: AbortSignal[] = [];
            let finish!: () => void;
            const next = new Promise<void>(resolve => { finish = resolve; });
            const source = createDataSource({
                autoLoad: false, debounceMs,
                transport: { async read(_request, signal) {
                    if (signal) signals.push(signal);
                    if (signals.length === 2) await next;
                    return { data: [{ id: signals.length }], total: 1 };
                } },
            });
            const previous = source.refresh();
            source.setFilter([{ field: 'id', operator: 'eq', value: 2 }]);
            await previous;
            expect(source.data()).toEqual([]);
            expect(signals[0].aborted).toBe(true);
            expect(source.isLoading()).toBe(true);
            finish();
            await vi.runAllTimersAsync();
            expect(source.data()).toEqual([{ id: 2 }]);
            expect(source.isLoading()).toBe(false);
            source.dispose();
        } finally {
            vi.useRealTimers();
        }
    });

    it.each([0, 100])('an explicit refresh consumes the pending setter read with %i ms debounce', async debounceMs => {
        vi.useFakeTimers();
        try {
            const read = vi.fn(async () => ({ data: [{ id: 1 }], total: 1 }));
            const source = createDataSource({ transport: { read }, autoLoad: false, debounceMs });
            source.setPage(2);
            await source.refresh();
            await vi.runAllTimersAsync();
            expect(read).toHaveBeenCalledTimes(1);
            expect(source.data()).toEqual([{ id: 1 }]);
            source.dispose();
        } finally {
            vi.useRealTimers();
        }
    });

    it('passes a per-load signal separately from the query and aborts on refresh and disposal', async () => {
        const signals: (AbortSignal | undefined)[] = [];
        const queries: object[] = [];
        const source = createDataSource({
            autoLoad: false,
            transport: { async read(request, signal) {
                queries.push(request);
                signals.push(signal);
                return { data: [{ id: signals.length }], total: 1 };
            } },
        });
        const first = source.refresh();
        const second = source.refresh();
        expect(queries[0]).not.toHaveProperty('signal');
        expect(signals[0]?.aborted).toBe(true);
        expect(signals[1]?.aborted).toBe(false);
        await Promise.all([first, second]);
        expect(source.data()).toEqual([{ id: 2 }]);
        const last = source.refresh();
        source.dispose();
        expect(signals[2]?.aborted).toBe(true);
        await last;
        expect(source.data()).toEqual([{ id: 2 }]);
    });

    it.each([20, 0])('cancels the REST fetch for pageSize %i and stops paging even if fetch ignores cancellation', async pageSize => {
        const signals: (AbortSignal | null | undefined)[] = [];
        const transport = restTransport<{ id: number }>({
            baseUrl: '/rows', allPageSize: 1,
            fetchFn: async (_, init) => {
                signals.push(init?.signal);
                return Response.json({ data: [{ id: 1 }], total: 2 });
            },
        });
        const source = createDataSource({ transport, pageSize, autoLoad: false });
        const pending = source.refresh();
        source.dispose();
        await pending;
        expect(signals).toHaveLength(1);
        expect(signals[0]?.aborted).toBe(true);
        expect(source.error()).toBeNull();
    });

    it('does not send a delayed read after disposal', async () => {
        const read = vi.fn(async () => ({ data: [{ id: 1 }], total: 1 }));
        const transport = delayTransport({ transport: { read }, readDelay: 0 });
        const source = createDataSource({ transport, autoLoad: false });
        const pending = source.refresh();
        source.dispose();
        await pending;
        expect(read).not.toHaveBeenCalled();
    });
});
