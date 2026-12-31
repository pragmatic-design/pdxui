import { repeat, mountList, type RepeatOptions } from './list';
import { staticRowRenderer } from './list-static';
import type { ListEmpty } from './list-empty';
import type { TransitionOptions } from './helpers';

function rowKey<T>(key: string | ((item: T, index: number) => unknown)): (item: T, index: number) => unknown {
    return typeof key === 'string' ? (item: T) => (item as Record<string, unknown>)[key] : key;
}

/**
 * Keyed list rendering with string key support.
 * Thin wrapper over repeat() with friendlier API.
 *
 * Usage:
 *   ${each(() => items(), 'id', (item) => html`<div>${item.name}</div>`)}
 *   ${each(() => items(), (item) => item.id, (item) => html`<div>${item.name}</div>`)}
 */
export function each<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: T, index: number) => Node,
    options?: TransitionOptions
): DocumentFragment {
    return repeat(items, rowKey(key), renderFn, options ? { transitions: options } : undefined);
}

/**
 * {@link each}, as a destructured `@for` — `@for (rows as { id, label }; track id)` — compiles to:
 * a large append renders in slices, as a plain `@for`'s `eachRow` does (#242, #398). A hand-written
 * `each()` keeps the single pass, because its caller may read the DOM right after the write, and so
 * does a `@for … @sync`: `sync`.
 */
export function eachDestructured<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: T, index: number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty,
    sync?: boolean
): DocumentFragment {
    // mountList, not repeat(): what the compiler emits names its list animation itself (#1246).
    return mountList(items, rowKey(key), { mode: 'value', render: renderFn }, { transitions: options, slices: !sync, empty });
}

/**
 * The list options of a compiled `@for`: its transitions and its `@empty` (#1233), when it has them, and
 * no slices for a `@for … @sync`.
 */
function forOptions(transitions: TransitionOptions | undefined, empty: ListEmpty | undefined, rows: RepeatOptions['rows'], sync: boolean | undefined): RepeatOptions | undefined {
    return transitions || empty || rows || sync ? { transitions, empty, rows, slices: sync ? false : undefined } : undefined;
}

/**
 * Keyed list whose rows see their CURRENT item — what `@for` compiles to.
 *
 * Like {@link each}, but `renderFn` receives getters: `item()` and `index()`. A row reused for the
 * same key keeps its DOM node, and its getters move to the new object and position, so an immutable
 * update (`rows.map(r => r.id === id ? { ...r, done: true } : r)`) reaches the row's bindings. With
 * `each()` the row's closures keep the object it was created with. Read the getters
 * inside a binding (`${() => item().name}`) — a read while the row is built is a snapshot.
 */
export function eachRow<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: () => T, index: () => number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty,
    /** `@for … @sync`: every row in the task that wrote the list, however many. */
    sync?: boolean
): DocumentFragment {
    // mountList, not repeatRows(): what the compiler emits names its list animation itself (#1246).
    return mountList(items, rowKey(key), { mode: 'getters', render: renderFn }, forOptions(options, empty, undefined, sync));
}

/**
 * {@link eachRow} with static rows (#1233) and value rows (#1237): what `@for` compiles to when the row
 * reads its item as a value — never its index, no two-way binding. Each row's getter answers the item
 * it holds, with no item signal. A value row keeps its effects: a kept key whose item is replaced has
 * the new item written to the row and those effects run again on it, its nodes kept. A static row, its
 * bindings written once, or a row with a block inside, is built again in its place instead.
 */
export function eachStatic<T>(
    items: () => T[],
    key: string | ((item: T, index: number) => unknown),
    renderFn: (item: () => T, index: () => number) => Node,
    options?: TransitionOptions,
    empty?: ListEmpty,
    /** The selections its rows show, followed by the list: `rowSelections(…)` (row-selection.ts). */
    rows?: RepeatOptions['rows'],
    /** `@for … @sync`: every row in the task that wrote the list, however many. */
    sync?: boolean
): DocumentFragment {
    return mountList(items, rowKey(key), staticRowRenderer(renderFn), forOptions(options, empty, rows, sync));
}
