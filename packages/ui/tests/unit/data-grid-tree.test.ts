// pdx-data-grid tree data (#1670): nested (`tree-children`) or flat (`tree-parent`) rows drawn as a
// treegrid. Expand and collapse change the rows; a sort orders siblings; a filter keeps the
// ancestors of a match; children load on first open; Right and Left open, close and climb.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import { createDataSource } from '@pdxui/core';
import '../../src/data-grid/pdx-data-grid.pdx';

type Grid = HTMLElement & Record<string, any>;
type Row = { id: number; name: string; size: number; parent?: number | null; children?: Row[]; more?: boolean };

const NESTED: Row[] = [
    { id: 1, name: 'src', size: 30, children: [
        { id: 2, name: 'b.ts', size: 10 },
        { id: 3, name: 'a.ts', size: 20 },
        { id: 4, name: 'lib', size: 5, children: [{ id: 5, name: 'cafe.ts', size: 5 }] },
    ] },
    { id: 6, name: 'README', size: 1 },
];

const FLAT: Row[] = [
    { id: 1, name: 'src', parent: null, size: 30 },
    { id: 2, name: 'b.ts', parent: 1, size: 10 },
    { id: 3, name: 'a.ts', parent: 1, size: 20 },
    { id: 4, name: 'lib', parent: 1, size: 5 },
    { id: 5, name: 'cafe.ts', parent: 4, size: 5 },
    { id: 6, name: 'README', parent: null, size: 1 },
];

const COLS = [{ field: 'name', header: 'Name' }, { field: 'size', header: 'Size', type: 'number' }];

async function mount(props: Record<string, unknown>): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    el.columns = COLS;
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

const shown = (el: Element) =>
    [...el.querySelectorAll('.pdx-dg-body .pdx-dg-row')].map(r => r.querySelector('[data-field="name"]')!.textContent!.trim());
const rowOf = (el: Element, id: number) => el.querySelector(`.pdx-dg-body .pdx-dg-row[data-row-id="${id}"]`) as HTMLElement;
const toggleOf = (el: Element, id: number) => rowOf(el, id).querySelector('.pdx-dg-tree-toggle') as HTMLButtonElement;

async function settle() { await tick(40); await tick(20); }

beforeEach(cleanup);

describe('pdx-data-grid tree data (#1670)', () => {
    it('keeps ancestors in a local source without changing the filtered rows of another view', async () => {
        const source = createDataSource(FLAT);
        const el = await mount({ source, treeParent: 'parent' });
        source.patch(4, { name: 'helpers' });
        source.setFilter([{ field: 'name', operator: 'contains', value: 'cafe' }]);
        await settle();
        expect(source.data().map(row => row.name)).toEqual(['cafe.ts']);
        expect(shown(el)).toEqual(['src', 'helpers', 'cafe.ts']);
        expect(rowOf(el, 5).getAttribute('aria-level')).toBe('3');
        source.cancelChanges();
        await settle();
        expect(shown(el)).toEqual(['src', 'lib', 'cafe.ts']);
        source.patch(4, { name: 'renamed' });
        await settle();
        expect(shown(el)).toEqual(['src', 'renamed', 'cafe.ts']);
        expect(source.data().map(row => row.name)).toEqual(['cafe.ts']);
        await source.sync();
        source.setFilter([]);
        await settle();
        expect(shown(el)).toEqual(['src', 'README']);
        expect(source.getById(4)?.name).toBe('renamed');
        source.dispose();
    });

    it('draws the roots of nested data, as a treegrid with levels', async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        expect(shown(el)).toEqual(['src', 'README']);
        expect(el.querySelector('[data-part="grid"]')!.getAttribute('role')).toBe('treegrid');
        const src = rowOf(el, 1);
        expect(src.getAttribute('aria-level')).toBe('1');
        expect(src.getAttribute('aria-expanded')).toBe('false');
        expect(src.getAttribute('aria-setsize')).toBe('2');
        expect(rowOf(el, 6).hasAttribute('aria-expanded'), 'a leaf has no expanded state').toBe(false);
    });

    it('the toggle opens and closes a row, and says so in events', async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        const events: string[] = [];
        el.addEventListener('pdx-row-expand', (e) => events.push(`+${(e as CustomEvent).detail.id}`));
        el.addEventListener('pdx-row-collapse', (e) => events.push(`-${(e as CustomEvent).detail.id}`));
        toggleOf(el, 1).click();
        await settle();
        expect(shown(el)).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'README']);
        expect(rowOf(el, 2).getAttribute('aria-level')).toBe('2');
        expect(rowOf(el, 1).getAttribute('aria-expanded')).toBe('true');
        toggleOf(el, 1).click();
        await settle();
        expect(shown(el)).toEqual(['src', 'README']);
        expect(events).toEqual(['+1', '-1']);
    });

    it('flat data gives the same rows as nested data', async () => {
        const nested = await mount({ data: NESTED, treeChildren: 'children', treeExpanded: [1, 4] });
        const a = shown(nested);
        cleanup();
        const flat = await mount({ data: FLAT, treeParent: 'parent', treeExpanded: [1, 4] });
        expect(shown(flat)).toEqual(a);
        expect(a).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'cafe.ts', 'README']);
    });

    it('a sort orders siblings and keeps children under their parent', async () => {
        const el = await mount({ data: FLAT, treeParent: 'parent', treeExpanded: [1] });
        el.grid.sort('name', 'asc');
        await settle();
        expect(shown(el)).toEqual(['README', 'src', 'a.ts', 'b.ts', 'lib']);
    });

    it("a filter keeps a match's ancestors, open", async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        el.grid.source.setFilter([{ field: 'name', operator: 'contains', value: 'cafe' }]);
        await settle();
        expect(shown(el)).toEqual(['src', 'lib', 'cafe.ts']);
    });

    it('loads a flagged row\'s children once, on first open', async () => {
        const loadChildren = vi.fn(async (row: Row) => [{ id: 100 + row.id, name: `child of ${row.name}`, size: 1 }]);
        const el = await mount({
            data: [{ id: 1, name: 'remote', size: 0, more: true }],
            treeChildren: 'children', treeHasChildren: 'more', loadChildren,
        });
        expect(toggleOf(el, 1), 'a flagged row shows a toggle before it has children').not.toBeNull();
        toggleOf(el, 1).click();
        await settle();
        expect(shown(el)).toEqual(['remote', 'child of remote']);
        toggleOf(el, 1).click();
        await settle();
        toggleOf(el, 1).click();
        await settle();
        expect(loadChildren).toHaveBeenCalledTimes(1);
    });

    it('Right opens a row, Left closes it, Left on a child goes to its parent', async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        const key = (target: HTMLElement, k: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
        toggleOf(el, 1).focus();
        key(toggleOf(el, 1), 'ArrowRight');
        await settle();
        expect(shown(el)).toContain('b.ts');
        const childCell = rowOf(el, 2).querySelector('[data-field="name"]') as HTMLElement;
        childCell.focus();
        key(childCell, 'ArrowLeft');
        await settle();
        const active = document.activeElement as HTMLElement;
        expect(active.closest('.pdx-dg-row')?.getAttribute('data-row-id'), 'Left on a child moves to its parent').toBe('1');
        key(toggleOf(el, 1), 'ArrowLeft');
        await settle();
        expect(shown(el)).toEqual(['src', 'README']);
    });

    it('with a stateKey, the rows left open are open again in the next grid', async () => {
        localStorage.removeItem('pdx-grid-tree-test-tree');
        const first = await mount({ data: NESTED, treeChildren: 'children', stateKey: 'tree-test' });
        toggleOf(first, 1).click();
        await settle();
        cleanup();
        const second = await mount({ data: NESTED, treeChildren: 'children', stateKey: 'tree-test' });
        expect(shown(second)).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'README']);
        localStorage.removeItem('pdx-grid-tree-test-tree');
    });

    it('the footer counts every record of the tree, not only the roots', async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        expect(el.querySelector('.pdx-dg-footer-info')!.textContent).toBe('6 rows');
        el.grid.source.setFilter([{ field: 'name', operator: 'contains', value: 'cafe' }]);
        await settle();
        expect(el.querySelector('.pdx-dg-footer-info')!.textContent, 'a match and its two ancestors').toBe('3 rows');
    });

    it('preserves the level and disclosure controls for each virtual tree row', async () => {
        const el = await mount({ data: FLAT, treeParent: 'parent', virtualScroll: true, treeExpanded: [1] });
        expect(rowOf(el, 2).getAttribute('aria-level')).toBe('2');
        expect(rowOf(el, 1).getAttribute('aria-expanded')).toBe('true');
        toggleOf(el, 1).click();
        await settle();
        expect(shown(el)).toEqual(['src', 'README']);
        expect(rowOf(el, 1).getAttribute('aria-expanded')).toBe('false');
        toggleOf(el, 1).click();
        await settle();
        expect(shown(el)).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'README']);
        expect(rowOf(el, 4).getAttribute('aria-expanded')).toBe('false');
    });

    it('expandAll and collapseAll open and close every level', async () => {
        const el = await mount({ data: NESTED, treeChildren: 'children' });
        el.expandAll();
        await settle();
        expect(shown(el)).toEqual(['src', 'b.ts', 'a.ts', 'lib', 'cafe.ts', 'README']);
        el.collapseAll();
        await settle();
        expect(shown(el)).toEqual(['src', 'README']);
    });
});
