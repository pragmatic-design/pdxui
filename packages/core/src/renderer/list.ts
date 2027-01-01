// Keyed list reconciliation — renders a reactive list of items.
// Uses LIS (Longest Increasing Subsequence) to minimize DOM mutations.
// Supports FLIP move animations via TransitionOptions.move.

import { effect, collectDisposers, drainOwned, onDispose, signal, untracked } from '../reactivity/signal';
import type { Signal } from '../utils/types';
import { listAnimation, type ListAnimation } from './list-animation';
import { moveListNode, placePartNode, placePartNodes } from './part-nodes';
import { trackReconcile, isReconcileTrackingEnabled } from '../debug/inspector';
import { DEV } from '../utils/env';
import { isDeferring, deferredBlock } from './deferred-block';
import type { TransitionOptions } from './helpers';
import { appendInSlices, LIST_SLICE_THRESHOLD, LIST_FIRST_SLICE } from './list-slices';
import type { ListEmpty } from './list-empty';
import { blockDocument } from '../utils/block-document';

export { LIST_SLICE_THRESHOLD };

let _warnedStableKeyMutation = false;

export interface MappedItem<T> {
    key: unknown;
    item: T;
    nodes: Node[];
    dispose: (() => void) | null;
    /** Row mode only: the signals behind the getters the row was rendered with. */
    row?: RowSignals<T>;
    /** A static or value row (list-static.ts): the item its getter answers, and its effects. */
    cell?: RowCell<T>;
}

/** A static or value row's item (list-static.ts), and the effects a new item runs again — null when none can. */
export interface RowCell<T> { item: T; runs: (() => void)[] | null }

export interface RowSignals<T> { item: Signal<T>; index: RowIndex }

/** A row's `index()` getter, and how the reconciler moves it. */
export interface RowIndex {
    (): number;
    set(index: number): void;
}

/**
 * A row's position, as a signal only once something reads it (#1204). Most rows never read their
 * index — js-framework-benchmark's do not — and a signal is a Set and five closures, 1,000 times in its
 * memory case. Until the first read the position is a number the reconciler overwrites; the first read
 * makes the signal from it, and from then on a move notifies whoever reads it, as before.
 */
export function rowIndex(initial: number): RowIndex {
    let position = initial;
    let tracked: Signal<number> | null = null;
    const read = (() => (tracked ??= signal(position))()) as RowIndex;
    read.set = (index: number) => {
        position = index;
        tracked?.set(index);
    };
    return read;
}

/**
 * How a row is rendered. `value` hands it the item — what hand-written `each()` code expects.
 * `getters` hands it `item()` and `index()`, backed by per-row signals the reconciler updates
 * when it reuses the row: what `@for` compiles to.
 */
export type RowRenderer<T> =
    | { mode: 'value'; render: (item: T, index: number) => Node }
    | {
        mode: 'getters'; render: (item: () => T, index: () => number) => Node;
        /**
         * Static rows (#1233, list-static.ts): how a row with no item signal is built, and built again
         * when its kept key has a new item. Only the renderer `eachStatic` makes carries it, so a list of
         * reactive rows does not bring that code into a bundle. The server and hydration read the rows
         * as getter rows.
         */
        static?: StaticRows<T>;
    };

/** How a static or value row is built, updated for a new item, or built again in its place (list-static.ts). */
export interface StaticRows<T> {
    build(item: T, i: number): [Node, (() => void) | undefined, RowCell<T>];
    /** A value row given its new item in place; false when the row cannot be, and is built again. */
    update(m: MappedItem<T>, item: T): boolean;
    rebuild(m: MappedItem<T>, item: T, i: number): MappedItem<T>;
}

/** Transitions a list runs, with the animation that runs them (#1246): what the reconciler is given. */
type Animated = TransitionOptions & { animate: ListAnimation };

/**
 * The options of a hand-written `repeat()` / `repeatRows()`: its transitions run with
 * `listAnimation`, given here. What the compiler emits names the animation itself, and goes through
 * `mountList`, so a list with no transition brings no animation code into a bundle.
 *
 * The same for its slices: `slices` as a boolean, or left out, becomes the slicer here. `sliced` is
 * what a list that leaves it out does.
 */
function handWritten(options: RepeatOptions | undefined, sliced: boolean): RepeatOptions | undefined {
    const t = options?.transitions;
    const animated = t && !t.animate ? { ...options, transitions: { ...t, animate: listAnimation } } : options;
    return (options?.slices ?? sliced) === true ? { ...animated, slices: appendInSlices } : animated;
}

/**
 * What renders a large append in slices: `appendInSlices` (list-slices.ts). A list is given it, as it
 * is given its animation: a bundle whose lists all render in one pass carries no slicing code. It
 * creates rows `from` … `to - 1` in slices, before `endMarker`, and returns the controller that stops it.
 */
export type ListSlicer = <R extends { nodes: Node[]; dispose?: (() => void) | null }>(
    rows: R[], from: number, to: number, create: (index: number) => R, endMarker: Comment, onDone: () => void,
) => AbortController;

/** Options for repeat rendering. */
export interface RepeatOptions {
    transitions?: TransitionOptions;
    /**
     * Render a large append in slices (#242). To `repeat()` and `repeatRows()`, a boolean: left out, a
     * list of row getters slices and a list of values does not, because a hand-written `repeat()`'s
     * caller may read the DOM right after. What the compiler emits gives the slicer itself,
     * `appendInSlices`, or nothing for a `@for … @sync`: every row in the task that wrote the list.
     */
    slices?: boolean | ListSlicer;
    /**
     * `@empty` (#1233, list-empty.ts): shown between the list's markers while it has no row, removed
     * and disposed when the first row comes.
     */
    empty?: ListEmpty;
    /**
     * Given, once, how to read the list's rows as they are now: what follows a selection across them
     * (row-selection.ts). Called in the list's scope, where an `onDispose` ends with the list.
     */
    rows?: (rows: () => readonly MappedItem<unknown>[]) => void;
}

/**
 * Renders a reactive list with keyed reconciliation.
 *
 * @param items - Signal or function returning the array
 * @param keyFn - Extracts a unique key from each item
 * @param renderFn - Creates DOM for a single item
 * @param options - Transition options (enter, exit, move)
 * @returns A DocumentFragment with a start/end marker; updates automatically
 */
export function repeat<T>(
    items: (() => T[]),
    keyFn: (item: T, index: number) => unknown,
    renderFn: (item: T, index: number) => Node,
    options?: RepeatOptions
): DocumentFragment {
    return mountList(items, keyFn, { mode: 'value', render: renderFn }, handWritten(options, false));
}

/**
 * {@link repeat}, with rows that see their CURRENT item: `renderFn` receives `item()` and
 * `index()` instead of values. A row reused for the same key with a new object — an immutable
 * update — has its getters moved to the new object and position, so its bindings re-run and its DOM
 * stays the same node. What `@for` compiles to, through `eachRow`.
 */
export function repeatRows<T>(
    items: (() => T[]),
    keyFn: (item: T, index: number) => unknown,
    renderFn: (item: () => T, index: () => number) => Node,
    options?: RepeatOptions
): DocumentFragment {
    return mountList(items, keyFn, { mode: 'getters', render: renderFn }, handWritten(options, true));
}

export function mountList<T>(
    items: (() => T[]),
    keyFn: (item: T, index: number) => unknown,
    renderer: RowRenderer<T>,
    options?: RepeatOptions
): DocumentFragment {
    // Rendered to a string or hydrating (#160): the call, for the code that writes the block.
    if (isDeferring()) return deferredBlock((v) => v.list(items, keyFn, renderer, options));
    const frag = blockDocument().createDocumentFragment();
    const startMarker = blockDocument().createComment('repeat-start');
    const endMarker = blockDocument().createComment('repeat-end');
    frag.appendChild(startMarker);
    frag.appendChild(endMarker);
    followList(startMarker, endMarker, items, keyFn, renderer, options, null);
    return frag;
}

/**
 * Keep the list's rows between its markers, reconciled by key. `adopted`: the rows already there,
 * hydrated, or null when none is rendered yet. A hydrated `@empty` is in its ListEmpty.
 */
export function followList<T>(
    startMarker: Comment,
    endMarker: Comment,
    items: (() => T[]),
    keyFn: (item: T, index: number) => unknown,
    renderer: RowRenderer<T>,
    options: RepeatOptions | undefined,
    adopted: MappedItem<T>[] | null,
): void {
    let mapped = adopted ?? [];
    const empty = options?.empty;
    // Transitions run with the animation the options give (#1246): given none, the list renders
    // without them, and development says so.
    const transitions: Animated | undefined = options?.transitions?.animate ? options.transitions as Animated : undefined;
    if (DEV && options?.transitions && !transitions) {
        console.warn('[pdx] A keyed list was given transitions and no animation to run them with, so it renders without them: pass animate: listAnimation, or render it with repeat() or each(), which give it.');
    }
    // A static row with a new item is built again (#1233): only a static list's renderer says how.
    const statics = renderer.mode === 'getters' ? renderer.static : undefined;
    // The slices of a large append still to run (#242); `mapped` holds only the rows made so far.
    let pending: AbortController | null = null;
    // Only a list given a slicer slices: what `@for` compiles to, and a hand-written repeatRows(). A
    // hand-written repeat()'s caller may read the DOM at once, and a `@for … @sync` asked for no slices.
    const slicer = options?.slices;
    const slice: SliceRest<T> | undefined = typeof slicer === 'function'
        ? (rows, from, to, create) => {
            pending = slicer(rows, from, to, create, endMarker, () => { pending = null; });
        }
        : undefined;

    effect(() => {
        const list = items();
        // An identity guard (list === prevItems) would not see IN PLACE
        // mutations (a push on an array inside $store: the same reference, the effect re-run
        // by the 'length' bump but the reconciliation skipped → a stale UI). We compare
        // the KEYS: if they are identical, updating the contents goes through the per-item
        // bindings; if they differ, we reconcile.
        const n = list.length;
        if (empty && n === 0) {
            // Nothing to show: the rows go, as a reconciliation to none removes them, and `@empty` comes.
            if (mapped.length > 0 || pending) {
                pending?.abort();
                pending = null;
                mapped = reconcile(list, [], renderer, mapped, startMarker, endMarker, transitions, slice);
            }
            empty.show(endMarker);
            return;
        }
        // Each row already owns its key. A same-order update needs no separate key array.
        // Pending slices always reconcile from the rows actually built so far.
        let keys: unknown[] | undefined = n > 0 && n === mapped.length && !pending ? undefined : new Array(n);
        // Record replacements during the mandatory key scan. Never publish a
        // partial patch: a later key change sends the whole list to reconcile.
        let changed: number[] | undefined;
        for (let i = 0; i < n; i++) {
            const item = list[i];
            const key = keyFn(item, i);
            if (!keys) {
                if (key === mapped[i].key) {
                    if (item !== mapped[i].item && renderer.mode === 'getters') (changed ??= []).push(i);
                    continue;
                }
                keys = new Array(n);
                for (let j = 0; j < i; j++) keys[j] = mapped[j].key;
            }
            keys[i] = key;
        }
        empty?.hide();
        if (!keys) {
            if (renderer.mode === 'getters') {
                // Same keys, same positions: only the objects may have been replaced. Move each
                // reused row's getter to its new object; its bindings re-run, its DOM stays. A value
                // row is updated in its cell; a static row cannot update: it is built again in its place.
                if (!changed) return;
                for (const i of changed) {
                    const m = mapped[i];
                    const item = list[i];
                    if (statics) { if (!statics.update(m, item)) mapped[i] = statics.rebuild(m, item, i); }
                    else { m.item = item; m.row?.item.setRaw(item); }
                }
            } else {
                // Keys are identical → the item DOM is reused and its bindings only update
                // if the item itself is reactive ($store / signals). With an immutable update
                // (rows.map(r => r.id === x ? {...r} : r)) the reference changed but the key
                // did not, so a plain `${item.name}` closure keeps the old value. Warn once so
                // this contract is visible instead of silently showing stale data.
                if (DEV && !_warnedStableKeyMutation) {
                    for (let i = 0; i < n; i++) {
                        if (mapped[i] && list[i] !== mapped[i].item) {
                            _warnedStableKeyMutation = true;
                            console.warn(
                                '[pdx] repeat()/each(): an item was replaced with a new object but its key is unchanged, ' +
                                'so its DOM will NOT update. Either mutate the existing item reactively (a $store item / signals), ' +
                                'or give changed items a new key.',
                            );
                            break;
                        }
                    }
                }
            }
            return;
        }
        // A newer list replaces the slices still pending: it reconciles from the rows made so far,
        // and the ones never made are simply new rows of this pass.
        pending?.abort();
        pending = null;
        mapped = reconcile(list, keys, renderer, mapped, startMarker, endMarker, transitions, slice);
    });

    options?.rows?.(() => mapped as MappedItem<unknown>[]);

    // Teardown: dispose every surviving item's effects when the enclosing scope
    // is torn down. Removed items are disposed during reconcile; this covers the
    // items still present at unmount. Runs only on scope teardown, not per re-run.
    onDispose(() => {
        pending?.abort();
        pending = null;
        try { drainOwned(mapped, releaseRow); }
        finally { empty?.dispose(); }
    });
}

/**
 * LIS-based reconciliation. Minimizes DOM operations by finding items
 * that are already in correct relative order (LIS) and only moving the rest.
 */
let reconcileCounter = 0;

/**
 * Render one row in its own ownership scope, so its effects can be disposed when the row is removed.
 * The scope is detached: NOT owned by the list's driver effect, so surviving rows are never disposed
 * when the driver re-runs.
 */
export function createRow<T>(renderer: RowRenderer<T>, key: unknown, item: T, i: number): MappedItem<T> {
    let row: RowSignals<T> | undefined;
    let node: Node;
    let dispose: (() => void) | undefined;
    let cell: RowCell<T> | undefined;
    if (renderer.mode === 'getters' && renderer.static) {
        // A static or value row (#1233, #1237, list-static.ts): no item signal, no scope unless it registers one.
        [node, dispose, cell] = renderer.static.build(item, i);
    } else if (renderer.mode === 'getters') {
        const r: RowSignals<T> = { item: signal(item), index: rowIndex(i) };
        row = r;
        // Untracked: reading item() while the row is built must not subscribe the LIST
        // driver to the row's own signal.
        [node, dispose] = collectDisposers(() => untracked(() => renderer.render(r.item, r.index)));
    } else {
        [node, dispose] = collectDisposers(() => renderer.render(item, i));
    }
    // Snapshot the siblings before insertion empties the fragment. Reading childNodes
    // would create a live NodeList and its iterator for every row.
    const nodes = node instanceof DocumentFragment ? nodesBetween(node.firstChild) : [node];
    // Data repetition, marked for `__PDX_DEVTOOLS__.outline()` (#271): a row's elements are items
    // of a list, which the outline may summarise — controls that merely share a role are not.
    // Development only: a production row carries no marker.
    if (DEV) for (const n of nodes) if (n.nodeType === 1) (n as Element).setAttribute('data-pdx-item', '');
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    // A row whose root is a block (`@for (…) { @if (…) {…} }`) starts and ends with the block's
    // markers, and its branch changes between them after the row is built (#1736): the row answers its
    // nodes from the live range, so removing or moving it takes the branch it shows now. A row whose
    // root is an element keeps the array it was built with.
    if (nodes.length > 1 && first.nodeType === 8 && last.nodeType === 8) {
        return { key, item, get nodes() { return nodesBetween(first, last); }, dispose: dispose ?? null, row, cell };
    }
    return { key, item, nodes, dispose: dispose ?? null, row, cell };
}

/** Siblings from `first` through `last` inclusive, or the rest of the fragment. */
function nodesBetween(first: Node | null, last?: Node): Node[] {
    const out: Node[] = [];
    for (let n: Node | null = first; n; n = n.nextSibling) {
        out.push(n);
        if (n === last) break;
    }
    return out;
}

/**
 * Remove everything between the list's two markers in one operation (#118). When the markers are their
 * parent's first and last child — a `@for` alone in its `<tbody>` — the parent is emptied and the
 * markers put back; otherwise one Range removes what lies between them.
 */
function clearBetween(parent: Node, startMarker: Comment, endMarker: Comment): void {
    if (parent.firstChild === startMarker && parent.lastChild === endMarker) {
        parent.textContent = '';
        parent.appendChild(startMarker);
        parent.appendChild(endMarker);
        return;
    }
    const range = (parent.ownerDocument ?? document).createRange();
    range.setStartAfter(startMarker);
    range.setEndBefore(endMarker);
    range.deleteContents();
}

function releaseRow<T>(row: MappedItem<T>): void { row.dispose?.(); }

function clearRows<T>(rows: MappedItem<T>[], parent: Node, start: Comment, end: Comment): void {
    try { drainOwned(rows, releaseRow); }
    finally { clearBetween(parent, start, end); }
}

/** Hands the rows past the first slice of a large append to the slicer (#242). */
type SliceRest<T> = (rows: MappedItem<T>[], from: number, to: number, create: (index: number) => MappedItem<T>) => void;

function reconcile<T>(
    newItems: T[],
    newKeys: unknown[],
    renderer: RowRenderer<T>,
    oldMapped: MappedItem<T>[],
    startMarker: Comment,
    endMarker: Comment,
    transitions?: Animated,
    slice?: SliceRest<T>
): MappedItem<T>[] {
    // Telemetry only when tracking is on — it avoids 2× performance.now()
    // + a filter and allocations for every reconciliation in production. Level 2, development only
    // (#1246): behind DEV, a production bundle carries none of the inspector.
    const trackingOn = DEV && isReconcileTrackingEnabled();
    const reconcileStart = trackingOn ? performance.now() : 0;
    // A static row whose kept key has a new item is built again (#1233, list-static.ts).
    const statics = renderer.mode === 'getters' ? renderer.static : undefined;
    const parent = endMarker.parentNode;
    if (!parent) return oldMapped;

    // Pre-allocate with known sizes to reduce allocation overhead
    const newLen = newItems.length;
    const oldLen = oldMapped.length;

    // Warn on duplicate keys (dev aid — duplicate keys cause reconciliation bugs)
    if (DEV) {
        const seen = new Map<unknown, number>();
        for (let i = 0; i < newLen; i++) {
            if (seen.has(newKeys[i])) {
                console.warn(`[pdx] Duplicate key "${String(newKeys[i])}" in @for list at indices ${seen.get(newKeys[i])} and ${i}. This may cause rendering bugs. Ensure track expression returns unique values.`);
                break;
            }
            seen.set(newKeys[i], i);
        }
    }

    // Fast path: CLEAR (#118). Every row goes, so every scope is disposed and the nodes are removed in
    // one operation — not one by one. Not with an exit transition: each row then leaves on its own.
    if (newLen === 0 && oldLen > 0 && !transitions?.exit && startMarker.parentNode === parent) {
        clearRows(oldMapped, parent, startMarker, endMarker);
        if (DEV && trackingOn) trackReconcile({ listId: `list-${reconcileCounter++}`, oldCount: oldLen, newCount: 0, reused: 0, added: 0, removed: oldLen, moved: 0, lisLength: 0, durationMs: Math.round((performance.now() - reconcileStart) * 100) / 100 });
        return [];
    }

    // Fast path: APPEND (#118) — the old keys are the new list's prefix, an empty list included. The
    // rows kept are told their (possibly new) objects; only the new rows are created, and inserted in
    // ONE operation. No map, no LIS. Not with a move transition, which wants the general path's FLIP.
    if (newLen > oldLen && !transitions?.move) {
        let prefix = true;
        for (let i = 0; i < oldLen; i++) { if (oldMapped[i].key !== newKeys[i]) { prefix = false; break; } }
        if (prefix) {
            const result = oldMapped.slice();
            for (let i = 0; i < oldLen; i++) {
                const kept = result[i];
                if (kept.item === newItems[i]) continue;
                if (statics) { if (!statics.update(kept, newItems[i])) result[i] = statics.rebuild(kept, newItems[i], i); }
                else { kept.item = newItems[i]; kept.row?.item.setRaw(newItems[i]); }
            }
            // More new rows than one task should make (#242): a first slice now, the rest in slices
            // that yield to input. Not under a transition, whose timing is its own.
            const sliced = !!slice && !transitions?.enter && !transitions?.exit
                && newLen - oldLen > LIST_SLICE_THRESHOLD;
            const firstEnd = sliced ? oldLen + LIST_FIRST_SLICE : newLen;
            const added: Node[] = [];
            try {
                for (let i = oldLen; i < firstEnd; i++) {
                    const row = createRow(renderer, newKeys[i], newItems[i], i);
                    result.push(row);
                    // By index: an iterator over a row's one node was an object a row.
                    const nodes = row.nodes;
                    for (let j = 0; j < nodes.length; j++) added.push(nodes[j]);
                }
            } catch (error) {
                // Nothing in the suffix has reached the DOM or the owning list yet.
                try { drainOwned(result, releaseRow, oldLen); }
                catch (cleanup) { throw new AggregateError([error, cleanup], 'Row setup and cleanup failed', { cause: cleanup }); }
                throw error;
            }
            placePartNodes(parent, added, endMarker);
            if (firstEnd < newLen) slice!(result, firstEnd, newLen, (i) => createRow(renderer, newKeys[i], newItems[i], i));
            if (transitions?.enter) {
                const stagger = transitions.stagger ?? 0;
                for (let i = oldLen; i < newLen; i++) {
                    for (const n of result[i].nodes) void transitions.animate.enterRow(n, transitions.enter, stagger * (i - oldLen));
                }
            }
            if (DEV && trackingOn) trackReconcile({ listId: `list-${reconcileCounter++}`, oldCount: oldLen, newCount: newLen, reused: oldLen, added: newLen - oldLen, removed: 0, moved: 0, lisLength: oldLen, durationMs: Math.round((performance.now() - reconcileStart) * 100) / 100 });
            return result;
        }
    }

    // Reserve untouched rows in place. Only changed or displaced rows need a key lookup,
    // a signal write or disposal. Check the key too: the same object can change its key.
    const newMapped: MappedItem<T>[] = new Array(newLen);
    const oldMap = new Map<unknown, number>();
    for (let i = 0; i < oldLen; i++) {
        const old = oldMapped[i];
        if (i < newLen && old.key === newKeys[i] && old.item === newItems[i]) newMapped[i] = old;
        else oldMap.set(old.key, i);
    }

    // Fast path: REPLACE (#242) — no old row is kept, so this is a clear followed by an append: the old
    // rows leave in one operation and the new ones arrive in one, where the general path removes and
    // places them row by row. Whatever the size and whether or not the list slices: the append decides
    // that for itself. Not under a transition, whose timing is its own.
    if (oldLen > 0 && oldMap.size === oldLen && !transitions?.enter && !transitions?.exit
        && !transitions?.move && startMarker.parentNode === parent) {
        let shared = false;
        for (let i = 0; i < newLen; i++) { if (oldMap.has(newKeys[i])) { shared = true; break; } }
        if (!shared) {
            clearRows(oldMapped, parent, startMarker, endMarker);
            return reconcile(newItems, newKeys, renderer, [], startMarker, endMarker, transitions, slice);
        }
    }

    // FLIP: record old positions before mutation — only when a move transition will use them.
    const oldPositions = transitions?.move ? transitions.animate.recordPositions(oldMapped.flatMap(m => m.nodes)) : null;

    const lisPositions: number[] = new Array(newLen);

    // Build new mapped items (reuse or create) + collect old positions for LIS
    for (let i = 0; i < newLen; i++) {
        if (newMapped[i]) {
            lisPositions[i] = i;
            continue;
        }
        const key = newKeys[i];
        const index = oldMap.get(key);
        const existing = index === undefined ? undefined : oldMapped[index];

        // A replaced static row that cannot update stays in oldMap for disposal.
        if (existing && (!statics || existing.item === newItems[i] || statics.update(existing, newItems[i]))) {
            // Reuse the old node for THIS key, then remove it from oldMap so a
            // DUPLICATE key later in newItems can't reuse the same MappedItem
            // (which would alias one DOM node to two list slots → corruption).
            // The duplicate falls into the else branch and gets a fresh node.
            existing.item = newItems[i];
            // Row mode: the reused row now stands for this object at this position.
            existing.row?.item.setRaw(newItems[i]);
            existing.row?.index.set(i);
            newMapped[i] = existing;
            oldMap.delete(key);
            lisPositions[i] = index!;
        } else {
            // A new row, in its own ownership scope (createRow); disposed on removal and on teardown.
            newMapped[i] = createRow(renderer, key, newItems[i], i);
            lisPositions[i] = -1; // New item, not in old list
        }
    }

    // Remove items no longer in list (with exit transition). `@mode` orders exits and enters (#207):
    // 'out-in' holds the arriving rows until the leaving ones are gone, 'in-out' keeps the leaving
    // rows until the arriving ones have entered.
    const mode = transitions?.mode ?? 'simultaneous';
    const arriving = !!transitions?.enter && lisPositions.some((p) => p === -1);
    const leavingNodes: Node[] = [];
    for (const index of oldMap.values()) {
        const old = oldMapped[index];
        if (transitions?.exit) {
            // The row is disposed now, even when in-out delays its visual exit.
            // Undo can insert the same key before this old node leaves the DOM.
            for (const n of old.nodes) {
                if (n instanceof Element) n.setAttribute('inert', '');
                leavingNodes.push(n);
            }
        } else for (const n of old.nodes) n.parentNode?.removeChild(n);
        old.dispose?.();
    }
    const runExits = (): Promise<unknown> => Promise.all(leavingNodes.map((n) => transitions!.animate.exit(n, transitions!.exit)));
    const exitsAfterEnters = mode === 'in-out' && arriving && leavingNodes.length > 0;
    const exitsDone = leavingNodes.length > 0 && !exitsAfterEnters ? runExits() : null;

    // Find LIS of old positions (items already in correct relative order)
    const lisIndices = longestIncreasingSubsequence(lisPositions);
    // The LIS is already in order. Walk it backwards with the rows instead
    // of allocating a Set and probing it once per item.
    let stable = lisIndices.length - 1;
    let active: Element | null | undefined;
    for (let i = newMapped.length - 1; i >= 0; i--) {
        const entry = newMapped[i];
        if (stable >= 0 && i === lisIndices[stable]) {
            stable--;
            if (entry.nodes[0]?.parentNode) continue;
        }
        const nextSibling = i + 1 < newMapped.length ? newMapped[i + 1].nodes[0] : endMarker;
        if (lisPositions[i] < 0) {
            for (const n of entry.nodes) placePartNode(parent, n, nextSibling);
            continue;
        }
        if (active === undefined) {
            const focused = (parent.getRootNode() as Document | ShadowRoot).activeElement;
            active = focused && parent.contains(focused) ? focused : null;
        }
        for (const n of entry.nodes) moveListNode(parent, n, nextSibling, active);
    }

    // Enter transition for new items: the n-th arriving row waits n × `@stagger` ms (#207), and under
    // 'out-in' every one waits for the exits.
    if (transitions?.enter) {
        const stagger = transitions.stagger ?? 0;
        const after = mode === 'out-in' && exitsDone ? exitsDone : undefined;
        const enters: Promise<void>[] = [];
        let arrived = 0;
        for (let i = 0; i < newMapped.length; i++) {
            if (lisPositions[i] !== -1) continue; // reused, not arriving
            const delay = stagger * arrived++;
            for (const n of newMapped[i].nodes) enters.push(transitions.animate.enterRow(n, transitions.enter, delay, after));
        }
        if (exitsAfterEnters) void Promise.all(enters).then(runExits);
    }

    // FLIP: animate moved items
    if (oldPositions && transitions?.move) {
        const duration = parseInt(transitions.move.replace(/\D/g, '')) || 300;
        const allNewNodes = newMapped.flatMap(m => m.nodes);
        transitions.animate.flipAnimate(oldPositions, allNewNodes, duration);
    }

    // Telemetry: track reconciliation metrics (only with tracking on)
    if (DEV && trackingOn) {
        let reusedCount = 0;
        for (let i = 0; i < newLen; i++) { if (lisPositions[i] >= 0) reusedCount++; }
        const movedCount = newMapped.length - lisIndices.length - (newLen - reusedCount);
        trackReconcile({
            listId: `list-${reconcileCounter++}`,
            oldCount: oldLen,
            newCount: newLen,
            reused: reusedCount,
            added: newLen - reusedCount,
            removed: oldLen - reusedCount,
            moved: Math.max(0, movedCount),
            lisLength: lisIndices.length,
            durationMs: Math.round((performance.now() - reconcileStart) * 100) / 100,
        });
    }

    return newMapped;
}

/**
 * Find indices of the Longest Increasing Subsequence in the array.
 * Only considers non-negative values (negative = new item, skip).
 * Returns indices into the input array.
 *
 * O(n log n) algorithm using patience sorting.
 */
function longestIncreasingSubsequence(arr: number[]): number[] {
    // Store original indices in the tails. A negative position is a new row.
    const tails: number[] = [];
    const predecessors = new Array<number>(arr.length);
    for (let i = 0; i < arr.length; i++) {
        const value = arr[i];
        if (value < 0) continue;
        // Most rows still follow their predecessor, even after a splice or a swap.
        let hi = tails.length;
        let lo = hi && arr[tails[hi - 1]] < value ? hi : 0;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (arr[tails[mid]] < value) lo = mid + 1;
            else hi = mid;
        }
        if (lo) predecessors[i] = tails[lo - 1];
        tails[lo] = i;
    }
    // The last tail ends a longest sequence. Reuse the array for its indices.
    for (let i = tails.length - 1; i > 0; i--) tails[i - 1] = predecessors[tails[i]];
    return tails;
}
