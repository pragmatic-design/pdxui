import { expect, it, vi } from 'vitest';
import { mutation } from '../src/reactivity/mutation';
import { createCache } from '../src/reactivity/cache';

it.each(['onSuccess', 'onError', 'onSettled'])('settles the queue after %s throws', async callback => {
    const calls: number[] = [];
    const action = mutation({
        fn: async (value: number) => {
            calls.push(value);
            if (value === 1 && callback === 'onError') throw Error('transport');
            return value;
        },
        [callback]: () => { throw Error('observer'); },
    });
    const first = action.execute(1).catch(e => e.message);
    const second = action.execute(2);
    await Promise.resolve();
    expect(calls).toEqual([1, 2]);
    expect(await first).toBe(callback === 'onError' ? 'transport' : 1);
    expect(await second).toBe(2);
    expect(action.pending()).toBe(false);
});

it('does not publish a late success after cancellation', async () => {
    const onSuccess = vi.fn();
    const action = mutation({ fn: async () => 1, onSuccess });
    const result = action.execute(undefined);
    action.cancel();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(action.state()).toBe('idle');
});

it('keeps metadata and another action’s result through rollback', async () => {
    const cache = createCache({ gcInterval: 0 });
    cache.set('cart', 10, { staleTime: 123000, tags: ['cart-tag'] });
    const original = cache.get('cart')!;
    const optimistic = { key: 'cart', update: (v: unknown, n: number) => Number(v) + n };
    let fail!: (e: Error) => void;
    const a = mutation({ cache, optimistic, fn: () => new Promise<number>((_, reject) => { fail = reject; }) });
    const b = mutation({ cache, optimistic, fn: async () => 12 });
    const pending = a.execute(1).catch(e => e.message);
    await b.execute(2);
    expect(cache.get('cart')!.data).toBe(13);
    fail(Error('A'));
    await pending;
    expect(cache.get('cart')).toMatchObject({ data: 12, tags: ['cart-tag'], staleAt: original.staleAt });
    expect(cache.invalidate(['cart-tag'])).toBe(1);
});

it('does not roll back a subsequent external write', async () => {
    const cache = createCache({ gcInterval: 0 });
    cache.set('cart', 10);
    const a = mutation({ cache, optimistic: { key: 'cart', update: () => 11 }, fn: async () => { throw Error('fail'); } });
    const pending = a.execute(undefined).catch(e => e.message);
    cache.set('cart', 42);
    await pending;
    expect(cache.get('cart')!.data).toBe(42);
});
