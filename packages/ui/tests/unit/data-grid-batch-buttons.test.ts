// Save All and Revert in a batch-mode pdx-data-grid stay buttons (#1805). Their text was written
// with `textContent` on the pdx-button host after it had rendered, which replaced the <button> it
// had drawn: the toolbar showed two bare words, no focus, no role, nothing to click with the keyboard.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource, setLocaleStrings, clearComponentStrings } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

const ROWS = [{ id: 1, city: 'Milano' }, { id: 2, city: 'Torino' }];

async function editedBatchGrid() {
    const el = document.createElement('pdx-data-grid') as HTMLElement & Record<string, unknown>;
    el.columns = [{ field: 'city', header: 'City' }];
    el.source = createDataSource({ data: ROWS.map(r => ({ ...r })), pageSize: 0 });
    el.editable = true;
    el.editMode = 'batch';
    el.showToolbar = true;
    document.body.appendChild(el);
    await tick(30);
    el.querySelector<HTMLElement>('.pdx-dg-row[data-row-id="1"] .pdx-dg-td[data-field="city"]')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const input = () => el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing input');
    await vi.waitFor(() => expect(input()).toBeTruthy(), { timeout: 5000 });
    input()!.value = 'Genova';
    input()!.dispatchEvent(new Event('input', { bubbles: true }));
    input()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await tick(30);
    return el;
}

const inner = (el: HTMLElement, cls: string) =>
    el.querySelector<HTMLButtonElement>(`.${cls} > button`);

describe('pdx-data-grid batch toolbar: Save All and Revert are buttons (#1805)', () => {
    afterEach(() => {
        clearComponentStrings();
        cleanup();
    });

    it('after an edit, each keeps its <button>, with the count in Save All', async () => {
        const el = await editedBatchGrid();
        expect(el.querySelector('.pdx-dg-toolbar-batch-save')?.getAttribute('style') ?? '').not.toContain('none');
        const save = inner(el, 'pdx-dg-toolbar-batch-save');
        const revert = inner(el, 'pdx-dg-toolbar-batch-revert');
        expect(save, 'Save All lost its <button>').toBeTruthy();
        expect(revert, 'Revert lost its <button>').toBeTruthy();
        expect(save!.textContent?.trim()).toBe('Save All (1)');
        expect(revert!.textContent?.trim()).toBe('Revert');
    });

    it('a dictionary installed later renames them without unmaking them', async () => {
        const el = await editedBatchGrid();
        setLocaleStrings({ 'data-grid': { 'edit.saveAll': 'Salva tutto', 'edit.revert': 'Annulla le modifiche' } });
        await tick(40);
        await tick(20);
        const save = inner(el, 'pdx-dg-toolbar-batch-save');
        const revert = inner(el, 'pdx-dg-toolbar-batch-revert');
        expect(save, 'Save All lost its <button>').toBeTruthy();
        expect(revert, 'Revert lost its <button>').toBeTruthy();
        expect(revert!.textContent?.trim()).toBe('Annulla le modifiche');
        expect(save!.textContent?.trim()).toBe('Salva tutto (1)');
    });
});
