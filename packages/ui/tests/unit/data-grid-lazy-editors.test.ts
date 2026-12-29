import { describe, it, expect, beforeEach, vi } from 'vitest';
import { COLUMNS, mount } from './grid-editor-fixture';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import { cleanup } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

describe('pdx-data-grid and its editors', () => {
    beforeEach(cleanup);

    it.each(['remove', 'cancel', 'dismiss', 'row removed'])('releases the dialog on %s', async end => {
        const el = await mount({ editable: true, editMode: 'dialog' });
        el.startEdit(1);
        await vi.waitFor(() => expect(document.querySelector('pdx-dialog[open]')).toBeTruthy());
        expect(customElements.get('pdx-button')).toBeDefined();
        if (end === 'remove') el.remove();
        if (end === 'cancel') el.cancelEdit();
        if (end === 'dismiss') document.querySelector('pdx-dialog')!.dispatchEvent(
            new CustomEvent('open-change', { detail: { value: false } }),
        );
        if (end === 'row removed') el.data = [{ id: 2, name: 'Other' }];
        await vi.waitFor(() => expect(document.querySelectorAll('pdx-dialog')).toHaveLength(0));
    });

    it('updates clean fields without replacing their controls when the row survives polling', async () => {
        const el = await mount({ editable: true, editMode: 'dialog' });
        el.startEdit(1);
        await vi.waitFor(() => expect(document.querySelector('pdx-dialog[open] pdx-input')).toBeTruthy());
        const input = document.querySelector('pdx-dialog pdx-input')!;
        const cancel = vi.fn();
        el.addEventListener('pdx-row-edit-cancel', cancel);
        el.data = [{ id: 1, name: 'Updated', age: 38 }];
        await vi.waitFor(() => expect(el.textContent).toContain('Updated'));
        expect(input.isConnected).toBe(true);
        expect(input).toHaveProperty('value', 'Updated');
        expect(cancel).not.toHaveBeenCalled();
    });

    it('preserves a dirty dialog on refresh and rebuild, merging only edited fields on save', async () => {
        const el = await mount({ editable: true, editMode: 'dialog' });
        el.startEdit(1);
        await vi.waitFor(() => expect(document.querySelector('pdx-dialog[open] pdx-input')).toBeTruthy());
        const input = document.querySelector('pdx-dialog pdx-input')!;
        const field = input.querySelector('input')!;
        field.value = 'New name';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await vi.waitFor(() => expect(input).toHaveProperty('value', 'New name'));
        el.data = [{ id: 1, name: 'Ada', age: 37 }];
        await vi.waitFor(() => expect(el.textContent).toContain('37'));
        expect(input.isConnected).toBe(true);
        el.columns = [{ ...COLUMNS[0], header: 'Person' }, COLUMNS[1]];
        await vi.waitFor(() => expect(el.textContent).toContain('Person'));
        expect(input.isConnected).toBe(true);
        document.querySelector<HTMLElement>('pdx-dialog pdx-button[variant=primary]')!.click();
        await vi.waitFor(() => expect(el.textContent).toContain('New name'));
        expect(el.textContent).toContain('37');
        expect(input.isConnected).toBe(false);
    });

    it('does not open a cancelled request on the next frame', async () => {
        const el = await mount({ editable: true, editMode: 'dialog' });
        el.startEdit(1);
        el.cancelEdit();
        await settlePrefetches();
        await new Promise(resolve => requestAnimationFrame(resolve));
        expect(document.querySelector('pdx-dialog')).toBeNull();
    });

    it('a double-clicked cell gets its editor, focused', async () => {
        const el = await mount({ editable: true });
        el.querySelector<HTMLElement>('.pdx-dg-row[data-row-id="1"] .pdx-dg-td[data-field="name"]')!
            .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await vi.waitFor(() => {
            const input = el.querySelector<HTMLInputElement>('.pdx-dg-cell-editing pdx-input input');
            expect(input, 'no editor in the edited cell').toBeTruthy();
            expect(document.activeElement).toBe(input);
        }, { timeout: 5000 });
    });
});
