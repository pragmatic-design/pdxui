// `@for (rows as r; track r.id) @virtual(48) { … }` — a keyed list that renders only the rows in view
// (#283). What the compiler emits; written by hand it is the same call.
//
// The shape is the owner's (decisions.md 45): the scroll container is the element the template
// writes around the `@for`, and the rows stay in normal flow, children of their native parent —
// `<li>` of a `<ul>`, `<tr>` of a `<tbody>`. Two spacers, of the rows' own tag, stand for the rows
// above and below the window, sized from `createVirtualizer`'s offsets.
//
// The rows are keyed by `track`, and this keeps its own map from key to row over the WINDOW: a
// scroll adds and removes rows at the window's edges. `each` is not reused because its reconciler
// owns every item of the list.
//
// What is not rendered is not in the accessibility tree, so the list says it itself (#284), by the
// role the template gives the container: the total and each row's place, keys for the composite
// roles, and a focused row that scrolls out of the window kept where it is.

import { signal, effect, collectDisposers, onDispose, untracked } from '../reactivity/signal';
import type { Signal } from '../utils/types';
import { createVirtualizer } from './virtualizer';
import { rowIndex, type RowIndex } from './list';
import { ListEmpty } from './list-empty';
import { DEV } from '../utils/env';
import { isDeferring, deferredBlock } from './deferred-block';
import { isPaged, listOf, setSize, implicitRole, rowAttributes, containerOwnsFocus, DEFAULT_ESTIMATE, ROW_ROLES, KEY_ROLES, type PagedSource } from './virtual-set';
import { blockDocument } from '../utils/block-document';

export interface VirtualListOptions {
    /** The estimated row size in px (`@virtual(48)`). Without it, the first rendered row is measured. */
    estimate?: number;
    /** The rows' tag, which the spacers take: `li` in a `ul`, `tr` in a `tbody`, `div` otherwise. */
    tag?: string;
    /** Rows rendered beyond the viewport on each side. Default 3. */
    overscan?: number;
    /** `@empty`: rendered when there is nothing to show, and the source is not loading. */
    empty?: () => Node;
    /** The renderer receives getters, `item()` and `index()`, as `eachRow`'s does. */
    getters?: boolean;
    /**
     * Rendered to a string (#930): how many rows the server writes, from the first, before the spacer
     * that stands for the rest. The server has no layout, so the window it writes is a count.
     */
    serverRows?: number;
}

/** A `eachVirtual` call, as a block visitor reads it while the list is not built (#930). */
export interface VirtualCall<T> {
    readonly items: () => T[] | PagedSource<T> | null | undefined;
    readonly keyFn: (item: T, index: number) => unknown;
    readonly render: ((item: T, index: number) => Node) | ((item: () => T, index: () => number) => Node);
    readonly options: VirtualListOptions;
}

/** A rendered row of the window: built by the list, or adopted from the server's markup (#930). */
export interface VirtualRow<T> {
    key: unknown;
    node: HTMLElement;
    dispose: () => void;
    item?: Signal<T>;
    /** A signal only once the row reads it, as a `@for` row's (#1204). */
    index?: RowIndex;
}
type Row<T> = VirtualRow<T>;

/** The list's own nodes: its markers, and the spacers before and after the window. */
export interface VirtualNodes {
    readonly start: Comment;
    readonly end: Comment;
    readonly before: HTMLElement;
    readonly after: HTMLElement;
}

/**
 * What a hydration hands the list: the rows it adopted, by key, and `@empty` if it adopted that — its
 * nodes, and the Dispose of the scope they were adopted in (#1236).
 */
export interface VirtualAdopted<T> {
    readonly rows: ReadonlyArray<VirtualRow<T>>;
    readonly empty: { readonly nodes: Node[]; readonly dispose: () => void } | null;
}

/** What Tab can reach in a row. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/**
 * The role that decides what the list says, and the element that carries it: the container's
 * `role`, else the implicit role of a `ul`/`ol` (list) or a table (table, from a `tbody` too).
 */
function roleOf(container: HTMLElement): { role: string | null; roleEl: HTMLElement | null } {
    const table = container.closest('table');
    const role = implicitRole(container.localName, container.getAttribute('role'), () => (table ? table.getAttribute('role') : undefined));
    const inTable = !container.getAttribute('role') && ['tbody', 'thead', 'tfoot'].includes(container.localName);
    return { role, roleEl: role === null ? null : (inTable ? table : container) };
}

/**
 * Render a keyed list virtually inside the element it is placed in. Returns the nodes to place: two
 * markers, and between them the spacers and the rows of the window.
 */
export function eachVirtual<T>(
    items: () => T[] | PagedSource<T> | null | undefined,
    key: string | ((item: T, index: number) => unknown),
    render: ((item: T, index: number) => Node) | ((item: () => T, index: () => number) => Node),
    options: VirtualListOptions = {},
): DocumentFragment {
    const keyFn = typeof key === 'string' ? (item: T) => (item as Record<string, unknown>)[key] : key;
    const call: VirtualCall<T> = { items, keyFn, render, options };
    // Rendered to a string or hydrating (#930): the call, for the block visitor that writes or adopts it.
    if (isDeferring()) return deferredBlock((v) => v.virtual<T>(call));
    const frag = blockDocument().createDocumentFragment();
    const nodes: VirtualNodes = {
        start: blockDocument().createComment('virtual'),
        end: blockDocument().createComment('/virtual'),
        before: spacerFor(options),
        after: spacerFor(options),
    };
    frag.append(nodes.start, nodes.before, nodes.after, nodes.end);
    followVirtual(call, nodes, null);
    return frag;
}

/** A spacer: an element of the rows' tag, hidden from assistive technology, with no box of its own. */
function spacerFor(options: VirtualListOptions): HTMLElement {
    const el = document.createElement(options.tag ?? 'div');
    el.setAttribute('aria-hidden', 'true');
    el.style.padding = '0';
    el.style.border = '0';
    el.style.margin = '0';
    return el;
}

/**
 * Keep a virtual list's window current between `nodes`: the rows in view, the spacers sized around
 * them, what the list says of itself, and its keys. `adopted` is what a hydration took over from the
 * server's markup (#930): its rows are kept where the window holds their keys, and `@empty` stays.
 */
export function followVirtual<T>(call: VirtualCall<T>, nodes: VirtualNodes, adopted: VirtualAdopted<T> | null): void {
    const { items, keyFn, render, options } = call;
    const { start, end, before, after } = nodes;
    // The third spacer: between a focused row kept outside the window and the window (#284).
    const middle = spacerFor(options);

    // The container is the element the markers are in: known now when they are in place already — a
    // hydration — and otherwise once the fragment has been placed.
    const container = signal<HTMLElement | null>(null);
    let role: string | null = null;
    let roleEl: HTMLElement | null = null;
    let attempts = 0;
    const resolve = (): void => {
        const parent = start.parentElement;
        if (parent) {
            ({ role, roleEl } = roleOf(parent));
            listen(parent);
            container.set(parent);
            return;
        }
        if (++attempts <= 10) requestAnimationFrame(resolve);
    };
    // In place already, the container is known before the virtualizer is made, so its first window is
    // measured against the container's height: the window an adopted list starts at.
    if (start.parentElement) resolve();
    else queueMicrotask(resolve);

    // The source: an array, or a paged source whose data is read.
    const source = (): PagedSource<T> | null => {
        const value = items();
        return isPaged<T>(value) ? value : null;
    };
    const list = (): T[] => listOf(items());

    let estimate = options.estimate;
    const virt = createVirtualizer({
        count: () => list().length,
        estimateSize: () => estimate ?? DEFAULT_ESTIMATE,
        uniformEstimate: true,
        getScrollElement: () => container(),
        overscan: options.overscan ?? 3,
    });

    const rows = new Map<unknown, Row<T>>();
    for (const row of adopted?.rows ?? []) rows.set(row.key, row);
    /** The row that holds focus while it is outside the window, kept where it was. */
    let pinned: Row<T> | null = null;
    // `@empty` (#1236): its nodes and the scope they were built in, as a plain list holds it (#1233) —
    // removed node by node and disposed when the first row comes, and disposed with the list.
    const empty = options.empty ? new ListEmpty(options.empty) : null;
    if (empty && adopted?.empty) empty.adopt(adopted.empty.nodes, adopted.empty.dispose);
    let loadRequestedAt = -1;
    let warnedUnbounded = false;
    /** The item the roving tabindex rests on, under a composite role. */
    const active = signal(0);
    /** Bumped when focus moves in or out of the list: the window keeps or lets go of a focused row. */
    const focusTick = signal(0);

    function createRow(item: T, index: number, k: unknown): Row<T> {
        let row: Row<T>;
        if (options.getters) {
            const itemSig = signal(item);
            const indexSig = rowIndex(index);
            const r = render as (item: () => T, index: () => number) => Node;
            const [node, dispose] = collectDisposers(() => untracked(() => r(itemSig, indexSig)));
            row = { key: k, node: rootOf(node), dispose, item: itemSig, index: indexSig };
        } else {
            const r = render as (item: T, index: number) => Node;
            const [node, dispose] = collectDisposers(() => untracked(() => r(item, index)));
            row = { key: k, node: rootOf(node), dispose };
        }
        // Data repetition, marked for `__PDX_DEVTOOLS__.outline()` as `each` marks its rows (#271).
        if (DEV) row.node.setAttribute('data-pdx-item', '');
        return row;
    }

    /** The container keeps the focus itself and names its active item (#1721): read as the rows are placed. */
    const ownsFocus = (): boolean => {
        const el = container.peek();
        return !!el && containerOwnsFocus(role, el.getAttribute('tabindex'));
    };
    /**
     * A row holds the focus when the focused element is in it — or, in a container that keeps the focus
     * itself, when the focused container names it with `aria-activedescendant`: the name must not point
     * at an element the window let go.
     */
    const holdsFocus = (row: Row<T>): boolean => {
        const focused = row.node.ownerDocument.activeElement;
        if (!focused) return false;
        if (row.node.contains(focused)) return true;
        const el = container.peek();
        return !!el && focused === el && !!row.node.id && ownsFocus()
            && el.getAttribute('aria-activedescendant') === row.node.id;
    };
    const drop = (row: Row<T>): void => { row.dispose(); row.node.remove(); };
    const indexOfRow = (node: HTMLElement): number => Number(node.dataset.virtualIndex);

    /** What a rendered row says about itself, by the container's role (#284). */
    function describe(node: HTMLElement, index: number, size: number, rowsBefore: number, tabStop: number | null): void {
        for (const [name, value] of Object.entries(rowAttributes(role, index, size, rowsBefore, tabStop))) node.setAttribute(name, value);
        if (tabStop === null && role && KEY_ROLES.has(role)) node.removeAttribute('tabindex');
    }

    /**
     * Whether the container takes a tab stop of its own. A region that scrolls must be reachable from
     * the keyboard (axe's scrollable-region-focusable, WCAG 2.1.1): when the role gives no keys and no
     * rendered row holds anything focusable, the container is the stop. One the author wrote stays.
     */
    let ownTabStop = false;
    function containerTabStop(el: HTMLElement, all: Row<T>[]): void {
        if (role && KEY_ROLES.has(role)) return;
        if (el.hasAttribute('tabindex') && !ownTabStop) return;
        // Only a region that scrolls needs it: an empty list, or one shorter than its box, does not.
        const scrolls = all.length > 0 && el.scrollHeight > el.clientHeight;
        const reachable = all.some((row) => row.node.matches(FOCUSABLE) || row.node.querySelector(FOCUSABLE));
        const needed = scrolls && !reachable;
        if (needed && !ownTabStop) { el.tabIndex = 0; ownTabStop = true; }
        else if (!needed && ownTabStop) { el.removeAttribute('tabindex'); ownTabStop = false; }
    }

    effect(() => {
        const data = list();
        const window = virt.items();
        const total = virt.totalSize();
        const paged = source();
        const loading = paged?.isLoading?.() ?? false;
        active();
        focusTick();
        // The role is read when the container is known: the rows are described again then.
        container();

        // @empty: nothing to show, and nothing on its way.
        const showEmpty = data.length === 0 && !loading && !!options.empty;
        untracked(() => {
            // Shown before the end marker, after the spacer that follows the rows.
            if (showEmpty) empty!.show(end);
            else empty?.hide();

            // The window: the rows it holds, by key. A row leaving it is disposed — unless it holds
            // focus, and then it stays where it is until focus leaves it.
            const wanted = new Map<unknown, number>();
            for (const w of window) if (w.index < data.length) wanted.set(keyFn(data[w.index], w.index), w.index);
            if (pinned && (wanted.has(pinned.key) || !holdsFocus(pinned))) {
                if (wanted.has(pinned.key)) rows.set(pinned.key, pinned);
                else drop(pinned);
                pinned = null;
            }
            for (const [k, row] of rows) {
                if (wanted.has(k)) continue;
                rows.delete(k);
                if (!pinned && holdsFocus(row)) pinned = row;
                else drop(row);
            }

            const first = window[0];
            const last = window[window.length - 1];
            const pinnedIndex = pinned ? indexOfRow(pinned.node) : -1;
            const pinnedAbove = pinned !== null && first !== undefined && pinnedIndex < first.index;
            const pinnedBelow = pinned !== null && last !== undefined && pinnedIndex > last.index;

            // A focused row is never moved: a moved element loses focus. The rest is placed around it.
            let cursor: Node = before;
            if (pinnedAbove) {
                if (pinned!.node.nextSibling !== middle) pinned!.node.after(middle);
                cursor = middle;
            } else if (pinnedBelow) {
                if (pinned!.node.previousSibling !== middle) pinned!.node.before(middle);
            } else if (middle.isConnected) {
                middle.remove();
            }
            for (const [k, index] of wanted) {
                let row = rows.get(k);
                if (!row) {
                    row = createRow(data[index], index, k);
                    rows.set(k, row);
                } else if (row.item) {
                    row.item.setRaw(data[index]);
                    row.index!.set(index);
                }
                row.node.dataset.virtualIndex = String(index);
                if (cursor.nextSibling !== row.node) cursor.parentNode?.insertBefore(row.node, cursor.nextSibling);
                cursor = row.node;
            }
            const all = pinned ? [...rows.values(), pinned] : [...rows.values()];
            for (const row of all) {
                virt.measureElement(row.node);
                if (estimate === undefined && row.node.offsetHeight > 0) estimate = row.node.offsetHeight;
            }

            const windowStart = first ? first.start : 0;
            const windowEnd = last ? last.start + last.size : 0;
            const pin = pinned ? virt.itemRect(pinnedIndex) : null;
            if (pinnedAbove && pin) {
                before.style.height = `${pin.start}px`;
                middle.style.height = `${Math.max(0, windowStart - (pin.start + pin.size))}px`;
                after.style.height = `${Math.max(0, total - windowEnd)}px`;
            } else if (pinnedBelow && pin) {
                before.style.height = `${windowStart}px`;
                middle.style.height = `${Math.max(0, pin.start - windowEnd)}px`;
                after.style.height = `${Math.max(0, total - (pin.start + pin.size))}px`;
            } else {
                before.style.height = `${windowStart}px`;
                after.style.height = `${last ? Math.max(0, total - windowEnd) : 0}px`;
            }

            // The set, for assistive technology: the total and each row's place.
            const size = setSize(data, paged);
            const rowsBefore = role && ROW_ROLES.has(role) && roleEl ? headerRows(roleEl, container.peek()) : 0;
            if (role && ROW_ROLES.has(role) && roleEl) roleEl.setAttribute('aria-rowcount', String(size < 0 ? -1 : size + rowsBefore));
            // The roving tab stop is the active item; when that one is not rendered, the first
            // rendered item, so Tab always enters the list.
            // A container that keeps the focus itself has no roving tab stop among its rows (#1721).
            const indices = all.map((row) => indexOfRow(row.node));
            const tabStop = ownsFocus() ? null : (indices.includes(active.peek()) ? active.peek() : Math.min(...indices));
            for (const row of all) describe(row.node, indexOfRow(row.node), size, rowsBefore, tabStop);
            const host = container.peek();
            if (host) containerTabStop(host, all);

            // Paging: the last row of the data is in the window, there is more, and no load runs.
            if (paged && last && last.index >= data.length - 1 && data.length > 0
                && paged.hasMore() && !loading && loadRequestedAt !== data.length) {
                loadRequestedAt = data.length;
                void paged.loadMore();
            }

            const el = container.peek();
            if (DEV && el && !warnedUnbounded && data.length > 50 && el.clientHeight > 0 && el.clientHeight >= total - 1) {
                warnedUnbounded = true;
                console.warn(`[pdx] @for … @virtual: <${el.localName}${el.className ? ` class="${el.className}"` : ''}> grows with its rows, so every row is rendered. Give the container a bounded height (height, max-height, or a flex/grid track) and overflow: auto.`);
            }
        });
    });

    /** The row element rendered for item `index`, if it is. */
    function renderedAt(index: number): HTMLElement | null {
        for (const row of rows.values()) if (indexOfRow(row.node) === index) return row.node;
        if (pinned && indexOfRow(pinned.node) === index) return pinned.node;
        return null;
    }

    /** Move the roving tabindex to `index` and focus it: scrolled to and rendered first if it is not. */
    function focusIndex(index: number, align: 'start' | 'end'): void {
        active.set(index);
        const now = renderedAt(index);
        if (now) { now.focus(); return; }
        virt.scrollTo(index, { align });
        let frames = 0;
        const attempt = (): void => {
            const el = renderedAt(index);
            if (el) { el.focus(); return; }
            if (++frames < 60) requestAnimationFrame(attempt);
        };
        requestAnimationFrame(attempt);
    }

    /** Focus and keys on the container, once it is known. */
    function listen(el: HTMLElement): void {
        const bump = (): void => { queueMicrotask(() => focusTick.set((n) => n + 1)); };
        el.addEventListener('focusin', (e) => {
            const row = (e.target as Element).closest?.('[data-virtual-index]') as HTMLElement | null;
            if (row && el.contains(row) && role && KEY_ROLES.has(role)) active.set(indexOfRow(row));
            bump();
        });
        el.addEventListener('focusout', bump);
        if (!role || !KEY_ROLES.has(role)) return;
        el.addEventListener('keydown', (e) => {
            const row = (e.target as Element).closest?.('[data-virtual-index]') as HTMLElement | null;
            if (!row || !el.contains(row)) return;
            const n = list().length;
            if (n === 0) return;
            const current = indexOfRow(row);
            const page = Math.max(1, Math.floor(el.clientHeight / Math.max(1, virt.itemRect(current).size)));
            let next: number;
            switch (e.key) {
                case 'ArrowDown': next = current + 1; break;
                case 'ArrowUp': next = current - 1; break;
                case 'Home': next = 0; break;
                case 'End': next = n - 1; break;
                case 'PageDown': next = current + page; break;
                case 'PageUp': next = current - page; break;
                default: return;
            }
            e.preventDefault();
            next = Math.min(n - 1, Math.max(0, next));
            focusIndex(next, next > current ? 'end' : 'start');
        });
    }

    onDispose(() => {
        for (const row of rows.values()) row.dispose();
        rows.clear();
        pinned?.dispose();
        pinned = null;
        empty?.dispose();
        virt.dispose();
    });
}

/** The rows of the table or grid that are not the list's: a header row is counted in each index. */
function headerRows(roleEl: HTMLElement, container: HTMLElement | null): number {
    let n = 0;
    for (const r of Array.from(roleEl.querySelectorAll('tr, [role=row]'))) {
        if (container && container.contains(r)) continue;
        n++;
    }
    return n;
}

/** A row is one element: the compiler checks it (`PDX_VIRTUAL_SHAPE`); by hand, the first element. */
function rootOf(node: Node): HTMLElement {
    if (node instanceof DocumentFragment) {
        const el = node.firstElementChild;
        if (el) return el as HTMLElement;
    }
    if (node.nodeType === 1) return node as HTMLElement;
    const wrap = document.createElement('div');
    wrap.appendChild(node);
    return wrap;
}
