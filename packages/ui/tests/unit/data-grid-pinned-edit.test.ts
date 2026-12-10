// Editing a pinned row of pdx-data-grid (#1809): `pinned-editable` opens the column's editor on a
// pinned cell. The row is the app's, not the source's: the value is written to the pinned row object
// and announced by `pdx-pinned-edit`; the source's change set and the undo history do not see it.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

interface Row extends Record<string, unknown> { id: number | string; name: string; qty: number }

const COLUMNS = [
    { field: 'name', header: 'Name' },
    { field: 'qty', header: 'Quantity', type: 'number' },
];

type Grid = HTMLElement & Record<string, unknown>;
type Source = ReturnType<typeof createDataSource<Row>>;

async function mount(extra: Record<string, unknown> = {}): Promise<{ el: Grid; source: Source; top: Row[]; bottom: Row[] }> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLUMNS;
    // A pinned row may share its id with a row of the source: the edit must find the pinned one.
    const source = createDataSource<Row>({ data: [{ id: 1, name: 'Bolts', qty: 30 }, { id: 2, name: 'Anchors', qty: 10 }], pageSize: 0, history: true });
    const top: Row[] = [{ id: 1, name: 'Template', qty: 0 }];
    const bottom: Row[] = [{ id: 'total', name: 'Total', qty: 40 }];
    el.source = source;
    el.pinnedTop = top;
    el.pinnedBottom = bottom;
    el.editable = true;
    Object.assign(el, extra);
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return { el, source, top, bottom };
}

const pinnedCell = (el: Element, place: 'top' | 'bottom', field: string) =>
    el.querySelector<HTMLElement>(`.pdx-dg-pinned-${place} [data-pinned-index="0"] [data-field="${field}"]`)!;

function key(target: HTMLElement, k: string): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
}

/** The text editor of the cell being edited, with `value` typed into it. */
async function typeInEditor(el: Element, value: string): Promise<HTMLElement> {
    const editing = el.querySelector<HTMLElement>('.pdx-dg-cell-editing')!;
    const host = editing.querySelector('pdx-input') as HTMLElement & { value: string };
    host.value = value;
    await tick(10);
    return (host.querySelector('input') as HTMLElement | null) ?? host;
}

describe('pdx-data-grid: pinnedEditable (#1809)', () => {
    afterEach(() => cleanup());

    it('off by default: F2 on a pinned cell opens no editor', async () => {
        const { el } = await mount();
        const cell = pinnedCell(el, 'top', 'name');
        cell.focus();
        key(cell, 'F2');
        await tick(30);
        expect(el.querySelector('.pdx-dg-cell-editing')).toBeNull();
    });

    it('on: F2 opens the column\'s editor on the pinned cell, not on the body row with the same id', async () => {
        const { el } = await mount({ pinnedEditable: true });
        const cell = pinnedCell(el, 'top', 'name');
        cell.focus();
        key(cell, 'F2');
        await tick(30);
        const editing = el.querySelector<HTMLElement>('.pdx-dg-cell-editing');
        expect(editing, 'no editor opened').toBeTruthy();
        expect(editing!.closest('.pdx-dg-pinned-top'), 'the editor is not in the pinned row').toBeTruthy();
        expect(el.querySelectorAll('.pdx-dg-cell-editing')).toHaveLength(1);
        // Named after its column, as a body editor is (#1804).
        expect(editing!.querySelector('pdx-input')?.getAttribute('aria-label') ?? (editing!.querySelector('pdx-input') as { ariaLabel?: string } | null)?.ariaLabel).toBe('Name');
    });

    it('Enter writes the value to the pinned row and fires pdx-pinned-edit; the source and the history are untouched', async () => {
        const { el, source, top } = await mount({ pinnedEditable: true });
        const events: Record<string, unknown>[] = [];
        el.addEventListener('pdx-pinned-edit', (e) => events.push((e as CustomEvent).detail));
        const bodyEnds: unknown[] = [];
        el.addEventListener('pdx-cell-edit-end', (e) => bodyEnds.push((e as CustomEvent).detail));

        const cell = pinnedCell(el, 'top', 'name');
        cell.focus();
        key(cell, 'F2');
        await tick(30);
        const input = await typeInEditor(el, 'New order');
        key(input, 'Enter');
        await tick(40);

        expect(el.querySelector('.pdx-dg-cell-editing'), 'the editor stayed open').toBeNull();
        expect(top[0].name).toBe('New order');
        expect(events).toEqual([{ place: 'top', index: 0, row: top[0], field: 'name', value: 'New order', oldValue: 'Template' }]);
        expect(pinnedCell(el, 'top', 'name').textContent?.trim()).toBe('New order');
        expect(bodyEnds, 'a pinned edit is not a body edit').toEqual([]);
        expect(source.hasChanges.peek(), 'the edit entered the change set').toBe(false);
        expect(source.history!.canUndo.peek(), 'the edit entered the undo history').toBe(false);
        expect((source.getById(1) as Row).name, 'the body row with the same id changed').toBe('Bolts');
    });

    it('Escape cancels: the pinned row keeps its value and no event fires', async () => {
        const { el, bottom } = await mount({ pinnedEditable: true });
        const events: unknown[] = [];
        el.addEventListener('pdx-pinned-edit', (e) => events.push((e as CustomEvent).detail));
        const cell = pinnedCell(el, 'bottom', 'name');
        cell.focus();
        key(cell, 'F2');
        await tick(30);
        const input = await typeInEditor(el, 'Sum');
        key(input, 'Escape');
        await tick(40);
        expect(el.querySelector('.pdx-dg-cell-editing')).toBeNull();
        expect(bottom[0].name).toBe('Total');
        expect(events).toEqual([]);
    });

    it('a double-click opens it in cell mode, as on a body cell', async () => {
        const { el } = await mount({ pinnedEditable: true });
        pinnedCell(el, 'bottom', 'qty').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await tick(30);
        expect(el.querySelector('.pdx-dg-cell-editing')?.closest('.pdx-dg-pinned-bottom')).toBeTruthy();
    });

    it('needs an editable grid: pinned-editable alone opens nothing', async () => {
        const { el } = await mount({ pinnedEditable: true, editable: false });
        const cell = pinnedCell(el, 'top', 'name');
        cell.focus();
        key(cell, 'F2');
        pinnedCell(el, 'top', 'qty').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await tick(30);
        expect(el.querySelector('.pdx-dg-cell-editing')).toBeNull();
    });
});
