// A pdx-data-grid cell editor is named after its column (#1804): a screen reader announces which
// column the field edits, not "edit text, Milano". One test per editor type the grid builds.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

const ROWS = [{ id: 1, city: 'Milano', qty: 3, due: '2026-12-09', status: 'open', done: false }];
const COLUMNS = [
    { field: 'city', header: 'City' },
    { field: 'qty', header: 'Quantity', type: 'number' },
    { field: 'due', header: 'Due date', type: 'date' },
    { field: 'status', header: 'Status', type: 'enum', filterOptions: [
        { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' },
    ] },
    { field: 'done', header: 'Done', type: 'boolean' },
];

async function openEditor(field: string): Promise<HTMLElement> {
    const el = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
    el.columns = COLUMNS;
    el.source = createDataSource({ data: ROWS.map(r => ({ ...r })), pageSize: 0 });
    el.editable = true;
    el.editMode = 'batch';
    document.body.appendChild(el);
    await tick(30);
    el.querySelector<HTMLElement>(`.pdx-dg-row[data-row-id="1"] .pdx-dg-td[data-field="${field}"]`)!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    let editing: HTMLElement | null = null;
    await vi.waitFor(() => {
        editing = el.querySelector<HTMLElement>('.pdx-dg-cell-editing');
        expect(editing, `no editor on ${field}`).toBeTruthy();
    }, { timeout: 5000 });
    return editing!;
}

/** The control that takes the keys, once its component has rendered it. */
async function control(editing: HTMLElement, selector: string): Promise<HTMLElement> {
    let found: HTMLElement | null = null;
    await vi.waitFor(() => {
        found = editing.querySelector<HTMLElement>(selector);
        expect(found, `no ${selector} in the editor`).toBeTruthy();
    }, { timeout: 5000 });
    await tick(10);
    return found!;
}

describe('pdx-data-grid: a cell editor is named after its column (#1804)', () => {
    afterEach(() => cleanup());

    it('text', async () => {
        const input = await control(await openEditor('city'), 'pdx-input input');
        expect(input.getAttribute('aria-label')).toBe('City');
    });

    it('number', async () => {
        const input = await control(await openEditor('qty'), 'pdx-number-input input');
        expect(input.getAttribute('aria-label')).toBe('Quantity');
    });

    it('date', async () => {
        const combo = await control(await openEditor('due'), 'pdx-date-picker [role="combobox"]');
        expect(combo.getAttribute('aria-label')).toBe('Due date');
    });

    it('enum', async () => {
        const combo = await control(await openEditor('status'), 'pdx-select [role="combobox"]');
        expect(combo.getAttribute('aria-label')).toBe('Status');
    });

    it('boolean', async () => {
        const box = await control(await openEditor('done'), 'input[type="checkbox"]');
        expect(box.getAttribute('aria-label')).toBe('Done');
    });
});
