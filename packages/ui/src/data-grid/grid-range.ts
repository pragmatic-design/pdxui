// Grid cell range — a rectangle of cells in pdx-data-grid (#1672), with `cell-selection`.
//
// The range is an anchor and a focus, each a row id and a field, so it survives every rebuild of the
// body. The rectangle between them is read against the rows on screen (the tree's, when there is one)
// and the visible data columns, in their order. After each render its cells are marked: aria-selected,
// and an edge class on the cells along its border, which draw the outline.

import type { GridContext, AnyColumn } from './grid-context';

export interface CellRef { rowId: unknown; field: string }
export interface GridRange { anchor: CellRef; focus: CellRef }

const MARKS = ['pdx-dg-in-range', 'pdx-dg-range-top', 'pdx-dg-range-bottom', 'pdx-dg-range-left', 'pdx-dg-range-right'];

/** The data columns a range spans: visible, not a command column, in their order. */
export function rangeFields(gc: GridContext): string[] {
    return ((gc.grid?.columns.peek() ?? []) as AnyColumn[])
        .filter(c => c.visible !== false && !c.def.command)
        .map(c => String(c.field));
}

function rowIds(gc: GridContext): unknown[] {
    const idField = gc.getIdField();
    return gc.bodyRows().map(r => r[idField]);
}

/** A row id from its `data-row-id` spelling. */
export function rowIdOf(gc: GridContext, attr: string | null): unknown {
    if (attr == null) return undefined;
    return rowIds(gc).find(id => String(id) === attr);
}

/** The rectangle as row indices and fields, or null when either corner is gone. */
export function rangeBox(gc: GridContext): { rows: Record<string, unknown>[]; fields: string[] } | null {
    const range = gc.range;
    if (!range) return null;
    const ids = rowIds(gc);
    const fields = rangeFields(gc);
    const r1 = ids.indexOf(range.anchor.rowId), r2 = ids.indexOf(range.focus.rowId);
    const c1 = fields.indexOf(range.anchor.field), c2 = fields.indexOf(range.focus.field);
    if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0) return null;
    const rows = gc.bodyRows().slice(Math.min(r1, r2), Math.max(r1, r2) + 1);
    return { rows, fields: fields.slice(Math.min(c1, c2), Math.max(c1, c2) + 1) };
}

/** Mark the drawn cells of the range; clear the marks of the rest. Run after every body render. */
export function applyRangeMarks(gc: GridContext, grid: HTMLElement): void {
    grid.querySelectorAll<HTMLElement>('.pdx-dg-in-range').forEach(cell => {
        cell.classList.remove(...MARKS);
        cell.removeAttribute('aria-selected');
    });
    const box = rangeBox(gc);
    if (!box) return;
    const idField = gc.getIdField();
    const first = String(box.rows[0][idField]), last = String(box.rows[box.rows.length - 1][idField]);
    const left = box.fields[0], right = box.fields[box.fields.length - 1];
    for (const row of box.rows) {
        const id = String(row[idField]);
        const rowEl = grid.querySelector(`.pdx-dg-body .pdx-dg-row[data-row-id="${CSS.escape(id)}"]`);
        if (!rowEl) continue; // a virtual grid draws only some rows
        for (const field of box.fields) {
            const cell = rowEl.querySelector<HTMLElement>(`[role="gridcell"][data-field="${CSS.escape(field)}"]`);
            if (!cell) continue;
            cell.classList.add('pdx-dg-in-range');
            cell.setAttribute('aria-selected', 'true');
            if (id === first) cell.classList.add('pdx-dg-range-top');
            if (id === last) cell.classList.add('pdx-dg-range-bottom');
            if (field === left) cell.classList.add('pdx-dg-range-left');
            if (field === right) cell.classList.add('pdx-dg-range-right');
        }
    }
}

/** Set (or clear, with null) the range, mark it, and say so with `pdx-range-change`. */
export function setRange(gc: GridContext, grid: HTMLElement, range: GridRange | null): void {
    gc.range = range;
    applyRangeMarks(gc, grid);
    if (!range) return;
    const box = rangeBox(gc);
    if (!box) return;
    const idField = gc.getIdField();
    gc.emit('pdx-range-change', {
        start: { rowId: box.rows[0][idField], field: box.fields[0] },
        end: { rowId: box.rows[box.rows.length - 1][idField], field: box.fields[box.fields.length - 1] },
    });
}

function cellEl(grid: HTMLElement, ref: CellRef): HTMLElement | null {
    const rowEl = grid.querySelector(`.pdx-dg-body .pdx-dg-row[data-row-id="${CSS.escape(String(ref.rowId))}"]`);
    return rowEl?.querySelector<HTMLElement>(`[role="gridcell"][data-field="${CSS.escape(ref.field)}"]`) ?? null;
}

/**
 * The range's keys, on a data cell: Shift+Arrow, Shift+Home and Shift+End grow the range from its
 * anchor (the cell it started on), Ctrl+A selects every cell. Any other move collapses it. Returns
 * true when the key was the range's.
 */
export function rangeKey(gc: GridContext, grid: HTMLElement, e: KeyboardEvent, cell: HTMLElement): boolean {
    if (!gc.isCellSelection()) return false;
    const rowId = rowIdOf(gc, cell.closest('.pdx-dg-row')?.getAttribute('data-row-id') ?? null);
    const field = cell.getAttribute('data-field');
    if (rowId === undefined || !field || cell.getAttribute('role') !== 'gridcell') return false;
    const ids = rowIds(gc);
    const fields = rangeFields(gc);

    if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
        if (ids.length === 0 || fields.length === 0) return false;
        e.preventDefault();
        setRange(gc, grid, {
            anchor: { rowId: ids[0], field: fields[0] },
            focus: { rowId: ids[ids.length - 1], field: fields[fields.length - 1] },
        });
        return true;
    }

    const moves: Record<string, [number, number]> = {
        ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    };
    const isMove = e.key in moves || e.key === 'Home' || e.key === 'End';
    if (!isMove) return false;
    if (!e.shiftKey) {
        if (gc.range) setRange(gc, grid, null);
        return false; // the grid's own move
    }

    const anchor = gc.range?.anchor ?? { rowId, field };
    const from = gc.range?.focus ?? { rowId, field };
    let r = ids.indexOf(from.rowId), c = fields.indexOf(from.field);
    if (e.key === 'Home') c = 0;
    else if (e.key === 'End') c = fields.length - 1;
    else { r += moves[e.key][0]; c += moves[e.key][1]; }
    r = Math.max(0, Math.min(r, ids.length - 1));
    c = Math.max(0, Math.min(c, fields.length - 1));
    e.preventDefault();
    const focus = { rowId: ids[r], field: fields[c] };
    setRange(gc, grid, { anchor, focus });
    const target = cellEl(grid, focus);
    if (target) {
        grid.querySelectorAll<HTMLElement>('[role="row"] [tabindex="0"]').forEach(n => { n.tabIndex = -1; });
        target.tabIndex = 0;
        target.focus();
        target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    return true;
}

/**
 * The range from the pointer: press on a cell and drag across others; Shift+press extends from the
 * anchor. While dragging, the grid takes `data-ranging`, which stops the browser selecting text.
 */
export function bindRangePointer(gc: GridContext, grid: HTMLElement): void {
    let dragging = false;
    const refOf = (target: EventTarget | null): CellRef | null => {
        const cell = (target as Element | null)?.closest?.('.pdx-dg-body [role="gridcell"][data-field]') as HTMLElement | null;
        if (!cell || !grid.contains(cell)) return null;
        const rowId = rowIdOf(gc, cell.closest('.pdx-dg-row')?.getAttribute('data-row-id') ?? null);
        const field = cell.getAttribute('data-field');
        return rowId === undefined || !field ? null : { rowId, field };
    };
    grid.addEventListener('pointerdown', (e) => {
        if (!gc.isCellSelection() || e.button !== 0) return;
        const ref = refOf(e.target);
        if (!ref) return;
        if (e.shiftKey && gc.range) setRange(gc, grid, { anchor: gc.range.anchor, focus: ref });
        else setRange(gc, grid, { anchor: ref, focus: ref });
        dragging = true;
        grid.setAttribute('data-ranging', '');
        const stop = () => {
            dragging = false;
            grid.removeAttribute('data-ranging');
            document.removeEventListener('pointerup', stop);
        };
        document.addEventListener('pointerup', stop);
    });
    grid.addEventListener('pointerover', (e) => {
        if (!dragging || !gc.range) return;
        const ref = refOf(e.target);
        if (!ref) return;
        if (ref.rowId === gc.range.focus.rowId && ref.field === gc.range.focus.field) return;
        setRange(gc, grid, { anchor: gc.range.anchor, focus: ref });
    });
}

