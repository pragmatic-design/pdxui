// pdx-tree as a view the application drives (part of #1710): `selected` is a model, so a page can
// mark the node it shows (a folder pane marks the folder open beside it), and `reload`, `expand`
// and `collapse` let it follow changes the tree cannot see — a folder made, a path opened elsewhere.

import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/tree/pdx-tree.pdx';

type Node = { id: string; label: string; isBranch?: boolean; children?: Node[] };
type Tree = HTMLElement & {
    nodes: Node[];
    selected: string[];
    selectionMode: string;
    loadChildren: ((n: Node) => Promise<Node[]>) | null;
    defaultExpandAll: boolean;
    reload(id?: string): Promise<void>;
    expand(id: string): Promise<void>;
    collapse(id: string): void;
};

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/** A lazy file tree: each folder's children come from `folders`, which a test may change. */
function lazy(folders: Record<string, Node[]>) {
    const calls: string[] = [];
    const loader = async (n: Node) => { calls.push(n.id); return (folders[n.id] ?? []).map((c) => ({ ...c })); };
    return { calls, loader };
}

async function mount(props: Partial<Tree>): Promise<Tree> {
    document.body.innerHTML = '';
    const el = document.createElement('pdx-tree') as Tree;
    Object.assign(el, props);
    document.body.appendChild(el);
    await frame();
    return el;
}

const row = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[role="treeitem"][data-node-id="${id}"]`);
const ids = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[role="treeitem"]')].map((r) => r.dataset.nodeId);

beforeEach(() => { document.body.innerHTML = ''; });

describe('pdx-tree — selected is a model', () => {
    const NODES: Node[] = [{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] }, { id: 'b', label: 'B' }];

    it('marks what the application selects, and follows it when it changes', async () => {
        const el = await mount({ nodes: NODES, selectionMode: 'single', defaultExpandAll: true, selected: ['a1'] });
        expect(row(el, 'a1')?.getAttribute('aria-selected')).toBe('true');
        expect(row(el, 'b')?.getAttribute('aria-selected')).toBe('false');
        const before = row(el, 'a1');
        el.selected = ['b'];
        await frame();
        expect(row(el, 'b')?.getAttribute('aria-selected')).toBe('true');
        expect(row(el, 'a1')?.getAttribute('aria-selected')).toBe('false');
        expect(row(el, 'a1'), 'the rows were built again').toBe(before);
    });

    it('a click writes it and says so with selected-change, and pdx-select still fires', async () => {
        const el = await mount({ nodes: NODES, selectionMode: 'multiple', defaultExpandAll: true, selected: ['a1'] });
        const changes: unknown[] = [];
        const selects: unknown[] = [];
        el.addEventListener('selected-change', (e) => changes.push((e as CustomEvent).detail.value));
        el.addEventListener('pdx-select', (e) => selects.push((e as CustomEvent).detail.selected));
        row(el, 'b')!.click();
        expect(el.selected).toEqual(['a1', 'b']);
        expect(changes).toEqual([['a1', 'b']]);
        expect(selects).toEqual([['a1', 'b']]);
    });
});

describe('pdx-tree — reload, expand and collapse', () => {
    it('expand loads a lazy branch, opens it, and resolves once its rows are there', async () => {
        const { loader } = lazy({ docs: [{ id: 'specs', label: 'specs', isBranch: true }], specs: [{ id: 'v1', label: 'v1' }] });
        const el = await mount({ nodes: [{ id: 'docs', label: 'docs', isBranch: true }], loadChildren: loader });
        await el.expand('docs');
        expect(row(el, 'docs')?.getAttribute('aria-expanded')).toBe('true');
        await el.expand('specs');
        expect(ids(el)).toEqual(['docs', 'specs', 'v1']);
        el.collapse('docs');
        expect(ids(el)).toEqual(['docs']);
        expect(row(el, 'docs')?.getAttribute('aria-expanded')).toBe('false');
    });

    it('reload asks again for an open branch and draws what it has now, in place', async () => {
        const folders: Record<string, Node[]> = { docs: [{ id: 'old', label: 'old' }] };
        const { calls, loader } = lazy(folders);
        const el = await mount({ nodes: [{ id: 'docs', label: 'docs', isBranch: true }, { id: 'other', label: 'other' }], loadChildren: loader });
        await el.expand('docs');
        const docsRow = row(el, 'docs');
        folders.docs = [{ id: 'old', label: 'old' }, { id: 'made', label: 'made' }];
        await el.reload('docs');
        expect(calls).toEqual(['docs', 'docs']);
        expect(ids(el)).toEqual(['docs', 'old', 'made', 'other']);
        expect(row(el, 'docs'), 'the branch row was built again').toBe(docsRow);
    });

    it('reload of a closed branch forgets its children, so the next open asks again', async () => {
        const folders: Record<string, Node[]> = { docs: [{ id: 'old', label: 'old' }] };
        const { calls, loader } = lazy(folders);
        const el = await mount({ nodes: [{ id: 'docs', label: 'docs', isBranch: true }], loadChildren: loader });
        await el.expand('docs');
        el.collapse('docs');
        folders.docs = [{ id: 'new', label: 'new' }];
        await el.reload();
        expect(calls).toEqual(['docs']);
        await el.expand('docs');
        expect(calls).toEqual(['docs', 'docs']);
        expect(ids(el)).toEqual(['docs', 'new']);
    });

    it('a reload that fails keeps the children it had and says why', async () => {
        let fail = false;
        const loader = async () => { if (fail) throw new Error('offline'); return [{ id: 'kept', label: 'kept' }]; };
        const el = await mount({ nodes: [{ id: 'docs', label: 'docs', isBranch: true }], loadChildren: loader });
        await el.expand('docs');
        const errors: unknown[] = [];
        el.addEventListener('pdx-load-error', (e) => errors.push((e as CustomEvent).detail.id));
        fail = true;
        await el.reload('docs');
        expect(errors).toEqual(['docs']);
        expect(ids(el)).toEqual(['docs', 'kept']);
        // Kept, not only still drawn: closed and opened again, the branch shows them without asking.
        el.collapse('docs');
        await el.expand('docs');
        expect(ids(el)).toEqual(['docs', 'kept']);
        expect(errors).toEqual(['docs']);
    });
});
