// `useQuery`'s polling.
//
// `refetchInterval` is public, documented in `api.md` and in `data.md`, and acted on in three lines
// of `use-query.ts`.
//
// Three lines are small enough to look safe, and each has a way to be wrong that only a clock
// finds: an interval that outlives the component that made it, a tab nobody is looking at being
// polled forever, and a tick arriving while the last one is still in flight.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useQuery } from '../src/reactivity/use-query';
import { collectDisposers } from '../src/reactivity/signal';
import { getDefaultCache } from '../src/reactivity/cache';

const PERIOD = 1_000;

/** A fetcher that counts, and whose promise this test decides when to settle. */
function countingFetcher() {
    const calls: (() => void)[] = [];
    let count = 0;
    const fetcher = (): Promise<number> => {
        count++;
        return new Promise<number>((resolve) => {
            calls.push(() => resolve(count));
        });
    };
    return {
        fetcher,
        get count() { return count; },
        /** Settle every request issued so far. */
        settleAll() { for (const r of calls.splice(0)) r(); },
        get inFlight() { return calls.length; },
    };
}

/** A fetcher that resolves immediately — for the tests that only count ticks. */
function tickCounter() {
    let count = 0;
    return { fetcher: () => { count++; return Promise.resolve(count); }, get count() { return count; } };
}

let keySeq = 0;
const nextKey = (): string => `use-query-interval-${++keySeq}`;

/** Options that leave ONLY the interval in play: focus and reconnect off, no cache reuse. */
function opts(key: string, extra: Record<string, unknown> = {}) {
    return { key, refetchOnFocus: false, refetchOnReconnect: false, staleTime: 0, ...extra };
}

beforeEach(() => {
    vi.useFakeTimers();
    getDefaultCache().clear();
});
afterEach(() => {
    vi.useRealTimers();
});

describe('useQuery: refetchInterval', () => {
    it('does not evict fresh data for a disabled reader on reconnect, focus or polling', async () => {
        const key = nextKey();
        const calls = tickCounter();
        const config = { key, staleTime: 60_000 };
        const first = useQuery(calls.fetcher, config);
        await vi.advanceTimersByTimeAsync(0);
        first.dispose();
        const paused = useQuery(calls.fetcher, { ...config, enabled: () => false, refetchInterval: PERIOD });
        window.dispatchEvent(new Event('online'));
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(PERIOD);
        const next = useQuery(calls.fetcher, config);
        await vi.advanceTimersByTimeAsync(0);
        expect(calls.count).toBe(1);
        expect(next.data()).toBe(1);
        paused.dispose();
        next.dispose();
    });

    it('fires once per period, and the query refetches each time', async () => {
        const f = tickCounter();
        const q = useQuery(f.fetcher, opts(nextKey(), { refetchInterval: PERIOD }));
        await vi.advanceTimersByTimeAsync(0);
        const afterFirstLoad = f.count;
        expect(afterFirstLoad, 'the initial load did not happen').toBe(1);

        await vi.advanceTimersByTimeAsync(PERIOD * 3);
        expect(f.count - afterFirstLoad, 'three periods did not produce three refetches').toBe(3);
        q.dispose();
    });

    it('no option, or zero, schedules nothing at all', async () => {
        const none = tickCounter();
        const zero = tickCounter();
        const a = useQuery(none.fetcher, opts(nextKey()));
        const b = useQuery(zero.fetcher, opts(nextKey(), { refetchInterval: 0 }));
        await vi.advanceTimersByTimeAsync(0);

        await vi.advanceTimersByTimeAsync(PERIOD * 10);
        expect(none.count, 'a query with no interval polled').toBe(1);
        expect(zero.count, 'refetchInterval: 0 polled').toBe(1);
        a.dispose();
        b.dispose();
    });

    it('dispose() clears it: ten periods later, nothing more has been asked for', async () => {
        const f = tickCounter();
        const q = useQuery(f.fetcher, opts(nextKey(), { refetchInterval: PERIOD }));
        await vi.advanceTimersByTimeAsync(PERIOD * 2);
        const atDispose = f.count;
        expect(atDispose, 'the control failed: it was not polling in the first place').toBeGreaterThan(1);

        q.dispose();
        await vi.advanceTimersByTimeAsync(PERIOD * 10);
        expect(f.count, 'the interval survived dispose()').toBe(atDispose);
    });

    // ── The unmount path, which is NOT the dispose path ────────────────────────
    //
    // A component's `body()` — and so its `setup()` — runs inside `collectDisposers`
    // (`component/element.ts:211`), and the disposer it returns is what runs on disconnect. That is
    // the only teardown a component gets for free: nothing calls `useQuery().dispose()` for it. So
    // a query created in a component and never explicitly disposed used to leave a `setInterval`
    // running for the life of the tab — a request every N seconds against a screen that is gone —
    // plus its `visibilitychange` and `online` listeners.
    it('unmounting the scope that created it clears the interval', async () => {
        const f = tickCounter();
        const [, disposeScope] = collectDisposers(() =>
            useQuery(f.fetcher, opts(nextKey(), { refetchInterval: PERIOD })));
        await vi.advanceTimersByTimeAsync(PERIOD * 2);
        const atUnmount = f.count;
        expect(atUnmount, 'the control failed: it was not polling in the first place').toBeGreaterThan(1);

        disposeScope();
        await vi.advanceTimersByTimeAsync(PERIOD * 10);
        expect(f.count, 'the interval outlived the scope that created it').toBe(atUnmount);
    });

    it('the ownership scope also takes the focus and reconnect listeners with it', async () => {
        // Same leak, same fix, different symptom: the two listeners are attached to `document` and
        // `window`, so they outlive the component just as the interval did — and each one refetches
        // a resource whose screen is gone.
        const f = tickCounter();
        const [, disposeScope] = collectDisposers(() =>
            useQuery(f.fetcher, { key: nextKey(), staleTime: 0 }));
        await vi.advanceTimersByTimeAsync(0);
        const atUnmount = f.count;

        disposeScope();
        window.dispatchEvent(new Event('online'));
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'a listener from a disposed query still refetches').toBe(atUnmount);
    });

    // ── The hidden tab ─────────────────────────────────────────────────────────
    //
    // The decision, written down here so it lives in the suite and not in someone's memory: the
    // interval does NOT fire while the tab is hidden, and it does not fire a catch-up round when it
    // comes back either — `refetchOnFocus`, on by default, already does exactly that. It pauses
    // whatever `refetchOnFocus` says (beta spec, data.md, «Polling and refetch on focus /
    // reconnect»; #259): an app that turned the focus refetch off gets its data on the next tick
    // after the tab comes back, not a request every period in a tab nobody looks at.
    //
    // This asserts OUR branch on `document.visibilityState`, not the browser's delivery of it.
    it('does not poll a hidden tab, and resumes when it comes back', async () => {
        const f = tickCounter();
        // NOT `opts()`: that helper turns `refetchOnFocus` off, and the pause is conditional on it
        // — without a focus refetch there would be nothing to catch up on return.
        const q = useQuery(f.fetcher, {
            key: nextKey(), staleTime: 0, refetchOnReconnect: false, refetchInterval: PERIOD,
        });
        await vi.advanceTimersByTimeAsync(PERIOD);
        const whileVisible = f.count;
        expect(whileVisible).toBe(2);

        setVisibility('hidden');
        await vi.advanceTimersByTimeAsync(PERIOD * 5);
        expect(f.count, 'a hidden tab was polled').toBe(whileVisible);

        setVisibility('visible');
        await vi.advanceTimersByTimeAsync(PERIOD);
        expect(f.count, 'polling did not resume when the tab came back').toBe(whileVisible + 1);
        q.dispose();
    });

    it('does not poll a hidden tab when refetchOnFocus is off either, and resumes on return', async () => {
        const f = tickCounter();
        const q = useQuery(f.fetcher, {
            key: nextKey(), staleTime: 0, refetchOnReconnect: false, refetchOnFocus: false,
            refetchInterval: PERIOD,
        });
        await vi.advanceTimersByTimeAsync(0);
        const before = f.count;

        setVisibility('hidden');
        await vi.advanceTimersByTimeAsync(PERIOD * 3);
        expect(f.count, 'a hidden tab was polled because refetchOnFocus is off').toBe(before);
        setVisibility('visible');
        await vi.advanceTimersByTimeAsync(PERIOD);
        expect(f.count, 'polling did not resume when the tab came back').toBe(before + 1);
        q.dispose();
    });

    // ── Focus and reconnect while a request is in flight ───────────────────────
    //
    // The same rule as the polling's skip (beta spec, «Polling and refetch on focus / reconnect»;
    // #259): a trigger never starts a request while one is in flight. A user who switches tab and
    // back during a slow first load would otherwise abort it and start it again.
    it('coming back to the tab during the first load does not start a second request', async () => {
        const f = countingFetcher();
        const q = useQuery(f.fetcher, { key: nextKey(), staleTime: 0, refetchOnReconnect: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the initial load did not start').toBe(1);

        setVisibility('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the focus refetch superseded the load in flight').toBe(1);

        f.settleAll();
        await vi.advanceTimersByTimeAsync(0);
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'control: with nothing in flight, coming back refetches').toBe(2);
        q.dispose();
    });

    it('a query reloading over stale data counts as in flight too', async () => {
        // A source that found stale data in the cache fetches with the state still 'success': a check
        // on the state let a focus refetch supersede the request. The query's own pending() shows it
        // (#141); the triggers ask the cache, which also sees another reader's request.
        const key = nextKey();
        getDefaultCache().set(key, 0, { staleTime: -1 });
        const f = countingFetcher();
        const q = useQuery(f.fetcher, { key, staleTime: 0, refetchOnReconnect: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the reload over stale data did not start').toBe(1);
        expect([q.state(), q.pending(), q.stale()], 'refreshing a stale value').toEqual(['success', true, true]);

        setVisibility('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the focus refetch superseded the reload in flight').toBe(1);
        f.settleAll();
        q.dispose();
    });

    it('going back online during the first load does not start a second request', async () => {
        const f = countingFetcher();
        const q = useQuery(f.fetcher, { key: nextKey(), staleTime: 0, refetchOnFocus: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count).toBe(1);

        window.dispatchEvent(new Event('online'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the reconnect refetch superseded the load in flight').toBe(1);

        f.settleAll();
        await vi.advanceTimersByTimeAsync(0);
        window.dispatchEvent(new Event('online'));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'control: with nothing in flight, reconnecting refetches').toBe(2);
        q.dispose();
    });

    // ── Overlap ────────────────────────────────────────────────────────────────
    //
    // The decision: a tick that arrives while the previous refetch is STILL IN FLIGHT is skipped.
    // "Poll every second" means asking every second, not starting a request every second whatever
    // happened to the last one. Before this, `refetch()` was called on every tick regardless, and
    // each call started a new fetch — at a 1s interval against a 3s endpoint that is a request per
    // second, none of which is ever the one whose result gets used.
    it('skips a tick while a refetch is still in flight', async () => {
        const f = countingFetcher();
        const q = useQuery(f.fetcher, opts(nextKey(), { refetchInterval: PERIOD }));
        await vi.advanceTimersByTimeAsync(0);
        expect(f.count, 'the initial load did not start').toBe(1);
        f.settleAll();
        await vi.advanceTimersByTimeAsync(0);

        // One tick starts a refetch and nothing settles it.
        await vi.advanceTimersByTimeAsync(PERIOD);
        expect(f.count).toBe(2);

        // Four more ticks pass with that refetch still open.
        await vi.advanceTimersByTimeAsync(PERIOD * 4);
        expect(f.count, 'a tick started a second request while one was in flight').toBe(2);
        expect(f.inFlight, 'requests are stacking').toBe(1);

        // It settles; the next tick polls again.
        f.settleAll();
        await vi.advanceTimersByTimeAsync(PERIOD);
        expect(f.count, 'polling did not resume after the in-flight request settled').toBe(3);
        q.dispose();
    });
});

/** happy-dom does not let `visibilityState` be assigned; the getter is what our branch reads. */
function setVisibility(value: 'visible' | 'hidden'): void {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
}

it('shares browser subscriptions across 100 readers and releases the last one', async () => {
    const watch = vi.spyOn(window, 'addEventListener');
    const unwatch = vi.spyOn(window, 'removeEventListener');
    const visibility = vi.spyOn(document, 'addEventListener');
    const hide = vi.spyOn(document, 'removeEventListener');
    const key = nextKey();
    const shared = countingFetcher();
    const readers = Array.from({ length: 100 }, () => useQuery(shared.fetcher, { key }));
    try {
        expect(watch.mock.calls.filter(([name]) => name === 'online')).toHaveLength(1);
        expect(visibility.mock.calls.filter(([name]) => name === 'visibilitychange')).toHaveLength(1);
        window.dispatchEvent(new Event('online'));
        expect(shared.count).toBe(1);
        readers[0].dispose();
        expect(unwatch.mock.calls.filter(([name]) => name === 'online')).toHaveLength(0);
    } finally {
        readers.forEach(q => q.dispose());
        shared.settleAll();
        const online = unwatch.mock.calls.filter(([name]) => name === 'online').length;
        const hidden = hide.mock.calls.filter(([name]) => name === 'visibilitychange').length;
        watch.mockRestore(); unwatch.mockRestore(); visibility.mockRestore(); hide.mockRestore();
        expect([online, hidden]).toEqual([1, 1]);
    }
});
