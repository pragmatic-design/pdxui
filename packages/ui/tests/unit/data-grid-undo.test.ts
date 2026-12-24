// Ctrl+Z and Ctrl+Y on an editable pdx-data-grid (#1706): edits are taken back one step at a time,
// in batch mode (the unsaved edits the grid holds) and in cell mode (each edit saved as it is made),
// over a source with an undo stack of its own and over one without.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

interface Row extends Record<string, unknown> { id: number; name: string; city: string }

const ROWS: Row[] = [
    { id: 1, name: 'Alice', city: 'Torino' },
    { id: 2, name: 'Bob', city: 'Milano' },
];
const COLUMNS = [
    { field: 'name', header: 'Name' },
    { field: 'city', header: 'City' },
];

type Grid = HTMLElement & {
    columns: unknown; source: unknown; editable: boolean; editMode: string; showToolbar: boolean;
    commitBatch(): void; undo(): boolean; redo(): boolean;
};

async function mountGrid(editMode: 'cell' | 'batch', history = false, showToolbar = false) {
    const source = createDataSource<Row>({ data: ROWS.map(r => ({ ...r })), pageSize: 0, history });
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLUMNS;
    el.source = source;
    el.editable = true;
    el.editMode = editMode;
    el.showToolbar = showToolbar;
    document.body.appendChild(el);
    await tick(30);
    return { el, source };
}

const cell = (el: HTMLElement, id: number, field: string) =>
    el.querySelector<HTMLElement>(`.pdx-dg-row[data-row-id="${id}"] .pdx-dg-td[data-field="${field}"]`)!;

/** Double-click the cell, type, press Tab: the edit a reader makes, committed. */
async function typeAndCommit(el: HTMLElement, id: number, field: string, text: string): Promise<void> {
    cell(el, id, field).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const input = () => el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing input');
    await vi.waitFor(() => expect(input(), `no editor on ${id}.${field}`).toBeTruthy(), { timeout: 5000 });
    input()!.value = text;
    input()!.dispatchEvent(new Event('input', { bubbles: true }));
    input()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    await tick(10);
    // Tab opened the next cell's editor; Escape leaves it without an edit.
    const open = el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing input');
    open?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await tick(10);
}

/** Ctrl+<key> on a focused cell of the grid, outside any editor. */
async function chord(el: HTMLElement, key: string, shift = false): Promise<void> {
    const target = cell(el, 1, 'name');
    target.focus();
    target.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }));
    await tick(10);
}

const text = (el: HTMLElement, id: number, field: string) => cell(el, id, field).textContent?.trim();
const dirty = (el: HTMLElement) =>
    [...el.querySelectorAll('.pdx-dg-cell-dirty')].map(td => `${td.closest('.pdx-dg-row')!.getAttribute('data-row-id')}.${td.getAttribute('data-field')}`);

beforeEach(cleanup);

it('keeps the active editor and draft across a server patch on another record', async () => {
    const { el, source } = await mountGrid('cell', true);
    cell(el, 1, 'name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const editor = () => el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing input');
    await vi.waitFor(() => expect(editor()).toBeTruthy());
    const input = editor()!;
    input.value = 'draft';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.setSelectionRange(1, 3);
    source.applyServerChange({ type: 'updated', item: { ...ROWS[1], name: 'new' } });
    await vi.waitFor(() => expect(text(el, 2, 'name')).toBe('new'));
    expect(editor()).toBe(input);
    expect(input.value).toBe('draft');
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(3);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await vi.waitFor(() => expect(text(el, 1, 'name')).toBe('Alice'));
    expect(text(el, 2, 'name')).toBe('new');
});

describe('undo and redo in batch mode', () => {
    it('Ctrl+Z twice takes back two of three edits, Ctrl+Y applies one again', async () => {
        const { el } = await mountGrid('batch');
        await typeAndCommit(el, 1, 'name', 'A1');
        await typeAndCommit(el, 2, 'name', 'B1');
        await typeAndCommit(el, 1, 'name', 'A2');
        expect(text(el, 1, 'name')).toBe('A2');
        expect(dirty(el)).toEqual(['1.name', '2.name']);

        await chord(el, 'z');
        expect(text(el, 1, 'name')).toBe('A1');
        expect(dirty(el)).toEqual(['1.name', '2.name']);

        await chord(el, 'z');
        expect(text(el, 2, 'name')).toBe('Bob');
        expect(dirty(el), 'a value taken back to the loaded one is not an unsaved edit').toEqual(['1.name']);

        await chord(el, 'y');
        expect(text(el, 2, 'name')).toBe('B1');
        expect(dirty(el)).toEqual(['1.name', '2.name']);

        await chord(el, 'z');
        await chord(el, 'z', true);   // Ctrl+Shift+Z redoes too
        expect(text(el, 2, 'name')).toBe('B1');
    });

    it('committing the batch saves what is shown and clears the history', async () => {
        const { el, source } = await mountGrid('batch');
        await typeAndCommit(el, 1, 'name', 'A1');
        await typeAndCommit(el, 2, 'name', 'B1');
        await chord(el, 'z');
        el.commitBatch();
        await tick(30);
        expect((source.getById(1) as Row).name).toBe('A1');
        expect((source.getById(2) as Row).name).toBe('Bob');
        expect(el.undo(), 'an undo after the save would take back what is saved').toBe(false);
    });
});

describe('undo and redo in cell mode', () => {
    it('over a source without a history: each step is saved back', async () => {
        const { el, source } = await mountGrid('cell');
        await typeAndCommit(el, 1, 'name', 'A1');
        await typeAndCommit(el, 2, 'name', 'B1');
        await typeAndCommit(el, 1, 'name', 'A2');

        expect(el.undo()).toBe(true);
        expect(el.undo()).toBe(true);
        await tick(30);
        expect((source.getById(1) as Row).name).toBe('A1');
        expect((source.getById(2) as Row).name).toBe('Bob');
        expect(text(el, 2, 'name')).toBe('Bob');

        expect(el.redo()).toBe(true);
        await tick(30);
        expect((source.getById(2) as Row).name).toBe('B1');
        expect(source.hasChanges(), 'cell mode saves the undo as it saves an edit').toBe(false);
    });

    it('over a source with `history`: the grid uses that stack, and records nothing twice', async () => {
        const { el, source } = await mountGrid('cell', true);
        await typeAndCommit(el, 1, 'name', 'A1');
        await typeAndCommit(el, 2, 'name', 'B1');
        expect(source.history!.size()).toBe(2);

        await chord(el, 'z');
        await tick(30);
        expect((source.getById(2) as Row).name).toBe('Bob');
        expect(source.history!.canRedo()).toBe(true);
    });
});

describe('the keys and the toolbar', () => {
    it('Ctrl+Z inside a cell editor is the editor\'s own', async () => {
        const { el } = await mountGrid('batch');
        await typeAndCommit(el, 1, 'name', 'A1');
        cell(el, 2, 'name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        const input = () => el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing input');
        await vi.waitFor(() => expect(input()).toBeTruthy(), { timeout: 5000 });
        const key = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });
        input()!.dispatchEvent(key);
        await tick(10);
        expect(key.defaultPrevented).toBe(false);
        expect(text(el, 1, 'name')).toBe('A1');
    });

    it('a grid that is not editable leaves Ctrl+Z alone', async () => {
        const { el } = await mountGrid('batch');
        el.editable = false;
        await tick(30);
        const target = cell(el, 1, 'name');
        const key = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });
        target.dispatchEvent(key);
        expect(key.defaultPrevented).toBe(false);
    });

    it('the toolbar has Undo and Redo, enabled when there is a step to take', async () => {
        const { el } = await mountGrid('batch', false, true);
        const undo = () => el.querySelector<HTMLButtonElement>('[data-grid-undo]')!;
        const redo = () => el.querySelector<HTMLButtonElement>('[data-grid-redo]')!;
        expect(undo().getAttribute('aria-label')).toBe('Undo');
        expect(redo().getAttribute('aria-label')).toBe('Redo');
        expect(undo().disabled).toBe(true);
        expect(redo().disabled).toBe(true);

        await typeAndCommit(el, 1, 'name', 'A1');
        expect(undo().disabled).toBe(false);
        undo().click();
        await tick(10);
        expect(text(el, 1, 'name')).toBe('Alice');
        expect(undo().disabled).toBe(true);
        expect(redo().disabled).toBe(false);
    });
});
