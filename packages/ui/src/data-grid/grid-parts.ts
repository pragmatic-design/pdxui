// The parts of pdx-data-grid a gesture opens, each a chunk of its own (#1975).

import type { GridContext, AnyColumn } from './grid-context';
import { canFilter } from './grid-context';
import { prefetchModule, prefetchTags, type LazyTag } from '../shared/lazy-tags';
import { filterInputTag, hasFilterList } from '../shared/filter-fields';
import { colToFieldInfo } from './grid-filter-fields';
import { isEditableColumn } from './grid-edit';
import type * as ExportModule from './grid-export';
import type * as ColumnMenuModule from './grid-column-menu';
import type * as FilterPopoverModule from './grid-filter-popover';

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

/** The export's file writers (`grid-export.ts`, with core's toCsv and toXlsx). */
export const exportPart = gridPart<typeof ExportModule>(() => import('./grid-export'));
/** The column chooser: show, hide and reorder the columns. */
export const columnMenuPart = gridPart<typeof ColumnMenuModule>(() => import('./grid-column-menu'));

/** A column's filter popover, and the shared popover it opens (`shared/filter-popover.ts`). */
export const filterPopoverPart = gridPart<typeof FilterPopoverModule>(() => import('./grid-filter-popover'));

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
    const filterMode = gc.filterMode();
    const tags = new Set<LazyTag>();
    let popover = false;
    for (const col of columns) {
        if (canFilter(col) && col.type !== 'boolean' && filterMode !== 'row') {
            popover = true;
            if (filterMode !== 'none' && !hasFilterList(colToFieldInfo(col))) {
                tags.add('pdx-select');
                tags.add(filterInputTag(col.type));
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
const pending = new WeakMap<GridContext, () => void>();

export function cancelPanel(gc: GridContext): void {
    pending.get(gc)?.();
}

export async function openPanel<T>(gc: GridContext, anchor: HTMLElement, part: GridPart<T>, open: (mod: T, current: () => boolean) => void | Promise<void>): Promise<void> {
    cancelPanel(gc);
    const doc = anchor.ownerDocument;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel(); };
    const cancel = () => {
        doc.removeEventListener('keydown', escape, true);
        pending.delete(gc);
    };
    const current = () => pending.get(gc) === cancel && anchor.isConnected;
    pending.set(gc, cancel);
    doc.addEventListener('keydown', escape, true);
    try {
        const mod = await part.load();
        if (current()) await open(mod, current);
    } catch (error) {
        if (current()) loadError(anchor, error);
    } finally {
        if (pending.get(gc) === cancel) cancel();
    }
}

export function loadError(anchor: HTMLElement, error: unknown): void {
    anchor.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, composed: true, detail: { error } }));
}
