// A grid that cannot edit never loads the row's form (grid-row-form.ts). `startEdit` on it still
// edits the row: the form is asked for then, and the edit starts when it arrives. Alone in its file,
// so no other grid has loaded the chunk.
import { it, expect, vi } from 'vitest';
import { mount } from './grid-editor-fixture';
import { rowFormPart } from '../../src/data-grid/grid-parts';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import '../../src/data-grid/pdx-data-grid.pdx';

it('a grid that lists does not load the row form; startEdit loads it and then starts the edit', async () => {
    const el = await mount({});
    await settlePrefetches();
    expect(rowFormPart.loaded).toBeNull();
    const started = vi.fn();
    el.addEventListener('pdx-row-edit-start', started);
    el.startEdit(1);
    await vi.waitFor(() => expect(started).toHaveBeenCalledTimes(1));
    expect(rowFormPart.loaded).not.toBeNull();
});
