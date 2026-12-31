// The parts of pdx-data-grid a gesture opens, each a chunk of its own (#1975).

import type { GridContext, AnyColumn } from './grid-context';
import { canFilter, isEditableColumn } from './grid-context';
import { prefetchModule, prefetchTags, type LazyTag } from '../shared/lazy-tags';
import { filterInputTag, filterControls } from '../shared/filter-fields';
import { colToFieldInfo } from './grid-filter-fields';
import type * as ExportModule from './grid-export';
import { shownColumns } from './grid-copy';
import type * as ColumnMenuModule from './grid-column-menu';
import type * as FilterPopoverModule from './grid-filter-popover';
import type * as RowFormModule from './grid-row-form';

/** A chunk loaded once: its load, shared by the prefetch and the gesture, and the module once it is in. */
export interface GridPart<T> {
    load(): Promise<T>;
    /** The module when it has arrived, or null: what closes a panel needs no load, since none is open. */
    readonly loaded: T | null;
}

function gridPart<T>(importer: () => Promise<T>): GridPart<T> {
    let promise: Promise<T> | null = null;
    let module: T | null = null;
    return {
        // A load that failed is forgotten, so the next gesture asks again instead of failing for good.
        load: () => promise ??= importer().then((m) => (module = m), (error: unknown) => {
            promise = null;
            throw error;
        }),
        get loaded() { return module; },
    };
}

/**
 * The form a row is edited through. A grid with an editable column loads it before it is ready
 * (`needsRowForm`), so `startEdit` finds it there; a grid without one loads it if a row edit is asked for.
 */
export const rowFormPart = gridPart<typeof RowFormModule>(() => import('./grid-row-form'));

/** Whether this grid can edit a row: an edit mode, and a column the reader may change. */
export function needsRowForm(gc: GridContext): boolean {
    return gc.editMode() !== 'none' && ((gc.grid?.columns.peek() ?? []) as AnyColumn[]).some(isEditableColumn);
}

/** The edit form, prefetched only for grids that offer a dialog. */
export const dialogPart = gridPart(() => import('./grid-dialog'));

/** The export's file writers (`grid-export.ts`, with core's toCsv and toXlsx). */
export const exportPart = gridPart<typeof ExportModule>(() => import('./grid-export'));

/** Capture the view before either the module or the remote data arrives. */
export async function startExport(gc: GridContext, format: ExportModule.ExportFormat): Promise<void> {
    const grid = gc.grid;
    if (!grid) throw new Error('Wait for the grid to be ready before exporting.');
    const pdf = format === 'pdf' ? gc.getPdfExport?.() : null;
    if (format === 'pdf' && !pdf) throw new Error('Set pdfExport before calling exportPdf().');
    const columns = shownColumns(gc);
    const selection = new Set(gc.selectedIds);
    const field = gc.getIdField();
    const controller = new AbortController();
    const { signal } = controller;
    (gc.exports ??= new Set()).add(controller);
    try {
        const [writer, rows] = await Promise.all([exportPart.load(), grid.source.getAllRows(signal)]);
        if (signal.aborted) return;
        const chosen = selection.size ? rows.filter(row => selection.has(row[field])) : rows;
        await writer.exportRows(format, chosen, columns, signal, pdf);
        if (!signal.aborted) gc.emit('pdx-grid-export', { rows: chosen.length, columns: columns.length, format });
    } catch (error) {
        if (!signal.aborted) throw error;
    } finally {
        gc.exports.delete(controller);
    }
}

export function cancelExports(gc: GridContext): void {
    gc.exports?.forEach(controller => controller.abort());
    gc.exports?.clear();
}
/** The column chooser: show, hide and reorder the columns. */
export const columnMenuPart = gridPart<typeof ColumnMenuModule>(() => import('./grid-column-menu'));

/** A column's filter popover, and the shared popover it opens (`shared/filter-popover.ts`). */
export const filterPopoverPart = gridPart<typeof FilterPopoverModule>(() => import('./grid-filter-popover'));

/** Headers, chips and the public API anchor the same lazy panel. */
export function openColumnFilter(gc: GridContext, col: AnyColumn, anchor: HTMLElement, pointer = false): Promise<void> {
    // A header or a chip drawn again while the panel loads (rows arriving, a sort) is no longer the
    // element clicked: the click goes on from the column's funnel as the header is then.
    return openPanel(gc, anchor, filterPopoverPart, (m, current, at) => m.openFilterPopover(gc, col, at, current, pointer),
        m => m.funnelOf(gc, col.field));
}

/** Prepare only panels reachable through this grid's toolbar or header (#1975). */
export function prefetchGridParts(gc: GridContext, host: HTMLElement): void {
    const toolbar = gc.hasToolbar();
    const columns = (gc.grid?.columns.peek() ?? []) as AnyColumn[];
    const prepare = (part: GridPart<unknown>) => {
        if (!part.loaded) prefetchModule(() => host.isConnected ? part.load() : Promise.resolve());
    };
    if (toolbar) {
        prepare(columnMenuPart);
        prepare(exportPart);
    }
    const mode = gc.editMode();
    if (mode === 'dialog') prepare(dialogPart);
    const filterMode = gc.filterMode();
    const tags = new Set<LazyTag>();
    if (mode === 'row') tags.add('pdx-button');
    let popover = false;
    for (const col of columns) {
        if (canFilter(col) && filterMode !== 'row') {
            popover = true;
            if (filterMode !== 'none') {
                for (const tag of filterControls(colToFieldInfo(col))) tags.add(tag);
            }
        }
        if (mode !== 'none' && isEditableColumn(col)) {
            if (mode === 'dialog') {
                tags.add('pdx-dialog');
                tags.add('pdx-form-field');
            }
            if (col.type !== 'boolean') {
                tags.add(col.type === 'enum' && col.def.filterOptions ? 'pdx-select' : filterInputTag(col.type));
            }
        }
    }
    if (popover) prepare(filterPopoverPart);
    if (tags.size) prefetchTags([...tags], host);
}

// One gesture owns the pending panel until it opens or is cancelled.
const pending = new WeakMap<GridContext, { part: GridPart<unknown>; cancel(): void }>();

export function cancelPanel(gc: GridContext, part?: GridPart<unknown>): void {
    const request = pending.get(gc);
    if (request && (!part || request.part === part)) request.cancel();
}

/**
 * Open a lazy panel on `anchor`. `moved` finds the element to open on when the grid has drawn the
 * anchor again while the module loaded; without it, an anchor gone from the page opens nothing.
 */
export async function openPanel<T>(gc: GridContext, at: HTMLElement, part: GridPart<T>, open: (mod: T, current: () => boolean, anchor: HTMLElement) => void | Promise<void>, moved?: (mod: T) => HTMLElement | null): Promise<void> {
    cancelPanel(gc);
    let anchor = at;
    const doc = anchor.ownerDocument;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel(); };
    const cancel = () => {
        doc.removeEventListener('keydown', escape, true);
        pending.delete(gc);
    };
    const current = () => pending.get(gc)?.cancel === cancel && anchor.isConnected;
    pending.set(gc, { part, cancel });
    doc.addEventListener('keydown', escape, true);
    try {
        const mod = await part.load();
        if (!anchor.isConnected && moved) anchor = moved(mod) ?? anchor;
        if (current()) await open(mod, current, anchor);
    } catch (error) {
        if (current()) loadError(anchor, error);
    } finally {
        if (pending.get(gc)?.cancel === cancel) cancel();
    }
}

export function loadError(anchor: HTMLElement, error: unknown): void {
    anchor.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, composed: true, detail: { error } }));
}
