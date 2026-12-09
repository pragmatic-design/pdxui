// pdx-list's rows: what one item renders to, and what a row says of its place in a source that pages.
// The component owns the props; this owns the row markup, so both a keyed list and a virtual one (#1705)
// render the same row.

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
    const snippet = ctx.snippet();
    const content = snippet ? snippet(item, index) : null;
    const row = document.createElement('div');
    // Text only, written by the list: `.pdx-list-item-text` lets it be skipped off screen. A snippet's
    // row is the application's markup, and is not.
    row.className = snippet ? 'pdx-list-item pdx-list-item-slot' : 'pdx-list-item pdx-list-item-text';
    row.setAttribute('data-part', 'item');
    const mode = ctx.selection();
    // An option of a listbox under a selection, whose focus the listbox moves; a list item otherwise.
    row.setAttribute('role', mode === 'none' ? 'listitem' : 'option');
    if (ctx.clickable()) {
        row.classList.add('pdx-list-item-clickable');
        if (mode === 'none') row.tabIndex = 0;
    }
    row.setAttribute('data-list-index', String(index));
    const key = keyOf(item, ctx.idField());
    rowKeys.set(row, key);
    const record = item as Record<string, unknown> | null;
    if (record && typeof record === 'object' && record[ctx.idField()] != null) row.setAttribute('data-list-id', String(record[ctx.idField()]));
    // The box of a multiple selection: drawn, not a control of its own — the option is the control,
    // and an interactive element inside an option is one assistive technology cannot reach.
    if (mode === 'multiple') {
        const box = document.createElement('span');
        box.className = 'pdx-list-check';
        box.setAttribute('data-part', 'check');
        box.setAttribute('aria-hidden', 'true');
        row.appendChild(box);
    }
    if (snippet) {
        if (content) row.appendChild(content);
    } else {
        const first = Object.values(record as Record<string, unknown>).find(v => typeof v === 'string');
        row.appendChild(document.createTextNode((first as string) || JSON.stringify(record)));
    }
    paintSelected(ctx, row);
    markPosition(ctx, row, index);
    return row;
}
