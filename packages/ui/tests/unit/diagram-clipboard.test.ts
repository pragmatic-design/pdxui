import { describe, expect, it } from 'vitest';
import { copyDiagram, createDiagramEditor, pasteDiagram } from '../../src/diagram/editor';
import { readDiagram, writeDiagram, type DiagramDocument } from '../../src/diagram/document';

const box = { width: 72, height: 32, x: -40, y: 80 };
const initial = (): DiagramDocument => ({
    version: 1,
    layers: [{ id: 'ops', label: 'Operations' }, { id: 'private', label: 'Internal only', hidden: true }],
    groups: [{ id: 'g', parent: 'frame', label: 'Pair' }],
    nodes: [
        { ...box, id: 'a', label: 'Check', ports: [{ id: 'out', x: 1, y: 0.25 }], parent: 'g', data: { ref: 42 } },
        { ...box, id: 'b', label: 'Ship', parent: 'g', x: 80, ports: [{ id: 'in', x: 0, y: 0.75 }] },
        { ...box, id: 'outside', label: 'Other' },
        { ...box, id: 'frame', label: 'Release', shape: 'frame', layer: 'ops', x: -60, y: 60, width: 230, height: 80 },
    ],
    links: [
        { id: 'ab', from: 'a', to: 'b', fromPort: 'out', toPort: 'in', arrow: 'both', label: 'Ready' },
        { id: 'bc', from: 'b', to: 'outside' },
        { id: 'hidden', from: 'a', to: 'b', layer: 'private' },
    ],
});

describe('diagram transfer', () => {
    it('inherits the layer when copying a child immediately after paste or insertion', () => {
        const source = createDiagramEditor(initial());
        source.select(['frame']);
        const target = createDiagramEditor();
        pasteDiagram(target, copyDiagram(source)!);
        const { nodes, layers } = target.document();
        const extra = target.addNode({ ...box, label: 'New', parent: nodes[2].id });
        target.select([nodes[0].id, extra]);
        const copied = readDiagram(copyDiagram(target)!);
        expect(copied.layers).toEqual(layers);
        expect(copied.nodes.map(n => n.layer)).toEqual([layers![0].id, layers![0].id]);
    });

    it('never reads unrelated destination edges on layered paste, undo or redo', () => {
        const source = createDiagramEditor(initial());
        source.select(['frame']);
        const text = copyDiagram(source)!;
        const dest = initial();
        let reads = 0;
        dest.links[0] = { id: 'existing', from: 'a', get to() { reads++; return 'b'; } };
        const target = createDiagramEditor(dest);
        expect(reads).toBeGreaterThan(0);
        reads = 0;
        pasteDiagram(target, text);
        target.history.undo();
        target.history.redo();
        expect(reads).toBe(0);
        const snapshot = writeDiagram(target.document());
        target.remove();
        target.history.undo();
        expect(writeDiagram(target.document())).toBe(snapshot);
        target.history.undo();
        expect(target.document()).toEqual(dest);
        target.history.redo();
        expect(writeDiagram(target.document())).toBe(snapshot);
    });

    it('copies just the selected subtree and pastes a self-contained snapshot despite collisions', () => {
        const source = createDiagramEditor(initial());
        expect(copyDiagram(source)).toBeUndefined();
        source.select(['frame']);
        const text = copyDiagram(source)!;
        const fragment = readDiagram(text);
        expect(fragment.nodes.map(n => n.id)).toEqual(['a', 'b', 'frame']);
        expect(fragment.groups).toEqual(initial().groups);
        expect(fragment.links).toEqual([initial().links[0]]);
        expect(fragment.layers).toEqual([initial().layers![0]]);
        expect(source.history.size()).toBe(0);
        source.rename('a', 'Changed');
        const original = initial();
        original.layers![0].locked = true;
        const dest = createDiagramEditor(original);
        dest.select(['outside']);
        expect(pasteDiagram(dest, text, { x: 100, y: 20 })).toBe(true);
        const pasted = dest.document();
        const [a, b, frame] = pasted.nodes.slice(4);
        const group = pasted.groups![1];
        expect(a).toMatchObject({ label: 'Check', x: 120, y: 40, parent: group.id, data: { ref: 42 } });
        expect(b).toMatchObject({ x: 240, y: 40, parent: group.id });
        expect(frame).toMatchObject({ x: 100, y: 20, layer: pasted.layers![2].id });
        expect(group.parent).toBe(frame.id);
        expect(pasted.layers![2].label).toBe('Operations');
        expect(pasted.layers![2].id).not.toBe('ops');
        expect(pasted.links[3]).toMatchObject({
            from: a.id, to: b.id, label: 'Ready', arrow: 'both', fromPort: 'out', toPort: 'in',
        });
        expect(dest.selection()).toContain(frame.id);
        const saved = writeDiagram(pasted);
        expect(dest.history.size()).toBe(1);
        dest.history.undo();
        expect(dest.document()).toEqual(original);
        expect(dest.selection()).toEqual(['outside']);
        dest.history.redo();
        expect(writeDiagram(dest.document())).toEqual(saved);
        expect(dest.move(6, 8)).toBe(true);
        expect(dest.document().nodes[4].x).toBe(126);
        expect(dest.document().nodes[0]).toBe(original.nodes[0]);
    });

    it('detaches external parents, keeps the inherited layer and avoids unrelated link reads', () => {
        const doc = initial();
        let reads = 0;
        doc.links[1] = { id: 'external', from: 'outside', get to() { reads++; return 'a'; } };
        const editor = createDiagramEditor(doc);
        reads = 0;
        editor.select(['b', 'a']);
        const fragment = readDiagram(copyDiagram(editor));
        expect(fragment.nodes.map(n => n.parent)).toEqual([undefined, undefined]);
        expect(fragment.nodes.map(n => n.layer)).toEqual(['ops', 'ops']);
        expect(fragment.groups ?? []).toHaveLength(0);
        expect(fragment.links).toEqual([doc.links[0]]);
        expect(reads).toBe(0);
    });

    it('pastes repeatedly into a blank board without aliasing, including undo to an absent layer list', () => {
        const e = createDiagramEditor(initial());
        e.select(['frame']);
        const target = createDiagramEditor();
        const text = copyDiagram(e)!;
        pasteDiagram(target, text);
        const first = target.document();
        pasteDiagram(target, text);
        const second = target.document();
        expect(second.nodes[3].data).not.toBe(first.nodes[0].data);
        expect(second.nodes[3].ports).not.toBe(first.nodes[0].ports);
        expect(second.links[1].from).toBe(second.nodes[3].id);
        expect(second.links[1].to).toBe(second.nodes[4].id);
        expect(() => writeDiagram(second)).not.toThrow();
        target.history.undo();
        expect(target.document()).toEqual(first);
        target.history.undo();
        expect(target.document()).toEqual({ version: 1, nodes: [], links: [] });
        target.history.redo();
        expect(target.document()).toEqual(first);
    });

    it('rejects invalid or protected content without changing selection, undo or redo', () => {
        const e = createDiagramEditor(initial());
        e.select(['outside']);
        e.move(8, 8);
        e.history.undo();
        const before = e.document();
        const bad = initial();
        bad.links[0].fromPort = 'missing';
        for (const text of ['hello', '{"version":2}', JSON.stringify(bad), JSON.stringify(initial())]) {
            expect(() => pasteDiagram(e, text)).toThrow();
        }
        expect(pasteDiagram(e, '{"version":1,"nodes":[],"links":[]}')).toBe(false);
        expect(() => pasteDiagram(e, copyDiagram(e)!, { x: Infinity, y: 0 })).toThrow();
        expect(e.document()).toBe(before);
        expect(e.selection()).toEqual(['outside']);
        expect(e.history.canRedo()).toBe(true);
        expect(e.history.canUndo()).toBe(false);
        const doc = initial();
        doc.nodes[1].locked = true;
        const locked = createDiagramEditor(doc);
        locked.select(['frame']);
        expect(copyDiagram(locked)).toBeUndefined();
    });
});
