// pdx-list's rows: what one item renders to, and what a row says of its place in a source that pages.
// The component owns the props; this owns the row markup, so both a keyed list and a virtual one (#1705)
// render the same row.

import { collectDisposers, effect, onDispose, untracked } from '@pdxui/core';
import type { DataSource } from '@pdxui/core';

export type ListSelectionMode = 'none' | 'single' | 'multiple';

/**
 * What a row reads from its list, each read when the row is drawn. A type, not an interface: the
 * manifest lists the interfaces a component names as its public shapes, and this one is internal.
 */
export type RowContext = {
    idField: () => string;
    clickable: () => boolean;
    selection: () => ListSelectionMode;
    isSelected: (key: unknown) => boolean;
    /** Virtual: the runtime of `@virtual` writes each row's place in the set, from the whole source. */
    virtual: () => boolean;
    source: () => DataSource<unknown> | null;
    /** The items the list holds now. */
    items: () => unknown[];
    /** The parent's `item` snippet, read where the row is drawn: one set after mount is the one drawn. */
    snippet: () => ((item: unknown, index: number) => Node) | null | undefined;
};

/** The key of an item: its `id-field`, else the item itself. */
export function keyOf(item: unknown, idField: string): unknown {
    const record = item as Record<string, unknown> | null;
    return record && typeof record === 'object' && record[idField] != null ? record[idField] : item;
}

/** The key each row was drawn for: the selection reads it back from the row a click or a key hit. */
const rowKeys = new WeakMap<Element, unknown>();
export function rowKey(row: Element): unknown {
    return rowKeys.get(row);
}

/** The source, when it pages: a source of data and loading alone has no total to give. */
export function pagedSource(ds: DataSource<unknown> | null): Pick<DataSource<unknown>, 'total' | 'page' | 'pageSize'> | null {
    return ds && typeof ds.total === 'function' && typeof ds.page === 'function' && typeof ds.pageSize === 'function' ? ds : null;
}

/**
 * A3 (#292): when the list shows part of its source — a page, or the pages loaded so far — each item
 * says the source's total and its place in it. A list that shows all of its items says nothing: the
 * count of its items is the set's size. The offset is the page's, unless the source has accumulated
 * pages (infinite scroll), which start at the first item: an accumulated set holds more than one page,
 * since a page is appended only after a full one. A virtual list says it itself, by the whole source.
 */
export function markPosition(ctx: RowContext, row: HTMLElement, index: number): void {
    if (ctx.virtual()) return;
    const ds = pagedSource(ctx.source());
    const shown = ctx.items().length;
    const total = ds ? ds.total() : -1;
    const pageSize = ds ? ds.pageSize() : 0;
    const offset = ds && pageSize > 0 && shown <= pageSize ? (ds.page() - 1) * pageSize : 0;
    if (total > shown) {
        row.setAttribute('aria-setsize', String(total));
        row.setAttribute('aria-posinset', String(offset + index + 1));
    } else {
        row.removeAttribute('aria-setsize');
        row.removeAttribute('aria-posinset');
    }
}

/** Every row of `list`, marked again: a new total or page moved them. */
export function markPositions(ctx: RowContext, list: HTMLElement): void {
    if (ctx.virtual()) return;
    list.querySelectorAll<HTMLElement>(':scope > [data-part="item"]').forEach((row, i) => markPosition(ctx, row, i));
}

/** A row's selected state: `aria-selected` on an option, nothing on a plain item. */
export function paintSelected(ctx: RowContext, row: HTMLElement): void {
    if (ctx.selection() === 'none') { row.removeAttribute('aria-selected'); return; }
    row.setAttribute('aria-selected', ctx.isSelected(rowKeys.get(row)) ? 'true' : 'false');
}

/** One item's row: the snippet's content in a wrapper with no padding of its own, else its first text. */
export function renderRow(ctx: RowContext, item: unknown, index: number): HTMLElement {
    const row = rowShell(ctx);
    markItem(ctx, row, item);
    appendContent(ctx, row, item, index);
    markIndex(ctx, row, index);
    return row;
}

/**
 * One item's row that follows its item (#1957), for the keyed list: the reconciler hands it `item()`
 * and `index()`, and moves them when it keeps the row for the same key. A new object under that key —
 * an immutable update — draws the row's content again in the same element, which keeps its focus and
 * its selection; a new position only marks the row's index. The content's own effects go with it.
 */
export function renderLiveRow(ctx: RowContext, item: () => unknown, index: () => number): HTMLElement {
    const row = rowShell(ctx);
    let drawn: unknown = NOT_DRAWN;
    let content: Node[] = [];
    let disposeContent: (() => void) | undefined;
    // One effect a row, on both getters: the content is drawn again only when the item changed.
    effect(() => {
        const current = item();
        const i = index();
        untracked(() => {
            if (current !== drawn) {
                for (const node of content) node.parentNode?.removeChild(node);
                disposeContent?.();
                markItem(ctx, row, current);
                // The default text has no effects to collect; a snippet's content may.
                if (ctx.snippet()) [content, disposeContent] = collectDisposers(() => appendContent(ctx, row, current, i));
                else content = appendContent(ctx, row, current, i);
                drawn = current;
            }
            markIndex(ctx, row, i);
        });
    });
    onDispose(() => disposeContent?.());
    return row;
}

/** What a live row has drawn before its first item: nothing an item can be. */
const NOT_DRAWN = Symbol('not drawn');

/** A row with no item yet: its part, role, the class of what draws it, and a multiple selection's box. */
function rowShell(ctx: RowContext): HTMLElement {
    const row = document.createElement('div');
    // Text only, written by the list: `.pdx-list-item-text` lets it be skipped off screen. A snippet's
    // row is the application's markup, and is not.
    row.className = ctx.snippet() ? 'pdx-list-item pdx-list-item-slot' : 'pdx-list-item pdx-list-item-text';
    row.setAttribute('data-part', 'item');
    const mode = ctx.selection();
    // An option of a listbox under a selection, whose focus the listbox moves; a list item otherwise.
    row.setAttribute('role', mode === 'none' ? 'listitem' : 'option');
    if (ctx.clickable()) {
        row.classList.add('pdx-list-item-clickable');
        if (mode === 'none') row.tabIndex = 0;
    }
    // The box of a multiple selection: drawn, not a control of its own — the option is the control,
    // and an interactive element inside an option is one assistive technology cannot reach.
    if (mode === 'multiple') {
        const box = document.createElement('span');
        box.className = 'pdx-list-check';
        box.setAttribute('data-part', 'check');
        box.setAttribute('aria-hidden', 'true');
        row.appendChild(box);
    }
    return row;
}

/** What the row says of its item: the key the selection reads back, and its id. */
function markItem(ctx: RowContext, row: HTMLElement, item: unknown): void {
    rowKeys.set(row, keyOf(item, ctx.idField()));
    const record = item as Record<string, unknown> | null;
    if (record && typeof record === 'object' && record[ctx.idField()] != null) row.setAttribute('data-list-id', String(record[ctx.idField()]));
    else row.removeAttribute('data-list-id');
}

/** What the row says of its place: its index, its selected state and its place in a paged source. */
function markIndex(ctx: RowContext, row: HTMLElement, index: number): void {
    row.setAttribute('data-list-index', String(index));
    paintSelected(ctx, row);
    markPosition(ctx, row, index);
}

/** The item's content, appended to the row: the snippet's, else its first text. The nodes it added. */
function appendContent(ctx: RowContext, row: HTMLElement, item: unknown, index: number): Node[] {
    const snippet = ctx.snippet();
    let content: Node | null;
    if (snippet) {
        content = snippet(item, index);
    } else {
        const record = item as Record<string, unknown>;
        const first = Object.values(record).find(v => typeof v === 'string');
        content = document.createTextNode((first as string) || JSON.stringify(record));
    }
    if (!content) return [];
    const nodes = content.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? [...content.childNodes] : [content];
    row.appendChild(content);
    return nodes;
}
