// Undo and redo on an editable grid (#1706): Ctrl+Z, Ctrl+Y (and Ctrl+Shift+Z), `undo()`/`redo()`, and
// two toolbar buttons.
//
// The steps go into the source's own History when it has one (`createDataSource({ history })`): the
// source records its edits there, exactly, and an app that edits the same source elsewhere shares one
// stack with the grid. Without one, the grid keeps a stack of its own and records each write it makes
// to the source as the row before and after it. A batch-mode edit never reaches the source until the
// batch is saved, so the grid records it either way, as the cell's pending value before and after.

import { createHistory } from '@pdxui/core';
import type { History } from '@pdxui/core';
import type { GridContext } from './grid-context';
import { i18nMark } from './grid-chrome-strings';

const ownHistory = new WeakMap<GridContext, History>();

/** The stack the grid's edits go into: its source's, when the source records, else the grid's own. */
export function gridHistory(gc: GridContext): History {
    const shared = gc.grid?.source.history;
    if (shared) return shared;
    let own = ownHistory.get(gc);
    if (!own) {
        own = createHistory();
        ownHistory.set(gc, own);
    }
    return own;
}

/** Run `write`, a change to the row `rowId` of the source, and record it unless the source records its own. */
export function recordSourceEdit(gc: GridContext, rowId: unknown, write: () => void): void {
    const source = gc.grid?.source;
    if (!source || source.history) { write(); return; }
    const before = source.getById(rowId);
    write();
    const after = source.getById(rowId);
    if (before === after) return;
    /** Take the row from what it is to `to`: absent, back, or another value. */
    const put = (from: typeof before, to: typeof before) => {
        const shown = source.getById(rowId);
        if (to === undefined) {
            const row = shown ?? from;
            if (row !== undefined) source.remove(row);
        } else if (shown === undefined) source.add(to);
        else source.update(to);
    };
    gridHistory(gc).push({ undo: () => put(after, before), redo: () => put(before, after) });
}

/** Run `write`, a batch-mode change to one cell's pending value, and record it. */
export function recordBatchEdit(gc: GridContext, rowId: unknown, field: string, write: () => void): void {
    const had = gc.batchChanges.get(rowId);
    const wasPending = !!had && field in had;
    const old = had?.[field];
    write();
    const now = gc.batchChanges.get(rowId)?.[field];
    /** A cell taken back to no pending value is clean again, and its row too once it has none left. */
    const set = (pending: boolean, value: unknown) => {
        let row = gc.batchChanges.get(rowId);
        if (pending) {
            if (!row) gc.batchChanges.set(rowId, row = {});
            row[field] = value;
        } else if (row) {
            delete row[field];
            if (Object.keys(row).length === 0) gc.batchChanges.delete(rowId);
        }
    };
    gridHistory(gc).push({ undo: () => set(wasPending, old), redo: () => set(true, now) });
}

/** Take back the last edit. False when there is none, or the grid is not editable. */
export function undoGrid(gc: GridContext): boolean {
    return step(gc, h => h.undo());
}

/** Apply again the last edit taken back. False when there is none, or the grid is not editable. */
export function redoGrid(gc: GridContext): boolean {
    return step(gc, h => h.redo());
}

function step(gc: GridContext, run: (h: History) => boolean): boolean {
    if (gc.editMode() === 'none' || !gc.grid) return false;
    const done = run(gridHistory(gc));
    if (!done) return false;
    // Outside batch mode an edit is saved as it is made, and so is the step that takes it back.
    if (gc.editMode() !== 'batch') void gc.grid.source.sync();
    gc.forceUpdate();
    return true;
}

/**
 * Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z (Cmd on a Mac), on the grid outside a cell editor. Returns
 * whether the key was one of them; an editable grid then keeps it from the browser.
 */
export function historyKey(gc: GridContext, e: KeyboardEvent): boolean {
    if (gc.editMode() === 'none' || !(e.ctrlKey || e.metaKey) || e.altKey) return false;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) undoGrid(gc);
    else if (key === 'y' || (key === 'z' && e.shiftKey)) redoGrid(gc);
    else return false;
    e.preventDefault();
    return true;
}

/** The toolbar's Undo and Redo buttons, for an editable grid. Their icons are the icon set's, the
 *  rich text's own, loaded when the first toolbar asks for them. */
export function buildHistoryButtons(gc: GridContext): HTMLButtonElement[] {
    if (!customElements.get('pdx-icon')) void import('../icon/pdx-icon.pdx');
    const make = (attr: string, key: 'edit.undo' | 'edit.redo', icon: string, run: () => void) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pdx-dg-toolbar-btn';
        btn.setAttribute(attr, '');
        btn.disabled = true;
        i18nMark(btn, key, 'label', 'title');
        const ic = document.createElement('pdx-icon');
        ic.setAttribute('name', icon);
        btn.appendChild(ic);
        btn.addEventListener('click', run);
        return btn;
    };
    return [
        make('data-grid-undo', 'edit.undo', 'undo', () => undoGrid(gc)),
        make('data-grid-redo', 'edit.redo', 'redo', () => redoGrid(gc)),
    ];
}

/** Enable each button when there is a step for it to take. */
export function updateHistoryButtons(gc: GridContext, bar: HTMLElement): void {
    const undo = bar.querySelector<HTMLButtonElement>('[data-grid-undo]');
    const redo = bar.querySelector<HTMLButtonElement>('[data-grid-redo]');
    if (!undo || !redo) return;
    const h = gridHistory(gc);
    undo.disabled = !h.canUndo.peek();
    redo.disabled = !h.canRedo.peek();
}
