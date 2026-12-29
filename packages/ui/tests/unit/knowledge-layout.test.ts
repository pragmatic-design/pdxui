import { describe, expect, it } from 'vitest';
import { createKnowledgeGraph } from '../../src/knowledge-graph/model';
import { arrangeNotes, connectionPath } from '../../src/knowledge-graph/layout';

const nodes = ['root', 'second', 'third', 'fourth', 'isolated'].map(id => ({ id, label: id }));
const links = [
    { id: 'to', from: 'root', to: 'second' },
    { id: 'back', from: 'second', to: 'root' },
    { id: 'again', from: 'root', to: 'second' },
    { id: 'used', from: 'second', to: 'third' },
    { id: 'cites', from: 'second', to: 'fourth' },
    { id: 'self', from: 'third', to: 'third' },
];

describe('knowledge graph layout', () => {
    it('can centre any note in a cyclic network and gives parallel, reverse and self links distinct paths', () => {
        const view = createKnowledgeGraph({ nodes, links }).view();
        const layout = arrangeNotes(view, 'second');
        expect(layout.points.get('second')).toMatchObject({ x: 0, y: 0 });
        expect(layout.points.size).toBe(5);
        expect(layout.lines).toHaveLength(6);
        expect(new Set(layout.lines.map(connectionPath)).size).toBe(6);
        expect(layout.incident.get('second')).toHaveLength(5);
        expect(layout.incident.get('third')).toHaveLength(2);
        for (const line of layout.lines) expect(connectionPath(line)).not.toMatch(/NaN|Infinity/);
        const parallel = layout.lines.filter(line => line.link.from === 'root' || line.link.to === 'root');
        expect(parallel.map(line => line.bend)).toEqual([-1, 0, 1]);
    });

    it('preserves dragged coordinates across a live update and discards removed records', () => {
        const graph = createKnowledgeGraph({ nodes, links });
        const before = arrangeNotes(graph.view());
        const from = before.points.get('root')!;
        const fixed = before.lines.find(line => line.link.id === 'used')!;
        const moving = before.lines.find(line => line.link.id === 'to')!;
        const a = connectionPath(fixed), b = connectionPath(moving);
        from.x += 64;
        from.y += 15;
        expect(connectionPath(fixed)).toBe(a);
        expect(connectionPath(moving)).not.toBe(b);
        graph.patch({ removeNodes: ['isolated'], nodes: [{ id: 'new', label: 'New' }, { ...nodes[0], label: 'New root' }] });
        const after = arrangeNotes(graph.view(), undefined, before.points);
        expect(after.points.get('root')).toMatchObject({ x: from.x, y: from.y });
        expect(after.points.get('root')?.node.label).toBe('New root');
        expect(after.points.has('isolated')).toBe(false);
        expect(after.points.size).toBe(5);
    });

    it('keeps label space free for a wide fan, a deep chain and incoming records', () => {
        const notes = Array.from({ length: 160 }, (_, i) => ({ id: String(i), label: 'Note ' + i }));
        const edges = notes.slice(1).map((n, i) => ({ from: String(i < 48 ? 0 : i - 16), to: n.id, id: n.id }));
        const graph = createKnowledgeGraph({ nodes: notes.slice(0, 50), links: edges });
        const small = arrangeNotes(graph.view(), '0');
        graph.patch({ nodes: notes.slice(50) });
        const expanded = arrangeNotes(graph.view(), '0', small.points);
        const points = [...expanded.points.values()];
        expect(points).toHaveLength(160);
        const overlap = points.some((point, i) => points.slice(i + 1).some(other =>
            Math.abs(point.x - other.x) < 124 && Math.abs(point.y - other.y) < 64));
        expect(overlap).toBe(false);
        expect(expanded.bounds.width).toBeLessThan(4500);
        expect(expanded.bounds.height).toBeLessThan(3000);
    });

    it('handles arbitrary IDs and coincident points without ambiguous pair keys or invalid path data', () => {
        const rows = ['a', 'b:c', 'a:b', 'c'].map(id => ({ id, label: id }));
        const view = createKnowledgeGraph({ nodes: rows, links: [
            { id: '1', from: 'a', to: 'b:c' }, { id: '2', from: 'a:b', to: 'c' },
        ] }).view();
        const layout = arrangeNotes(view);
        expect(layout.lines.map(line => line.bend)).toEqual([0, 0]);
        const line = layout.lines[0];
        line.end.x = line.start.x;
        line.end.y = line.start.y;
        expect(connectionPath(line)).not.toMatch(/NaN|Infinity/);
        expect(arrangeNotes({ nodes: [], links: [] }).bounds).toMatchObject({ width: 1, height: 1 });
    });
});
