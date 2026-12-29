// A command column (`command: true`, e.g. row actions) has nothing to filter, resize, reorder or
// hide: ColumnDef documents that it "auto-disables sort/filter/resize/reorder", and every one of
// them is read, not only sort — otherwise an actions column shows a filter button named "Filter ".

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { actions } from '@pdxui/core';
import { columnMenuPart } from '../../src/data-grid/grid-parts';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, unknown>;

const DATA = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }];
const COLS = [
    { field: 'name', header: 'Name' },
    { field: '__actions', header: 'Actions', command: true, cell: actions([{ label: 'Open', onClick: () => {} }]) },
];

async function mountGrid(props: Record<string, unknown>): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    Object.assign(el, { columns: COLS, data: DATA }, props);
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}
const header = (el: Element, text: string) =>
    [...el.querySelectorAll('[role="columnheader"]')].find(h => h.textContent?.trim().startsWith(text)) as HTMLElement;

beforeEach(cleanup);

describe('a command column', () => {
    it('does not offer an exchange against a fixed command column in fit mode', async () => {
        const el = await mountGrid({});
        expect(el.querySelector('.pdx-dg-resize-handle')).toBeNull();
    });

    it('has no filter button, no resize handle and is not draggable', async () => {
        const el = await mountGrid({ resizeMode: 'flex' });
        const name = header(el, 'Name'), cmd = header(el, 'Actions');
        expect(name.querySelector('.pdx-dg-filter-icon')).not.toBeNull();
        expect(cmd.querySelector('.pdx-dg-filter-icon')).toBeNull();
        expect(name.querySelector('.pdx-dg-resize-handle')).not.toBeNull();
        expect(cmd.querySelector('.pdx-dg-resize-handle')).toBeNull();
        expect(name.draggable).toBe(true);
        expect(cmd.draggable).not.toBe(true);
    });

    it('has an empty cell in the filter row', async () => {
        const el = await mountGrid({ filterable: true });
        const cells = [...el.querySelectorAll('.pdx-dg-filter-row .pdx-dg-filter-cell')];
        expect(cells).toHaveLength(2);
        expect(cells[0].children.length).toBeGreaterThan(0);
        expect(cells[1].children).toHaveLength(0);
    });

    // #1527: an editable grid's own Edit and Delete were filled buttons, one dark and one red, down every
    // row. They are the quiet icon pair an actions() cell draws, the delete turning danger on hover, as
    // the field list's remove does (#1518).
    it('an editable grid draws its own Edit and Delete as the quiet icon pair of actions()', async () => {
        const el = await mountGrid({ editable: true, columns: [COLS[0], { field: '__cmd', header: 'Actions', command: true }] });
        const cell = el.querySelectorAll('.pdx-dg-edit-actions')[0] as HTMLElement;
        expect(cell.querySelector('pdx-button'), 'no filled button').toBeNull();
        const buttons = [...cell.querySelectorAll<HTMLButtonElement>('button.pdx-dg-action')];
        expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Edit', 'Delete']);
        expect(buttons.map((b) => b.querySelector('pdx-icon')?.getAttribute('name'))).toEqual(['pencil', 'trash']);
        expect(buttons[1].classList.contains('pdx-dg-action-danger')).toBe(true);
    });

    it('keeps an opening column menu when a fresh data snapshot invalidates the editor', async () => {
        const el = await mountGrid({ showToolbar: true });
        const menu = await columnMenuPart.load();
        let resume!: () => void;
        const loading = new Promise<typeof menu>(resolve => { resume = () => resolve(menu); });
        const load = vi.spyOn(columnMenuPart, 'load').mockReturnValueOnce(loading);
        try {
            const anchor = el.querySelector<HTMLButtonElement>('.pdx-dg-toolbar [aria-label="Columns"]')!;
            const opening = (el.openColumnMenu as (button: HTMLElement) => Promise<void>)(anchor);
            el.data = [{ id: 1, name: 'Updated' }];
            await vi.waitFor(() => expect(el.textContent).toContain('Updated'));
            resume();
            await opening;
            expect(document.querySelector('.pdx-dg-col-menu')).not.toBeNull();
        } finally {
            resume();
            load.mockRestore();
            menu.closeColumnMenu();
        }
    });

    it('is not in the column chooser', async () => {
        const el = await mountGrid({ showToolbar: true });
        (el.querySelector('.pdx-dg-toolbar [aria-label="Columns"]') as HTMLButtonElement).click();
        // The click opens the chooser when its lazy chunk arrives.
        await columnMenuPart.load();
        const names = [...document.querySelectorAll('.pdx-dg-col-menu input[type="checkbox"]')].map(c => c.getAttribute('aria-label'));
        expect(names).toEqual(['Name']);
    });
});
