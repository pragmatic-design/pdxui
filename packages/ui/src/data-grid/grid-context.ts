// Shared context passed to all grid sub-modules.
// Avoids circular deps — each module imports only this interface.

import type { ResolvedColumn } from '@pdxui/core';
import type { Form } from '@pdxui/core';
import type { EditCellState } from './grid-edit';
import type { GridTree } from './grid-tree';
import type { GridRange } from './grid-range';

export type AnyColumn = ResolvedColumn<any>;

/**
 * What each event the sub-modules emit carries. pdx-data-grid.pdx declares each with `@event` and
 * the same detail, the row typed as the app's `T` there.
 */
export interface GridEventDetails {
    'pdx-row-click': { row: Record<string, unknown>; index: number; id: unknown };
    'pdx-row-reorder': { from: number; to: number; fromId: unknown; toId: unknown };
    'pdx-row-collapse': { id: unknown };
    'pdx-row-expand': { id: unknown };
    'pdx-cell-edit-start': { rowId: unknown; field: string; value: unknown };
    'pdx-cell-edit-end': { rowId: unknown; field: string; oldValue: unknown; newValue: unknown };
    'pdx-cell-edit-cancel': { rowId: unknown; field: string };
    'pdx-row-edit-start': { rowId: unknown; row: Record<string, unknown> };
    'pdx-row-edit-end': { rowId: unknown; values: Record<string, unknown> };
    'pdx-row-edit-cancel': { rowId: unknown };
    'pdx-batch-commit': { count: number };
    'pdx-batch-revert': Record<string, never>;
    'pdx-row-delete': { rowId: unknown; row: Record<string, unknown> };
    'pdx-selection-change': { selected: unknown[]; count: number };
    'pdx-grid-export': { rows: number; columns: number; format: string };
    'pdx-copy': { rows: number; columns: number };
    'pdx-range-change': { start: { rowId: unknown; field: string }; end: { rowId: unknown; field: string } };
    'pdx-pinned-edit': { place: 'top' | 'bottom'; index: number; row: Record<string, unknown>; field: string; value: unknown; oldValue: unknown };
}

/**
 * What a sub-module hands the component: no event, a call. The TypeScript version dispatched these
 * on the host and listened for them there; nothing else listened.
 */
export interface GridInternalDetails {
    '__select-all': Record<string, never>;
    '__toggle-select': { id: unknown; row: Record<string, unknown>; shiftKey: boolean };
    '__group-toggle': { field: string; value: unknown };
    '__toggle-detail': { id: unknown };
}

export type GridEmits = GridEventDetails & GridInternalDetails;

export interface GridContext {
    /** useDataGrid composable (null before first build). */
    grid: { sort: Function; resize: Function; resetWidth: (field: string) => void; fitMinWidth: (field: string, width: number) => void; reorder: Function; toggleColumn: Function; saveState: Function; loadState: Function; source: any; sortState: any; rows: any; columns: any; total: any; page: any; totalPages: any; isLoading: any } | null;
    /**
     * A cell the page draws (#597): the `cell(row, column, value)` snippet's node, else null — and the
     * grid draws the cell itself. One snippet serves every column, so it returns nothing for the
     * columns the page leaves to the grid. The alpha scoped slots are not read (#492).
     */
    customCell: (row: Record<string, unknown>, col: AnyColumn, value: unknown, index: number) => Node | null;
    /** A header the page draws: the `header(column)` snippet's node, else null. */
    customHeader: (col: AnyColumn) => Node | null;
    /** A row's detail: the `detail(row)` snippet's node, else null. */
    customDetail: (row: Record<string, unknown>, index: number, id: unknown) => Node | null;
    /**
     * The editor of a cell being edited (#673): the `editCell(row, column, value, form)` snippet's
     * node, else null — and the grid draws its own editor.
     */
    customEditCell: (row: Record<string, unknown>, col: AnyColumn, value: unknown) => Node | null;
    /** A column's cell in the filter row: the `filter(column)` snippet's node, else null. */
    customFilter: (col: AnyColumn) => Node | null;
    /**
     * What draws a column's filter popover, given its `apply` and `clear`: the `filterPopover(column,
     * apply, clear)` snippet. Null when the page gave none; the drawer returns null when it draws
     * nothing for this column. Either way the grid opens its own popover.
     */
    customFilterPopover: (col: AnyColumn) => ((apply: () => void, clear: () => void) => Node | null) | null;
    /** What the toolbar holds at its start or end: the `toolbarStart`/`toolbarEnd(grid)` snippet's node. */
    customToolbar: (side: 'start' | 'end') => Node | null;
    /** The empty state: the `empty()` snippet's node, else null. */
    customEmpty: () => Node | null;
    /** Current selection mode: 'none' | 'single' | 'multiple'. */
    getSelectionMode: () => string;
    /**
     * A class for the whole ROW, from the row and its index — invalid, new, stale, over budget.
     *
     * `cellClass` alone cannot mark a row: it would mean repeating the same function on every
     * column, and the result would be a set of marked CELLS rather than a marked row.
     */
    getRowClass: (row: Record<string, unknown>, index: number) => string;
    /** ID field name. */
    getIdField: () => string;
    /** Selected row IDs (mutable Set, shared across modules). */
    selectedIds: Set<unknown>;
    /** This instance's header element (avoids document.querySelector picking the wrong grid). */
    getHeaderEl?: () => HTMLElement | null;
    /** This instance's body element (avoids document.querySelector picking the wrong grid). */
    getBodyEl?: () => HTMLElement | null;
    /**
     * Emit one of the grid's events, or hand one of its internal ones to the component. The
     * component maps every name to its `@event` function or its handler (#1210), so a name missing
     * there is a type error here, not an event lost.
     */
    emit: <K extends keyof GridEmits>(name: K, detail: GridEmits[K]) => void;
    /** Whether the inline filter row is active (don't show filter icon in header). */
    hasFilterRow: () => boolean;
    /** Whether the toolbar is visible (hides badge/chooser from header). */
    hasToolbar: () => boolean;
    /** Whether the toolbar carries the quick search field (the `search` attribute). */
    hasSearch: () => boolean;
    /** The rows-per-page choices the footer's pager offers (the `pageSizes` prop); empty for none. */
    pageSizes: () => number[];
    /** The footer pager's `layout` (the `paginationLayout` prop); empty for the pager's default. */
    paginationLayout: () => string;
    /** Whether `pagination-position` was set: the pager then shows over an unpaged source too. */
    pagerForced: () => boolean;
    /** Current filter mode: 'none' | 'row' | 'toolbar'. */
    filterMode: () => string;
    /** Callback to force full grid re-render (used by column menu, etc). */
    forceUpdate: () => void;
    /** Per-grid popover filter state (operator + value per column). */
    popoverFilters: Record<string, { op1: string; val1: string; logic: 'and' | 'or'; op2: string; val2: string }>;
    /** Per-grid inline filter values. */
    inlineFilterValues: Record<string, unknown>;
    /** Per-grid inline filter operators (selected by user in filter row dropdown). */
    inlineFilterOps: Record<string, string>;
    /** Whether row detail expansion is enabled. */
    isExpandable: () => boolean;
    /** Whether drag-to-reorder of rows is enabled (non-virtual grids). */
    isRowReorder: () => boolean;
    /** Set of expanded row IDs (mutable). */
    expandedRows: Set<unknown>;
    /** Per-instance collapsed group state (field::value keys). */
    collapsedGroups: Set<string>;
    /** Current edit mode. */
    editMode: () => string;
    /** Cell currently being edited (cell mode). */
    editingCell: EditCellState | null;
    /** Row ID currently in row-edit mode. */
    editingRowId: unknown | null;
    /** Form instance for row/dialog edit. */
    editForm: Form<Record<string, unknown>> | null;
    /** Batch mode: accumulated changes per row. */
    batchChanges: Map<unknown, Record<string, unknown>>;
    /** Whether a pinned row's cell can be edited, on an editable grid (the `pinned-editable` prop, #1809). */
    isPinnedEditable: () => boolean;
    /** The rows pinned above or below the body (`pinned-top`, `pinned-bottom`), as the app gave them. */
    pinnedRows: (place: 'top' | 'bottom') => Record<string, unknown>[] | null;
    /** The grid's accessible name (the `label` prop). */
    getLabel?: () => string;
    /** Where the roving tab stop is: the row (by identity), its place, and the column the vertical
     *  moves keep; `pending` while a key move is focusing its target (grid-a11y). */
    nav: { key: string; index: number; col: number; pending?: boolean } | null;
    /** Whether a cell of the grid had focus, so a rebuild puts it back. */
    navFocused: boolean;
    /** Called after every body render — the virtual window included — to re-apply ARIA and the tab stop. */
    afterRender?: () => void;
    /** Tree mode (#1670): the rows' tree facts and their toggle; null on a flat grid. */
    tree: GridTree | null;
    /** Whether Ctrl+C copies the selected rows or the focused cell (the `copyable` prop, #1671). */
    isCopyable: () => boolean;
    /** Whether a rectangle of cells can be selected (the `cell-selection` prop, #1672). */
    isCellSelection: () => boolean;
    /** The selected rectangle of cells: an anchor and a focus; null when there is none (#1672). */
    range: GridRange | null;
    /** The rows the body draws, in order: a tree's visible rows, else the source's. */
    bodyRows: () => Record<string, unknown>[];
}

/** Marks a cell's single control (a checkbox, a sort button, a toggle): it takes the cell's roving
 *  tab stop, so Enter and Space act on it natively (grid-a11y). */
export const GRID_WIDGET = 'data-dg-widget';
/** Marks a row the arrows pass over: the filter row, whose inputs keep their own tab stops. */
export const NAV_SKIP = 'data-dg-nav-skip';

// A command column (`command: true`: row actions) has nothing to filter, resize, reorder or hide, as
// ColumnDef says. Sort reads it in core (data-grid.ts); these guards cover the rest, or the entity
// grid's actions column would get a filter button, a resize handle, a drag, and a checkbox in the
// column chooser.
/** Whether the column offers a filter (header funnel, filter row, toolbar "add filter"). */
export const canFilter = (col: AnyColumn): boolean => col.def.filterable !== false && !col.def.command;
/** Whether the column can be resized by its header handle. */
export const canResize = (col: AnyColumn): boolean => col.def.resizable !== false && !col.def.command;
/** Whether the column can be dragged to a new place. */
export const canReorder = (col: AnyColumn): boolean => col.def.reorderable !== false && !col.def.command;

/**
 * A column's alignment on one of its cells, header and summary included: `right` or `center` as
 * resolved (a number or currency column is right-aligned unless it says otherwise), and tabular
 * figures on a number or currency column, so the digits of its rows line up (#1918).
 */
export function applyColAlign(el: HTMLElement, col: AnyColumn): void {
    if (col.align === 'right') el.classList.add('pdx-dg-td-right');
    else if (col.align === 'center') el.classList.add('pdx-dg-td-center');
    if (col.type === 'number' || col.type === 'currency') el.classList.add('pdx-dg-td-numeric');
}

/** Apply consistent column sizing (flex or fixed width) + frozen positioning. */
export function applyColSize(el: HTMLElement, col: AnyColumn): void {
    if (col.flex > 0) {
        el.style.flex = `${col.flex} 1 ${col.width}px`;
        el.style.minWidth = `${col.minWidth}px`;
        el.style.maxWidth = col.maxWidth < 9999 ? `${col.maxWidth}px` : '';
    } else {
        el.style.width = `${col.width}px`;
        el.style.minWidth = `${col.minWidth}px`;
        el.style.flexShrink = '0';
    }
    // Frozen columns — sticky positioning
    if (col.frozen === 'left') el.classList.add('pdx-dg-frozen-left');
    else if (col.frozen === 'right') el.classList.add('pdx-dg-frozen-right');
}
