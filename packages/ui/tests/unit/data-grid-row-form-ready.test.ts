// A grid that can edit a row is ready with the row's form, a chunk of its own (grid-row-form.ts):
// `startEdit` has started the edit when it returns. Alone in its file, so the chunk is not there
// before this grid asks for it.
import { it, expect, vi } from 'vitest';
import { mount } from './grid-editor-fixture';
import { rowFormPart } from '../../src/data-grid/grid-parts';
import '../../src/data-grid/pdx-data-grid.pdx';

it('an editable grid is ready once the row form has arrived, and startEdit starts the edit before it returns', async () => {
    expect(rowFormPart.loaded).toBeNull();
    const el = await mount({ editable: true, editMode: 'row' });
    expect(rowFormPart.loaded).not.toBeNull();
    const started = vi.fn();
    el.addEventListener('pdx-row-edit-start', started);
    el.startEdit(1);
    expect(started).toHaveBeenCalledTimes(1);
});
