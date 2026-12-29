// pdx-data-grid loads its editors when a grid can use them, not with the grid (#407).
//
// The grid creates pdx-input, pdx-number-input, pdx-select, pdx-date-picker, pdx-form-field and
// pdx-dialog only when someone edits a cell, filters a column or opens the edit dialog. It used to
// import all six with itself, so a list that never edits fetched ~40 KB of editors before its first
// screen. Now a grid that neither edits nor filters loads none of them; one that does loads them
// when the browser is idle, before the first edit asks; and an editor created before its module has
// arrived is upgraded when it does, and takes the focus then.
//
// This file is its own module graph: it imports nothing but the grid, and one test walks it from
// read-only to editable to dialog — each step asserts what is NOT loaded before a later one loads it.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { dialogPart } from '../../src/data-grid/grid-parts';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import { COLUMNS, mount } from './grid-editor-fixture';
import { cleanup } from './helpers';
import '../../src/data-grid/pdx-data-grid.pdx';

const EDITORS = ['pdx-input', 'pdx-number-input', 'pdx-select', 'pdx-date-picker', 'pdx-form-field', 'pdx-dialog'];
const defined = () => EDITORS.filter(tag => customElements.get(tag));

describe('pdx-data-grid and its editors', () => {
    beforeEach(cleanup);

    it('loads only the requested editors as capabilities are enabled', async () => {
        await mount({});
        await settlePrefetches();
        expect(dialogPart.loaded).toBeNull();
        expect(defined(), 'editors loaded by a grid that cannot use them').toEqual([]);
        cleanup();
        // The idle prefetch is held while this grid mounts, so the double-click is the first to ask
        // for the editor whatever the machine's load; `settlePrefetches()` below runs what was held.
        vi.stubGlobal('requestIdleCallback', () => 0);
        const editable = await mount({ editable: true });
        vi.unstubAllGlobals();
        // A double-click before the editor's module has arrived: the editor is created as an
        // unknown element, upgraded when the module lands, and focused then.
        expect(customElements.get('pdx-input'), 'the editor arrived before the double-click').toBeUndefined();
        editable.querySelector<HTMLElement>('.pdx-dg-row[data-row-id="1"] .pdx-dg-td[data-field="name"]')!
            .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await vi.waitFor(() => {
            const input = editable.querySelector<HTMLInputElement>('.pdx-dg-cell-editing pdx-input input');
            expect(input, 'no editor in the edited cell').toBeTruthy();
            expect(document.activeElement).toBe(input);
        }, { timeout: 5000 });
        await settlePrefetches();
        expect(dialogPart.loaded).toBeNull();
        expect(defined()).toEqual(['pdx-input', 'pdx-number-input']);
        cleanup();
        await mount({ editable: true, editMode: 'dialog', columns: [...COLUMNS,
            { field: 'since', type: 'date' },
            { field: 'role', type: 'enum', filterOptions: [{ label: 'Admin', value: 'admin' }] },
        ] });
        await settlePrefetches();
        expect(dialogPart.loaded).not.toBeNull();
        await vi.waitFor(() => expect(defined()).toEqual(EDITORS), { timeout: 5000 });
    }, 10_000);
});
