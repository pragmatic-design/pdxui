import { describe, expect, it, vi } from 'vitest';
import { batch, clearComponentStrings, setLocaleStrings } from '@pdxui/core';
import { attachDiagramEditor, createDiagramEditor, diagramResize } from '../../src/diagram/editor';
import { writeDiagram, type DiagramDocument } from '../../src/diagram/document';

const box = { width: 100, height: 40, x: 0, y: 0 };
function plan(): DiagramDocument {
    return {
        version: 1,
        layers: [{ id: 'bg', label: 'Background', locked: true }],
        nodes: [
            { ...box, id: 'a', label: 'Design', ports: [{ id: 'out', x: 1, y: 0.5 }] },
            { ...box, id: 'b', label: 'Build', x: 200, y: 64, width: 60 },
            { ...box, id: 'c', label: 'Ship', x: 400, layer: 'bg' },
        ],
        links: [
            { id: 'ab', from: 'a', fromPort: 'out', to: 'b', arrow: 'end', label: 'Approved' },
            { id: 'bc', from: 'b', to: 'c' },
        ],
    };
}

describe('diagram commands', () => {
    it('resizes around the opposite corner in one edit, including position, ports and undo', () => {
        const original = plan();
        const editor = createDiagramEditor(original);
        editor.select(['a']);
        expect(editor.resize('a', 132, 64, { x: -32, y: -24 })).toBe(true);
        const resized = editor.document();
        expect(resized.nodes[0]).toEqual({ ...original.nodes[0], width: 132, height: 64, x: -32, y: -24 });
        expect(resized.links).toBe(original.links);
        expect(editor.resize('a', 132, 64, { x: -32, y: -24 })).toBe(false);
        expect(editor.resize('c', 72, 32, { x: 8, y: 8 })).toBe(false);
        expect(() => editor.resize('a', 86, 54, { x: Infinity, y: 0 })).toThrow();
        expect(editor.history.size()).toBe(1);
        editor.history.undo();
        expect(editor.document()).toEqual(original);
        editor.history.redo();
        expect(editor.document()).toEqual(resized);
    });

    it('builds a diagram from nothing and validates a connection before publishing it', () => {
        const e = createDiagramEditor();
        const from = e.addNode({ ...box, label: 'First', ports: [{ id: 'go', x: 1, y: 0.25 }] });
        const to = e.addNode({ ...box, label: 'Second', x: 160 });
        expect(e.selection()).toEqual([to]);
        const before = e.document();
        expect(() => e.connect({ from, to, fromPort: 'unknown' })).toThrow(/port/i);
        expect(e.document()).toBe(before);
        expect(e.history.size()).toBe(2);
        const id = e.connect({ from, to, fromPort: 'go', arrow: 'end' });
        const saved = writeDiagram(e.document());
        e.disconnect(id);
        expect(e.document().links).toEqual([]);
        e.history.undo();
        expect(writeDiagram(e.document())).toBe(saved);
        e.history.undo();
        e.history.undo();
        expect(e.selection()).toEqual([from]);
        e.history.undo();
        expect(e.document()).toEqual({ version: 1, nodes: [], links: [] });
        for (let i = 0; i < 3; i++) expect(e.history.redo()).toBe(true);
        expect(writeDiagram(e.document())).toBe(saved);
    });

    it('duplicates a selection with its internal edges and restores both selection and stable IDs', () => {
        const doc = plan();
        const e = createDiagramEditor(doc);
        e.select(['b', 'a', 'b', 'missing', 'c']);
        expect(e.selection()).toEqual(['b', 'a']);
        e.duplicate(16, 8);
        const copy = e.document();
        const [a, b] = copy.nodes.slice(3);
        expect(a).toMatchObject({ label: 'Design', x: 16, y: 8, ports: doc.nodes[0].ports });
        expect(b).toMatchObject({ label: 'Build', x: 216, y: 72 });
        expect(copy.links).toHaveLength(3);
        expect(copy.links[2]).toMatchObject({ from: a.id, to: b.id, label: 'Approved', fromPort: 'out' });
        expect(e.selection()).toEqual([b.id, a.id]);
        e.history.undo();
        expect(e.document()).toEqual(doc);
        expect(e.selection()).toEqual(['b', 'a']);
        e.history.redo();
        expect(e.document()).toEqual(copy);
        expect(doc.nodes).toHaveLength(3);
    });

    it('removes incident links atomically, restores array order and discards a stale redo branch', () => {
        const doc = plan();
        const e = createDiagramEditor(writeDiagram(doc));
        e.select(['b']);
        e.remove();
        expect(e.document().links).toHaveLength(0);
        expect(e.selection()).toEqual([]);
        e.history.undo();
        expect(e.document()).toEqual(doc);
        expect(e.selection()).toEqual(['b']);
        e.rename('b', 'Compile');
        expect(e.history.canRedo()).toBe(false);
        e.history.undo();
        expect(e.document()).toEqual(doc);
    });

    it('copies nested frame members and their group hierarchy without orphaning protected children', () => {
        const doc = plan();
        doc.nodes.push({ ...box, id: 'f', shape: 'frame', label: 'Work' });
        doc.groups = [{ id: 'g', parent: 'f' }];
        doc.nodes[0].parent = 'g';
        doc.nodes[1].parent = 'g';
        const e = createDiagramEditor(doc);
        e.select(['f']);
        e.duplicate();
        const copy = e.document();
        const cloned = copy.groups![1];
        expect(cloned.parent).toEqual(e.selection()[0]);
        expect(copy.nodes.slice(4, 6).map(n => n.parent)).toEqual([cloned.id, cloned.id]);
        expect(copy.links).toHaveLength(3);
        e.remove();
        expect(e.document()).toEqual(doc);
        e.history.undo();
        expect(e.document()).toEqual(copy);

        const protectedDoc = plan();
        protectedDoc.nodes.push({ ...box, id: 'f', shape: 'frame', label: 'Work' });
        protectedDoc.nodes[2].parent = 'f';
        const other = createDiagramEditor(protectedDoc);
        other.select(['f']);
        expect(other.remove()).toBe(false);
        expect(other.document()).toBe(protectedDoc);
        expect(other.history.size()).toBe(0);
    });

    it('moves and aligns by actual bounds, with no history noise and no edits to locked layers', () => {
        const doc = plan();
        const e = createDiagramEditor(doc);
        e.select(['a', 'b', 'c']);
        e.move(8, 24);
        e.align('right');
        const [a, b, c] = e.document().nodes;
        expect(a.x + a.width).toBe(b.x + b.width);
        expect(b.x).toBe(208);
        expect(c).toBe(doc.nodes[2]);
        e.align('right');
        e.move(0, 0);
        e.resize('c', 180, 90);
        expect(() => e.resize('b', -1, 200)).toThrow();
        expect(e.history.size()).toBe(2);
        e.resize('a', 150, 72);
        expect(e.document().nodes[0]).toMatchObject({ width: 150, height: 72 });
        for (let i = 0; i < 3; i++) e.history.undo();
        expect(e.document()).toEqual(doc);
    });

    it('checks inherited protection before creating members or linking to hidden endpoints', () => {
        const doc = plan();
        doc.groups = [{ id: 'outside', layer: 'bg' }, { id: 'inside', parent: 'outside' }];
        doc.nodes[1].hidden = true;
        const e = createDiagramEditor(doc);
        expect(() => e.addNode({ ...box, label: 'No', parent: 'inside' })).toThrow(/protected/i);
        expect(() => e.connect({ from: 'a', to: 'b' })).toThrow(/hidden/i);
        expect(e.history.size()).toBe(0);
        expect(e.document()).toBe(doc);
    });

    it('aligns a frame as a unit even when its children also belong to the selection', () => {
        const doc = plan();
        doc.nodes.push({ ...box, id: 'f', shape: 'frame', label: 'Work', y: 120 });
        doc.nodes[1].parent = 'f';
        const e = createDiagramEditor(doc);
        e.select(['f', 'b', 'a']);
        e.align('top');
        const nodes = e.document().nodes;
        expect(nodes[3].y).toBe(0);
        expect(nodes[1].y).toBe(-56);
        e.history.undo();
        expect(e.document()).toEqual(doc);
    });

    it('does not visit unrelated links when adding, connecting, duplicating or replaying an edit', () => {
        const doc = plan();
        let reads = 0;
        const observed = doc.links[1];
        doc.links[1] = {
            ...observed,
            get from() { reads++; return observed.from; },
            get to() { reads++; return observed.to; },
        };
        const e = createDiagramEditor(doc);
        expect(reads).toBeGreaterThan(0);
        reads = 0;
        const added = e.addNode({ ...box, label: 'New' });
        e.connect({ from: 'a', to: added, fromPort: 'out' });
        e.select(['a', added]);
        e.duplicate();
        e.history.undo();
        e.history.redo();
        expect(e.document().links).toHaveLength(4);
        expect(reads).toBe(0);
    });

    it('keeps indexes consistent on invalid edits and on a new branch after undo', () => {
        const e = createDiagramEditor(plan());
        const original = e.document();
        expect(() => e.connect({ id: 'reserved', from: 'a', fromPort: 'bad', to: 'b' })).toThrow();
        expect(() => e.addNode({ ...box, id: 'reserved', label: 'Invalid', width: 0 })).toThrow();
        expect(() => e.addNode({ ...box, id: 'ab', label: 'Duplicate' })).toThrow();
        expect(() => e.addNode({ ...box, id: 'reserved', label: 'Invalid', parent: 'a' })).toThrow();
        expect(e.document()).toBe(original);
        expect(e.history.size()).toBe(0);
        e.addNode({ ...box, id: 'reserved', label: 'Valid' });
        e.history.undo();
        e.connect({ id: 'reserved', from: 'a', fromPort: 'out', to: 'b' });
        e.select(['a', 'b']);
        expect(() => e.duplicate(Infinity, 0)).toThrow();
        expect(e.history.size()).toBe(1);
        e.duplicate();
        const saved = writeDiagram(e.document());
        e.remove();
        e.history.undo();
        expect(writeDiagram(e.document())).toBe(saved);
        e.history.undo();
        expect(e.document().links.at(-1)?.id).toBe('reserved');
        e.history.undo();
        expect(e.document()).toEqual(original);
    });

    it('keeps hidden content and locked edges safe across deletion and duplication', () => {
        const doc = plan();
        doc.links[0].layer = 'bg';
        doc.nodes[1].hidden = true;
        const e = createDiagramEditor(doc);
        e.select(['a', 'b', 'c']);
        expect(e.selection()).toEqual(['a']);
        expect(e.remove()).toBe(false);
        expect(e.disconnect('ab')).toBe(false);
        e.duplicate();
        expect(e.document().links).toEqual(doc.links);
        expect(e.document().nodes).toHaveLength(4);
        e.history.undo();
        expect(e.document()).toEqual(doc);
    });
});

describe('editor tools', () => {
    it('releases scene tools once per rebuild and leaves them attached for moves', () => {
        const host = document.createElement('div');
        const editor = createDiagramEditor(plan());
        const calls: string[] = [];
        const surface = attachDiagramEditor(host, editor, {
            label: 'Work', step: 8,
            tools: [({ groups, paths, labels, view, step }) => {
                expect(groups.get('a')).toBe(view.svg.querySelector('[data-node="a"]'));
                expect(paths.get('ab')).toBe(view.svg.querySelector('[data-link="ab"]'));
                expect(labels.get('ab')).toBe(view.svg.querySelector('[data-link-label="ab"]'));
                expect(step).toBe(8);
                const name = groups.get('a')!.getAttribute('aria-label');
                calls.push('attach ' + name);
                return () => calls.push('release ' + name);
            }],
        });
        editor.select(['a']);
        editor.move(8, -8);
        expect(calls).toEqual(['attach Design']);
        editor.rename('a', 'Ship');
        surface.dispose();
        surface.dispose();
        expect(calls).toEqual(['attach Design', 'release Design', 'attach Ship', 'release Ship']);
    });

    it('updates the accessible name of a selected resize handle on locale changes', async () => {
        const host = document.createElement('div');
        const editor = createDiagramEditor(plan());
        const surface = attachDiagramEditor(host, editor, { label: 'Workflow', tools: [diagramResize()] });
        const label = () => host.querySelector('[data-resize="se"]')?.getAttribute('aria-label');
        try {
            editor.select(['a']);
            await vi.waitFor(() => expect(label()).toBe('Resize Design, bottom right'));
            const handle = host.querySelector('[data-resize="se"]');
            setLocaleStrings({ 'diagram-resize': { se: 'Ridimensiona {name} in basso a destra' } });
            await vi.waitFor(() => expect(label()).toBe('Ridimensiona Design in basso a destra'));
            expect(host.querySelector('[data-resize="se"]') === handle).toBe(true);
        } finally {
            surface.dispose();
            clearComponentStrings();
        }
    });

    it('validates resize limits before mounting', () => {
        expect(() => diagramResize({ minWidth: NaN })).toThrow(RangeError);
        expect(() => diagramResize({ minHeight: 0 })).toThrow(RangeError);
    });
});

describe('retaining editor shapes', () => {
    it('replaces a shape when an id is reused in the same update', async () => {
        const host = document.createElement('div');
        const e = createDiagramEditor();
        const node = { ...box, id: 'step', label: 'Next' };
        e.addNode(node);
        const surface = attachDiagramEditor(host, e, { label: 'Workflow' });
        batch(() => {
            e.remove();
            e.addNode({ ...node, shape: 'diamond', locked: true });
        });
        await Promise.resolve();
        expect(surface.svg.querySelector('polygon')).not.toBeNull();
        expect(surface.svg.querySelector('[role="button"]')).toBeNull();
        surface.dispose();
    });

    it('keeps unchanged shapes, links and text mounted across inserts, undo and removal', async () => {
        const host = document.createElement('div');
        const e = createDiagramEditor(plan());
        const surface = attachDiagramEditor(host, e, { label: 'Work' });
        const svg = surface.svg;
        const a = svg.querySelector('[data-node="a"]');
        const ab = svg.querySelector('[data-link="ab"]');
        const label = svg.querySelector('[data-link-label="ab"]');
        const check = () => {
            expect(surface.svg === svg).toBe(true);
            expect(svg.querySelector('[data-node="a"]') === a).toBe(true);
            expect(svg.querySelector('[data-link="ab"]') === ab).toBe(true);
            expect(svg.querySelector('[data-link-label="ab"]') === label).toBe(true);
        };
        e.select(['b', 'a']);
        e.duplicate();
        await Promise.resolve();
        check();
        expect(svg.querySelectorAll('[data-node]')).toHaveLength(5);
        e.history.undo();
        await Promise.resolve();
        check();
        expect(svg.querySelectorAll('[data-node]')).toHaveLength(3);
        e.history.redo();
        await Promise.resolve();
        e.remove();
        await Promise.resolve();
        check();
        e.rename('b', 'Test');
        await Promise.resolve();
        expect(svg.querySelector('[data-link="ab"]')?.getAttribute('aria-label')).toContain('Test');
        expect(svg.querySelector('[data-node="a"]') === a).toBe(true);
        surface.dispose();
        expect(host.childNodes).toHaveLength(0);
    });

    it('inserts a new background frame before existing shapes without rerunning custom renderers', async () => {
        const host = document.createElement('div');
        const calls: string[] = [];
        const e = createDiagramEditor(plan());
        const surface = attachDiagramEditor(host, e, { label: 'Work', renderNode(group, node) {
            calls.push(node.id);
            group.textContent = node.label;
        } });
        const order = () => Array.from(surface.svg.querySelectorAll('[data-node]'), n => n.getAttribute('data-node'));
        e.select(['b']);
        e.move(8, -8);
        await Promise.resolve();
        e.addNode({ ...box, id: 'f', shape: 'frame', label: 'New' });
        await Promise.resolve();
        expect(order()).toEqual(['f', 'a', 'b', 'c']);
        expect(calls).toEqual(['a', 'b', 'c', 'f']);
        e.history.undo();
        await Promise.resolve();
        expect(order()).toEqual(['a', 'b', 'c']);
        expect(calls).toHaveLength(4);
        surface.dispose();
    });
});
