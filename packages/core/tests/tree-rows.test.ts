// flattenTree: hierarchical rows to the visible list a grid draws (#1670).
import { describe, it, expect } from 'vitest';
import { flattenTree } from '../src/data/tree-rows';

type Row = { id: number; name: string; parent?: number | null; size?: number; children?: Row[]; more?: boolean };

const nested: Row[] = [
    { id: 1, name: 'src', size: 30, children: [
        { id: 2, name: 'b.ts', size: 10 },
        { id: 3, name: 'a.ts', size: 20 },
        { id: 4, name: 'lib', size: 5, children: [{ id: 5, name: 'cafe.ts', size: 5 }] },
    ] },
    { id: 6, name: 'README', size: 1 },
];

const flat: Row[] = [
    { id: 1, name: 'src', parent: null, size: 30 },
    { id: 2, name: 'b.ts', parent: 1, size: 10 },
    { id: 3, name: 'a.ts', parent: 1, size: 20 },
    { id: 4, name: 'lib', parent: 1, size: 5 },
    { id: 5, name: 'cafe.ts', parent: 4, size: 5 },
    { id: 6, name: 'README', parent: null, size: 1 },
];

const names = (rows: { row: Row }[]) => rows.map((r) => r.row.name);

describe('flattenTree (#1670)', () => {
    it('reports the full retained tree, including collapsed and lazy parents, while projecting the window', () => {
        const summaries: [number, unknown[]][] = [];
        const view = {
            idField: 'id', parentField: 'parent', expanded: new Set<number>(),
            loadedChildren: new Map([[4, [{ id: 8, name: 'more', more: true }]]]),
            hasChildrenField: 'more',
            onSummary: (count: number, parents: unknown[]) => summaries.push([count, parents]),
        };
        expect(names(flattenTree(flat, view))).toEqual(['src', 'README']);
        expect(summaries).toEqual([[7, [1, 4, 8]]]);
        expect(names(flattenTree(flat, {
            ...view, filter: [{ field: 'name', operator: 'contains', value: 'cafe' }],
        }))).toEqual(['src', 'lib', 'cafe.ts']);
        expect(summaries[1]).toEqual([3, [1, 4]]);
        flattenTree<Row>([], view);
        expect(summaries[2]).toEqual([0, []]);
    });

    it('shows only the roots when nothing is expanded', () => {
        const rows = flattenTree(nested, { idField: 'id', childrenField: 'children', expanded: new Set() });
        expect(names(rows)).toEqual(['src', 'README']);
        expect(rows[0]).toMatchObject({ depth: 0, hasChildren: true, expanded: false, posInSet: 1, setSize: 2 });
        expect(rows[1]).toMatchObject({ hasChildren: false });
    });

    it('nested and flat data give the same visible rows', () => {
        const expanded = new Set([1, 4]);
        const a = flattenTree(nested, { idField: 'id', childrenField: 'children', expanded });
        const b = flattenTree(flat, { idField: 'id', parentField: 'parent', expanded });
        expect(names(a)).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'cafe.ts', 'README']);
        expect(names(b)).toEqual(names(a));
        expect(a.map((r) => r.depth)).toEqual([0, 1, 1, 1, 2, 0]);
        expect(b.map((r) => r.parentId)).toEqual([undefined, 1, 1, 1, 4, undefined]);
        expect(a.find((r) => r.row.id === 4)).toMatchObject({ posInSet: 3, setSize: 3 });
    });

    it('sorts siblings, never across levels', () => {
        const rows = flattenTree(flat, {
            idField: 'id', parentField: 'parent', expanded: new Set([1, 4]),
            sort: [{ field: 'name', dir: 'asc' }],
        });
        expect(names(rows)).toEqual(['README', 'src', 'a.ts', 'b.ts', 'lib', 'cafe.ts']);
    });

    it("keeps a match's ancestors, expanded, and drops the rest", () => {
        const rows = flattenTree(nested, {
            idField: 'id', childrenField: 'children', expanded: new Set(),
            filter: [{ field: 'name', operator: 'contains', value: 'cafe' }],
        });
        expect(names(rows)).toEqual(['src', 'lib', 'cafe.ts']);
        expect(rows.slice(0, 2).every((r) => r.expanded)).toBe(true);
    });

    it('a row flagged with hasChildrenField shows the toggle before its children are loaded, then takes them', () => {
        const roots: Row[] = [{ id: 10, name: 'remote', more: true }];
        const before = flattenTree(roots, { idField: 'id', hasChildrenField: 'more', expanded: new Set([10]) });
        expect(before).toHaveLength(1);
        expect(before[0]).toMatchObject({ hasChildren: true, expanded: true });
        const after = flattenTree(roots, {
            idField: 'id', hasChildrenField: 'more', expanded: new Set([10]),
            loadedChildren: new Map([[10, [{ id: 11, name: 'child' }]]]),
        });
        expect(names(after)).toEqual(['remote', 'child']);
        expect(after[1]).toMatchObject({ depth: 1, parentId: 10 });
    });

    it('treats a row whose parent is missing as a root', () => {
        const rows = flattenTree([{ id: 7, name: 'orphan', parent: 99 }], { idField: 'id', parentField: 'parent', expanded: new Set() });
        expect(rows[0]).toMatchObject({ depth: 0, parentId: undefined });
    });
});
