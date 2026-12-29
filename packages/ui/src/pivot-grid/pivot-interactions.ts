import { computed, nextSort, onDestroy, signal } from '@pdxui/core';
import { showWhenReady } from '../shared/show-when-ready';
import { trackGridRange } from '../shared/grid-pointer';
import { bounds, pivotMove, copyPivot, type Selection } from './pivot-keys';
import { dragPivot } from './pivot-widths';
import type { Column, PivotBindings, Report } from './pivot-report';

/** Selection, navigation, column sizing and menus share one coordinate space. */
export function pivotInteractions(props: PivotBindings, report: Report, inspectCell: (id: string, col: Column, event: Event) => void) {
    const selection = signal<Selection | null>(null);
    const range = computed(() => {
        const current = selection();
        return current && props.cellSelection ? bounds(current) : null;
    });
    function selected(row: number, col: Column) {
        const area = range();
        if (!area) return null;
        const { top, bottom, start, end } = area;
        return row > top && row <= bottom + 1 && col.index > start && col.index <= end + 1 ? 'true' : null;
    }
    let endRange: (() => void) | undefined;
    onDestroy(() => endRange?.());
    function pointerCell(event: PointerEvent) {
        return (event.target as Element).closest<HTMLElement>('[role=gridcell]');
    }
    function point(cell: HTMLElement) {
        return { row: Number(cell.parentElement!.getAttribute('aria-rowindex')) - 1, column: Number(cell.getAttribute('aria-colindex')) - 1 };
    }
    function startRange(event: PointerEvent) {
        if (event.button !== 0 || event.isPrimary === false && event.pointerType) return;
        const cell = pointerCell(event);
        if (!props.cellSelection || !cell) { selection.set(null); return; }
        const focus = point(cell);
        const anchor = event.shiftKey ? selection()?.anchor ?? focus : focus;
        selection.set({ anchor, focus });
        endRange?.();
        endRange = trackGridRange(cell.closest<HTMLElement>('[role=grid]')!, event.pointerId, e => {
            const target = pointerCell(e);
            const current = selection();
            if (!target || !current) return;
            const next = point(target);
            if (current.focus.row !== next.row || current.focus.column !== next.column) {
                selection.set({ anchor, focus: next });
            }
        });
    }
    let cancelDrag: (() => void) | undefined;
    function cancelResize() {
        cancelDrag?.();
        cancelDrag = undefined;
    }
    onDestroy(cancelResize);
    function beginResize(event: PointerEvent, index: number) {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        cancelResize();
        cancelDrag = dragPivot(event, index, report.sizing(), delta => resize(index, delta));
    }
    function resize(index: number, delta?: number) {
        const field = report.view().columnKey(index);
        const peer = report.view().columnKey(index + 1);
        if (!props.resizable || index + 1 === report.fixed() || !field || !peer) return;
        if (delta == null) {
            if (!(field in props.columnWidths || peer in props.columnWidths)) return;
            const next = { ...props.columnWidths };
            delete next[field];
            delete next[peer];
            props.columnWidths = next;
        } else {
            const [a, b] = report.sizing().pair(index, delta);
            if (a === report.sizing().size(index)) return;
            props.columnWidths = { ...props.columnWidths, [field]: a, [peer]: b };
            props.pdxColumnResize({ field, width: a, columnWidths: props.columnWidths });
        }
    }
    function headerMenu(event: Event) {
        const button = (event.target as Element).closest('[role=columnheader]')?.querySelector<HTMLElement>('.pdx-pivot-trigger');
        if (button) {
            event.preventDefault();
            button.click();
        }
    }
    function copyCells(cells: Selection) {
        copyPivot(props.remote ? report.readRange : report.view(), cells, report.fmt()).then(size => props.pdxCopy(size), error => props.pdxCopyError({ error }));
    }
    function cellCommands(event: Event) {
        if (!props.cellMenu || event.defaultPrevented) return;
        const cell = (event.target as Element).closest<HTMLElement>('[role=gridcell]');
        const anchor = cell?.querySelector('button');
        if (!cell || !anchor) return;
        const focus = point(cell);
        const col = report.visible().find(item => item.index === focus.column + 1);
        const line = report.lines().find(item => item.index === focus.row + 1);
        if (!col || !line) return;
        event.preventDefault();
        dismissMenu();
        const controller = new AbortController();
        menu = controller;
        // Focusing the cell may scroll it into view. Its scroll event can
        // arrive after contextmenu while the menu module is still loading.
        menuScroll = Math.abs(anchor.closest<HTMLElement>('[role=grid]')!.scrollLeft);
        menuColumn = focus.column;
        menuRow = true;
        const area = range();
        const selectedCells = area && selected(focus.row + 1, col)
            && (area.start !== area.end || area.top !== area.bottom) ? selection() : null;
        void showWhenReady(anchor, controller.signal, import('./pivot-menu'), m => m.openValueMenu(anchor, controller.signal,
            () => inspectCell(line.row.id, col, event),
            props.copyable ? () => copyCells({ anchor: focus, focus }) : undefined,
            props.copyable && selectedCells ? () => copyCells(selectedCells) : undefined));
    }
    function keys(event: KeyboardEvent) {
        if (event.defaultPrevented) return;
        const cell = (event.target as HTMLElement).closest<HTMLElement>('[aria-colindex]');
        if (!cell) return;
        const box = cell.closest<HTMLElement>('[role=grid]')!;
        const from = point(cell);
        if (from.row && event.shiftKey && event.key === 'F10') {
            cellCommands(event);
            return;
        }
        if (props.columnMenu && !from.row && ((event.altKey && event.key === 'ArrowDown') || (event.shiftKey && event.key === 'F10'))) {
            headerMenu(event);
            return;
        }
        if (event.altKey) {
            if (props.resizable && !from.row && from.column && from.column !== report.fixed() && from.column < report.tracks()) {
                if (event.key === 'Home') {
                    event.preventDefault();
                    resize(from.column - 1);
                } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    const rtl = getComputedStyle(box).direction === 'rtl';
                    resize(from.column - 1, (event.key === 'ArrowLeft') === rtl ? 10 : -10);
                }
            }
            return;
        }
        const last = { row: report.view().rowCount + 1, column: report.tracks() };
        const current = props.cellSelection ? selection() : null;
        const command = event.ctrlKey || event.metaKey;
        if (command && event.key.toLowerCase() === 'a' && props.cellSelection && report.tracks()) {
            event.preventDefault();
            selection.set({ anchor: { row: 1, column: 1 }, focus: last });
            return;
        }
        if (command && event.key.toLowerCase() === 'c' && props.copyable && from.row && from.column) {
            event.preventDefault();
            copyCells(current ?? { anchor: from, focus: from });
            return;
        }
        if (event.key === 'Escape') selection.set(null);
        const to = pivotMove(event, box, from, last, report.sizing().offset, report.fixed());
        if (!to) return;
        selection.set(props.cellSelection && event.shiftKey && from.row && from.column && to.row && to.column
            ? { anchor: current?.anchor ?? from, focus: to } : null);
        report.updateWindow(box);
        const focusCell = () => {
            const next = box.querySelector<HTMLElement>('[aria-rowindex="' + (to.row + 1) + '"] [aria-colindex="' + (to.column + 1) + '"]');
            // The grid has already scrolled both axes. Let focus reveal the target
            // in the outer page too when only the top of the grid was on screen.
            if (next && box.isConnected) (next.querySelector<HTMLElement>('.pdx-pivot-sort, button:not(.pdx-pivot-fold)') ?? next).focus();
        };
        queueMicrotask(() => {
            report.focusWhenReady(focusCell);
        });
    }
    function resetSelection() {
        // Captions can change as a locale or editor loads. Only changes to the
        // records or their order invalidate coordinates.
        void report.matrix();
        void props.sort;
        void report.foldX();
        void report.foldY();
        void props.frozenColumns;
        void props.hiddenColumns;
        void props.cellSelection;
        selection.set(null);
    }
    let menu: AbortController | undefined;
    let menuColumn = 0;
    let menuScroll = 0;
    let menuRow = false;
    function dismissMenu() {
        menu?.abort();
        menu = undefined;
        menuRow = false;
    }
    onDestroy(dismissMenu);
    function syncMenuPosition() {
        // A deferred scroll event after a viewport resize must not close a
        // just-opened menu whose anchor stays pinned at the leading edge.
        const offset = report.x();
        const pinned = report.fixed();
        cancelResize();
        if (menuColumn > pinned && offset !== menuScroll) dismissMenu();
    }
    function syncColumns() {
        // A lazy editor registering its translations also invalidates page.
        // Dismiss only for structural changes that can recycle a header or
        // invalidate the commands, never for a caption refresh.
        void report.matrix();
        void props.sort;
        void report.foldX();
        void report.foldY();
        void props.frozenColumns;
        void props.hiddenColumns;
        void props.freezable;
        void props.hideable;
        void props.resizable;
        void props.columnWidths;
        cancelResize();
        void report.width();
        void props.columnMenu;
        void props.cellMenu;
        void props.copyable;
        void props.filterable;
        void props.fields;
        void report.query();
        dismissMenu();
    }
    function changeColumn(col: Column, hide: boolean) {
        const key = col.sortKey;
        const frozen = props.frozenColumns.includes(key);
        if (hide) props.hiddenColumns = [...props.hiddenColumns, key];
        else props.frozenColumns = frozen ? props.frozenColumns.filter(k => k !== key) : [...props.frozenColumns, key];
        // The opener may have left the mounted window. Return keyboard users
        // to the new heading at this position, or to the newly frozen column.
        queueMicrotask(() => {
            const index = !hide && !frozen ? report.view().leading + 1 : Math.min(report.tracks() + 1, col.index);
            const target = props.host.querySelector<HTMLElement>('[role=columnheader][aria-colindex="' + index + '"] .pdx-pivot-sort');
            // Releasing a pinned column while scrolled can put its replacement
            // outside the DOM. Keep the viewport and return to the row heading.
            (target ?? props.host.querySelector<HTMLElement>('.pdx-pivot-sort'))?.focus();
        });
    }
    function syncRows() {
        void report.top();
        if (menu && menuRow) dismissMenu();
    }
    function commands(event: MouseEvent, col: Column) {
        const anchor = (event.target as Element).closest<HTMLElement>('.pdx-pivot-trigger')!;
        const open = anchor.getAttribute('aria-expanded') === 'true';
        dismissMenu();
        if (open) return;
        const controller = new AbortController();
        menu = controller;
        menuScroll = Math.abs(anchor.closest<HTMLElement>('[role=grid]')!.scrollLeft);
        menuColumn = col.index - 1;
        void showWhenReady(anchor, controller.signal, import('./pivot-menu'), m => m.openPivotMenu(anchor, col, {
            sort: props.sort, order: items => props.sort = items, fields: props.filterable ? report.schema() : [],
            rows: props.layout.rows ?? [], columns: props.layout.columns ?? [], filters: props.filterable ? report.active() : [],
            apply: report.applyFilter, lookup: report.lookup(),
            freeze: props.freezable && col.index > 1 ? { active: props.frozenColumns.includes(col.sortKey), toggle: () => changeColumn(col, false) } : undefined,
            hide: props.hideable && report.tracks() > 1 && col.index > 1 ? () => changeColumn(col, true) : undefined,
            reset: props.resizable && col.index !== report.fixed() + 1 && col.index > 1 && col.index <= report.tracks() && report.sizing().custom ? () => resize(col.index - 2) : undefined,
            groups: props.filterable && props.layout.rows?.length ? { rules: props.having, update: items => props.having = items } : undefined,
        }, controller.signal));
    }
    function direction(field: string) {
        return props.sort[0]?.field !== field ? 'none' : props.sort[0].dir === 'asc' ? 'ascending' : 'descending';
    }
    function arrow(field: string) {
        const pos = props.sort.findIndex(s => s.field === field);
        return pos < 0 ? null : (props.sort[pos].dir === 'asc' ? '↑' : '↓') + (props.sort.length > 1 ? pos + 1 : '');
    }
    function order(field: string, event: MouseEvent) {
        props.sort = nextSort(props.sort, field, undefined, event.shiftKey);
    }

    return {
        keys, cellCommands, commands, headerMenu, startRange, beginResize, resize, direction,
        order, arrow, selected, resetSelection, syncMenuPosition, syncColumns,
        syncRows,
    };
}
