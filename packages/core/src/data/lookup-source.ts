import { batch, batchHandler, computed, onDispose, signal } from '../reactivity/signal';
import { createAsyncCell } from '../reactivity/async-operators';
import type { ReadonlySignal } from '../utils/types';

/** Search a bounded page and resolve a single record independently of that page. */
export interface LookupProvider<T, K> {
    key(item: T): K;
    search(query: string, signal: AbortSignal): Promise<readonly T[]>;
    /** Return null for a missing record. Reject for a transport failure. */
    byId(id: K, signal: AbortSignal): Promise<T | null>;
}

export interface LookupSource<T, K> {
    /** Current page, with the selected record available once even outside the page. */
    readonly options: ReadonlySignal<T[]>;
    /** Provider order, without inserting a selection from another page. */
    readonly results: ReadonlySignal<readonly T[]>;
    /** ID being resolved, including a missing or pending ID. */
    readonly id: ReadonlySignal<K | null>;
    readonly selected: ReadonlySignal<T | null>;
    readonly missing: ReadonlySignal<boolean>;
    readonly pending: ReadonlySignal<boolean>;
    readonly error: ReadonlySignal<Error | null>;
    /** Replace the page without losing the selection. Failures are reported through error(). */
    search(query: string): Promise<void>;
    /** Start a suggestion page. The disposer cancels just this page, including its debounce. */
    suggest(query: string, debounce?: number): () => void;
    /** Refresh a selection by ID, or clear it with null. */
    resolve(id: K | null): Promise<void>;
    dispose(): void;
}

// Separate request lifetimes: typing cancels the last search, never a by-ID read.
function channel<T>(initial: T) {
    const cell = createAsyncCell(initial);
    let request: AbortController | undefined;
    function clear() {
        request?.abort();
        request = undefined;
        cell.succeed(initial);
    }
    async function run(load: (signal: AbortSignal) => Promise<T>) {
        const current = new AbortController();
        batch(() => {
            clear();
            request = current;
            cell.start();
        });
        try {
            const result = await load(current.signal);
            if (!current.signal.aborted) cell.succeed(result);
        } catch (error) {
            if (!current.signal.aborted) cell.fail(error);
        } finally {
            if (request === current) request = undefined;
        }
    }
    return { cell, run, clear };
}

/**
 * Create a remote lookup for a select or a custom picker. No request until
 * search or resolve. The latest request of each kind wins. A new selection
 * invalidates the old record immediately, including while its read is pending.
 * Disposed automatically with the owning reactive scope.
 */
export function createLookupSource<T extends object, K extends string | number>(
    provider: LookupProvider<T, K>,
): LookupSource<T, K> {
    const page = channel<readonly T[]>([]);
    const record = channel<T | null>(null);
    const id = signal<K | null>(null);
    let disposed = false;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function resetPage() {
        generation++;
        clearTimeout(timer);
        timer = undefined;
        page.clear();
    }
    function search(query: string) {
        if (disposed) return Promise.resolve();
        generation++;
        clearTimeout(timer);
        timer = undefined;
        return page.run(signal => provider.search(query, signal));
    }
    function suggest(query: string, debounce = 0) {
        const current = ++generation;
        if (!disposed) {
            clearTimeout(timer);
            const load = () => {
                timer = undefined;
                void page.run(signal => provider.search(query, signal));
            };
            if (debounce > 0) {
                batch(() => { page.clear(); page.cell.start(); });
                timer = setTimeout(load, debounce);
            } else load();
        }
        return () => { if (generation === current) resetPage(); };
    }

    const selected = computed(() => record.cell._value() ?? null);
    const missing = computed(() => id() !== null && !record.cell._pending() && !record.cell._error() && !selected());
    const results = computed(() => {
        const rows = page.cell._value() ?? [];
        const key = id();
        return key !== null && !selected() ? rows.filter(row => provider.key(row) !== key) : rows;
    });
    const options = computed(() => {
        const key = id();
        const match = selected();
        const rows = page.cell._value() ?? [];
        if (key === null) return rows.slice();
        const others = rows.filter(row => provider.key(row) !== key);
        if (match) others.unshift(match);
        return others;
    });

    const resolve = batchHandler(async (next: K | null) => {
        if (disposed) return;
        id.set(next);
        if (next === null) return record.clear();
        return record.run(async signal => {
            const found = await provider.byId(next, signal);
            if (found && provider.key(found) !== next) throw new Error('Lookup returned a different ID');
            return found;
        });
    });

    function dispose() {
        disposed = true;
        batch(() => {
            id.set(null);
            resetPage();
            record.clear();
        });
    }
    onDispose(dispose);
    return {
        options, results, id, selected, missing,
        pending: computed(() => page.cell._pending() || record.cell._pending()),
        error: computed(() => record.cell._error() ?? page.cell._error()),
        search, suggest,
        resolve, dispose,
    };
}
