// The table model's merge and split (table-view.ts): a merge leaves null where it absorbed a cell, and
// a merge or a split that starts on such a position has nothing to work on. It returns the table as it
// was, instead of throwing on the null.
import { describe, it, expect } from 'vitest';
import { createTableModel, mergeCells, splitCell, tableModelToNode } from '../../src/rich-text/table/table-view';

describe('rich-text table model — merge and split', () => {
    it('a merge absorbs its cells, and the node keeps only the merged one', () => {
        const merged = mergeCells(createTableModel(2, 2), 0, 0, 0, 1);
        expect(merged.cells[0][0]?.colspan).toBe(2);
        expect(merged.cells[0][1]).toBeNull();
        expect(tableModelToNode(merged).content[0].content).toHaveLength(1);
    });

    it('a merge that starts on an absorbed position returns the table unchanged', () => {
        const merged = mergeCells(createTableModel(2, 3), 0, 0, 0, 1);
        expect(mergeCells(merged, 0, 1, 0, 2)).toBe(merged);
    });

    it('a merge over an absorbed position takes nothing from it', () => {
        const merged = mergeCells(createTableModel(3, 3), 0, 1, 0, 2);
        const again = mergeCells(merged, 0, 0, 0, 2);
        expect(again.cells[0][0]?.colspan).toBe(3);
        expect(again.cells[0][2]).toBeNull();
    });

    it('a split of an absorbed position returns the table unchanged', () => {
        const merged = mergeCells(createTableModel(2, 2), 0, 0, 0, 1);
        expect(splitCell(merged, 0, 1)).toBe(merged);
    });
});
