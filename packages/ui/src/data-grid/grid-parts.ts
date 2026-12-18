// The parts of pdx-data-grid a gesture opens, each a chunk of its own (#1975).
//
// The grid's chunk carried every panel a click opens, and a route that shows a grid waited for all of
// them before its first paint. Each part is now loaded the first time it is asked for, and fetched at
// the first idle moment after the grid is built (`prefetchGridParts`), so the click that needs it
// finds the module there and makes no request.

import type { GridContext, AnyColumn } from './grid-context';
import { canFilter } from './grid-context';
import type * as ExportModule from './grid-export';
import type * as ColumnMenuModule from './grid-column-menu';
import type * as FilterPopoverModule from './grid-filter-popover';
import { prefetchModule } from '../shared/lazy-tags';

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

/** Fetch, once the page is idle, the parts this grid's chrome can open. */
export function prefetchGridParts(gc: GridContext): void {
    // The export and the column chooser are buttons of the toolbar.
    if (gc.hasToolbar()) {
        prefetchModule(exportPart.load);
        prefetchModule(columnMenuPart.load);
    }
    // The popover opens from a header's funnel, a toolbar chip or «Add filter».
    const columns = (gc.grid?.columns.peek() ?? []) as AnyColumn[];
    if (gc.hasToolbar() || columns.some(canFilter)) prefetchModule(filterPopoverPart.load);
}
