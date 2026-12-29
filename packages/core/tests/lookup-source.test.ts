import { expect, it, vi } from 'vitest';
import { createLookupSource } from '../src/data/lookup-source';

interface Customer { id: number; name: string }
const ada = { id: 0, name: 'Ada' };
const lin = { id: 2, name: 'Lin' };
const key = (entry: Customer) => entry.id;
const provider = {
    key,
    search: async () => [lin],
    byId: async (id: number) => id === 0 ? ada : null,
};

it('keeps a selected zero ID outside the current page without duplicating it', async () => {
    const source = createLookupSource(provider);
    await source.resolve(0);
    await source.search('Lin');
    expect(source.selected()).toBe(ada);
    expect(source.options()).toEqual([ada, lin]);
    await source.resolve(null);
    expect(source.options()).toEqual([lin]);
    expect(source.missing()).toBe(false);
    source.dispose();
});

it('a deleted selection is absent even if a stale page still contains it', async () => {
    let found = true;
    const source = createLookupSource({
        ...provider, search: async () => [ada, lin], byId: async () => found ? ada : null,
    });
    await source.search('');
    await source.resolve(0);
    expect(source.options()).toEqual([ada, lin]);
    found = false;
    await source.resolve(0);
    expect(source.missing()).toBe(true);
    expect(source.selected()).toBeNull();
    expect(source.options()).toEqual([lin]);
    expect(source.error()).toBeNull();
    source.dispose();
});

it('newer requests win independently even if the previous transports ignore cancellation', async () => {
    const signals: AbortSignal[] = [];
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const source = createLookupSource({
        key,
        search: async (query, signal) => {
            signals.push(signal);
            if (query === 'a') await gate;
            return query === 'a' ? [ada] : [lin];
        },
        byId: async (id: number, signal) => {
            signals.push(signal);
            if (id === 0) await gate;
            return id === 0 ? ada : lin;
        },
    });
    const first = source.search('a');
    const old = source.resolve(0);
    expect(source.pending()).toBe(true);
    await source.search('l');
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
    await source.resolve(2);
    expect(signals[1].aborted).toBe(true);
    release();
    await Promise.all([first, old]);
    expect(source.options()).toEqual([lin]);
    expect(source.selected()).toBe(lin);
    expect(source.pending()).toBe(false);
    source.dispose();
});

it('distinguishes a retryable failure from deletion and rejects the wrong identifier', async () => {
    const source = createLookupSource({
        ...provider, byId: async id => { if (id === 3) throw new Error('offline'); return ada; },
    });
    await source.resolve(3);
    expect(source.missing()).toBe(false);
    expect(source.error()?.message).toBe('offline');
    await source.resolve(2);
    expect(source.error()).toBeInstanceOf(Error);
    expect(source.selected()).toBeNull();
    await source.resolve(0);
    expect(source.error()).toBeNull();
    expect(source.selected()).toBe(ada);
    source.dispose();
});

it('is lazy and aborts both requests when the owner leaves', async () => {
    const aborted = vi.fn();
    const wait = (_: unknown, signal: AbortSignal) => new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => { aborted(); reject(signal.reason); });
    });
    const search = vi.fn(wait);
    const source = createLookupSource({ key, search, byId: wait });
    expect(search).not.toHaveBeenCalled();
    const pending = [source.resolve(1), source.search('x')];
    source.dispose();
    await Promise.all(pending);
    expect(aborted).toHaveBeenCalledTimes(2);
    expect(source.error()).toBeNull();
    expect(source.pending()).toBe(false);
});

it('preserves search rank without pinning a selection that does not match', async () => {
    const source = createLookupSource({ ...provider, search: async q => q ? [lin] : [lin, ada] });
    await source.resolve(0);
    await source.search('');
    expect(source.results()).toEqual([lin, ada]);
    expect(source.options()).toEqual([ada, lin]);
    await source.search('2');
    expect(source.results()).toEqual([lin]);
    expect(source.selected()).toBe(ada);
    source.dispose();
});

it('cancels a superseded page immediately, including while its replacement is debounced', async () => {
    vi.useFakeTimers();
    const search = vi.fn(async (_query: string, signal: AbortSignal) =>
        new Promise<Customer[]>(resolve => signal.addEventListener('abort', () => resolve([lin]))));
    const source = createLookupSource({ ...provider, search });
    try {
        const first = source.suggest('old', 0);
        const second = source.suggest('next', 200);
        expect(search.mock.calls[0][1].aborted).toBe(true);
        first();
        expect(source.pending()).toBe(true);
        await vi.advanceTimersByTimeAsync(200);
        expect(search).toHaveBeenCalledTimes(2);
        expect(source.results()).toEqual([]);
        second();
        expect(search.mock.calls[1][1].aborted).toBe(true);
        expect(source.pending()).toBe(false);
        source.suggest('unmounted', 200);
        source.dispose();
        await vi.runAllTimersAsync();
        expect(search).toHaveBeenCalledTimes(2);
    } finally {
        source.dispose();
        vi.useRealTimers();
    }
});
