import { afterEach, expect, it, vi } from 'vitest';
import { signal, effect, computed, collectDisposers, onDispose, onCleanup, pushErrorHandler, popErrorHandler } from '../src/reactivity/signal';
import { watch } from '../src/reactivity/watch';
import { switchSignal, concatSignal, exhaustSignal, retrySignal } from '../src/reactivity/async-operators';
import { fromCallback, toAsync } from '../src/reactivity/from-promise';
import { fromEvent } from '../src/reactivity/from-event';
import { createGlobalStore, disposeStore, clearStores } from '../src/reactivity/global-store';

afterEach(() => { clearStores(); vi.useRealTimers(); });

it('notifies derived readers again after a temporary failure', () => {
    const n = signal(0);
    const twice = computed(() => {
        if (n() === 1) throw Error('once');
        return n() * 2;
    });
    const error = vi.fn();
    const seen: number[] = [];
    pushErrorHandler(error);
    const stop = effect(() => { seen.push(twice()); });
    popErrorHandler();
    n.set(1);
    n.set(2);
    stop();
    expect(error).toHaveBeenCalledOnce();
    expect(seen).toEqual([0, 4]);
});

it('detaches an effect which failed on creation', () => {
    const n = signal(0);
    const cleanup = vi.fn();
    const run = vi.fn(() => { n(); onCleanup(cleanup); throw Error('setup'); });
    expect(() => effect(run)).toThrow('setup');
    expect(cleanup).toHaveBeenCalledOnce();
    n.set(1);
    expect(run).toHaveBeenCalledOnce();
});

it('reads a watch getter once, even with once enabled', () => {
    const n = signal(0);
    const read = vi.fn(() => ({ n: n() }));
    const notify = vi.fn();
    watch(read, notify, { once: true });
    expect(read).toHaveBeenCalledOnce();
    expect(notify).not.toHaveBeenCalled();
    n.set(1);
    n.set(2);
    expect(notify).toHaveBeenCalledOnce();
});

it('finishes every teardown even if both an effect and a disposer throw', () => {
    const done = vi.fn();
    const [, release] = collectDisposers(() => {
        effect(() => { onCleanup(() => { throw Error('first'); }); onCleanup(done); });
        onDispose(() => { throw Error('second'); });
        onDispose(done);
    });
    expect(release).toThrow();
    release();
    expect(done).toHaveBeenCalledTimes(2);
});

it('releases effects created during a later run', () => {
    const outer = signal(false);
    const inner = signal(0);
    const seen = vi.fn();
    const [, stop] = collectDisposers(() => effect(() => {
        if (outer()) effect(() => { seen(inner()); });
    }));
    outer.set(true);
    stop();
    inner.set(1);
    expect(seen).toHaveBeenCalledOnce();
});

it('releases external event and callback subscriptions with their owner', () => {
    const done = vi.fn();
    const transform = vi.fn();
    const [source, release] = collectDisposers(() => {
        fromEvent(window, 'custom', { transform });
        return fromCallback(() => done);
    });
    release();
    window.dispatchEvent(new Event('custom'));
    expect(transform).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledOnce();
    source.dispose();
    expect(done).toHaveBeenCalledOnce();
});

it('serves overlapping next calls FIFO and closes pending readers on disposal', async () => {
    const n = signal(0);
    const [stream, release] = collectDisposers(() => toAsync(n));
    const iter = stream[Symbol.asyncIterator]();
    await iter.next();
    const seen: unknown[] = [];
    for (let i = 0; i < 3; i++) void iter.next().then(x => seen.push(x.done ? 'end' : x.value));
    n.set(1);
    n.set(2);
    release();
    await Promise.resolve();
    expect(seen).toEqual([1, 2, 'end']);
});

it.each(['switch', 'concat', 'exhaust', 'retry'])('aborts %s when its owner leaves', async kind => {
    let finish!: (n: number) => void;
    let active!: AbortSignal;
    const fetcher = (_n: number, signal: AbortSignal) => new Promise<number>(resolve => { active = signal; finish = resolve; });
    const [value, release] = collectDisposers(() => {
        const op = kind === 'switch' ? switchSignal : kind === 'concat' ? concatSignal : exhaustSignal;
        return kind === 'retry' ? retrySignal(signal => fetcher(0, signal)) : op(() => 1, fetcher);
    });
    release();
    finish(42);
    await Promise.resolve();
    expect(active.aborted).toBe(true);
    expect(value()).toBeUndefined();
});

it('rejects late switch results even after manual disposal', async () => {
    const value = switchSignal(() => 1, async () => 42);
    value.dispose();
    await Promise.resolve();
    expect(value()).toBeUndefined();
});

it('lets the latest manual retry win', async () => {
    const replies: ((value: number) => void)[] = [];
    const value = retrySignal(() => new Promise<number>(r => replies.push(r)));
    value.retry();
    replies[1](2);
    replies[0](1);
    await Promise.resolve();
    expect(value()).toBe(2);
    value.dispose();
});

it('cancels the persistence timer when a store is released', () => {
    vi.useFakeTimers();
    const id = 'transient-record';
    createGlobalStore(id, () => ({ n: signal(1) }), { persist: 'local' });
    disposeStore(id);
    vi.runAllTimers();
    expect(localStorage.getItem('__pdx_store_' + id)).toBeNull();
});

it('restores persistence after invalid JSON', () => {
    vi.useFakeTimers();
    localStorage.setItem('__pdx_store_broken', '{');
    const store = createGlobalStore('broken', () => ({ n: signal(1) }), { persist: 'local' });
    store.n.set(9);
    vi.runAllTimers();
    expect(localStorage.getItem('__pdx_store_broken')).toBe('{"n":9}');
    localStorage.removeItem('__pdx_store_broken');
});

it('rolls back a failed mount and isolates store cleanup failures', () => {
    const done = vi.fn();
    expect(() => createGlobalStore('s', owner => {
        owner.onMount(() => { throw Error('mount'); });
        return { n: 1 };
    })).toThrow('mount');
    const instance = createGlobalStore('s', owner => {
        owner.onDestroy(() => { throw Error('destroy'); });
        owner.onDestroy(done);
        return { n: 2 };
    });
    expect(instance.n).toBe(2);
    expect(() => disposeStore('s')).toThrow('destroy');
    expect(done).toHaveBeenCalledOnce();
});
