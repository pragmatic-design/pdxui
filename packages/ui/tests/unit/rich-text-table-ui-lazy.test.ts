// pdx-rich-text's table DOM side (#1862) — the cell selection drawn, each cell's role and grid place,
// the column handles — is a chunk an editor loads when it first holds a table: an editor without one
// never loads it. Its own file, so the module is fresh: whether it was loaded is counted by the mock.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { EditorView } from '../../src/rich-text/view/view';
import { StarterKit } from '../../src/rich-text/extensions/starter-kit';
import { createNode, createText } from '../../src/rich-text/model/node';
import { createSelection } from '../../src/rich-text/model/selection';
import { insertTable } from '../../src/rich-text/table/table-commands';
import type { DocNode } from '../../src/rich-text/model/types';

const loads = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../src/rich-text/table/table-dom', async (importOriginal) => {
    loads.count++;
    return importOriginal();
});

const para = (t: string): DocNode => createNode('paragraph', {}, [createText(t)]);

function mount(doc: DocNode): EditorView {
    const element = document.createElement('div');
    document.body.appendChild(element);
    return new EditorView({ element, doc, extensions: [StarterKit], selection: createSelection(1) });
}

afterEach(() => { document.body.innerHTML = ''; });

describe('pdx-rich-text tables — the DOM side loads with the first table', () => {
    it('an editor without a table does not load it; inserting one does, and draws it', async () => {
        const view = mount(createNode('doc', {}, [para('text')]));
        view.dispatch(view.createTransaction().insertText('more', 1));
        // A macrotask: a load the first update had asked for would have resolved by now.
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(loads.count).toBe(0);
        expect(document.querySelector('.pdx-rt-col-handles')).toBeNull();

        expect(insertTable(2, 2)(view.state, (tr) => view.dispatch(tr as never))).toBe(true);
        await vi.waitFor(() => {
            expect(loads.count).toBe(1);
            expect(document.querySelector('.pdx-rt-col-handles')).not.toBeNull();
            // decorateTables placed the cells: the view alone sets no grid row.
            expect((document.querySelector('.pdx-rt-table-cell') as HTMLElement).style.gridRow).toBe('1 / span 1');
        });
    });
});
