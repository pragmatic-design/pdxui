import { afterEach, expect, it, vi } from 'vitest';
import type { DataGrid } from '@pdxui/core';
import { cleanup } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

afterEach(cleanup);

it.each([false, true])('an immutable row edit keeps the other rows and click records (virtual %s)', async virtualScroll => {
    const rows = Array.from({ length: 10 }, (_, id) => ({ id, name: 'before' + id }));
    const grid = Object.assign(document.createElement('pdx-data-grid'), {
        columns: [{ field: 'name', header: 'Name' }], data: rows, virtualScroll, selection: 'multiple',
    });
    document.body.append(grid);
    const cell = (id: number) => grid.querySelector<HTMLElement>('[data-row-id="' + id + '"] [data-field=name]')!;
    await vi.waitFor(() => expect(cell(2)?.textContent).toBe('before2'));
    const first = cell(0), middle = cell(1), last = cell(2);
    // A previous pointerover measured this text as clipped.
    middle.querySelector('.pdx-dg-td-text')!.setAttribute('title', 'before1');
    const changed = { id: 1, name: 'after' };
    grid.data = rows.map(r => r.id === 1 ? changed : r);
    await vi.waitFor(() => expect(cell(1)?.textContent).toBe('after'));
    expect.soft(cell(1).querySelector('.pdx-dg-td-text')!.hasAttribute('title')).toBe(false);
    expect.soft(first === cell(0)).toBe(true);
    expect.soft(middle === cell(1)).toBe(true);
    expect.soft(last === cell(2)).toBe(true);
    const click = vi.fn();
    grid.addEventListener('pdx-row-click', click);
    cell(1).click();
    expect(click).toHaveBeenCalledOnce();
    expect(click.mock.calls[0][0].detail.row).toBe(changed);
    rows[0].name = 'mutated';
    grid.data = [rows[0], changed, rows[2]];
    await vi.waitFor(() => expect(cell(0)?.textContent).toBe('mutated'));
    grid.data = [rows[2], changed, rows[0]];
    await vi.waitFor(() => expect(grid.querySelector('[data-row-id]')?.getAttribute('data-row-id')).toBe('2'));
    expect(cell(1).textContent).toBe('after');
});

it('the local source adopts a new id field with the same data', async () => {
    const row = { id: 1, code: 'A', name: 'Ada' };
    const element = document.createElement('pdx-data-grid') as HTMLElement & { readonly grid: DataGrid<typeof row> };
    const grid = Object.assign(element, {
        columns: [{ field: 'name', header: 'Name' }], data: [row], idField: 'id',
    });
    document.body.append(grid);
    await vi.waitFor(() => expect(grid.querySelector('[data-row-id="1"]')).toBeTruthy());
    expect(grid.grid.source.getById(1)).toEqual(row);
    grid.idField = 'code';
    await vi.waitFor(() => expect(grid.querySelector('[data-row-id="A"]')).toBeTruthy());
    expect(grid.grid.source.getById('A')).toEqual(row);
    expect(grid.grid.source.getById(1)).toBeUndefined();
});
