import { describe, expect, it } from 'vitest';
import { createDrawing } from '../../src/drawing';
import { diagramGraph, readDiagram, writeDiagram, type DiagramDocument } from '../../src/diagram/document';

function pipeline(): DiagramDocument {
    return {
        version: 1,
        layers: [{ id: 'ops', label: 'Operations' }, { id: 'base', label: 'Backdrop', locked: true }],
        groups: [{ id: 'pair', parent: 'area' }],
        nodes: [
            { id: 'a', label: 'Check', shape: 'diamond', x: -40, y: 80, width: 90, height: 60,
                parent: 'pair', ports: [{ id: 'yes', x: 0.5, y: 1 }], data: { ref: 42, online: true } },
            { id: 'b', label: 'Ship', x: 60, y: 160, width: 120, height: 40,
                parent: 'pair', ports: [{ id: 'in', x: 0.25, y: 0 }] },
            { id: 'area', label: 'Order', shape: 'frame', x: -60, y: 30, width: 260, height: 200, layer: 'ops' },
            { id: 'key', label: 'Key', shape: 'ellipse', x: 300, y: 100, width: 80, height: 50, layer: 'base' },
        ],
        links: [{ id: 'send', from: 'a', fromPort: 'yes', to: 'b', toPort: 'in', label: 'Approved', arrow: 'end' }],
    };
}

describe('versioned diagram document', () => {
    it('can open an empty board and round trip layers, frames, ports and typed node data', () => {
        expect(readDiagram('{"version":1,"nodes":[],"links":[]}')).toEqual({ version: 1, nodes: [], links: [] });
        const doc = pipeline();
        expect(readDiagram(writeDiagram(doc))).toEqual(doc);
        expect(readDiagram(doc)).toEqual(doc);
    });

    it('opens JSON in one projection, preserving hidden links for subsequent saves', () => {
        const doc = pipeline();
        doc.links.push({ id: 'later', from: 'b', to: 'key', hidden: true });
        doc.links.push({ id: 'back', from: 'key', to: 'a', layer: 'base' });
        doc.links[0].layer = 'ops';
        const graph = diagramGraph(JSON.stringify(doc));
        expect(graph.links.map(l => l.id)).toEqual(['send', 'back']);
        expect(graph.nodes.map(n => n.id)).toEqual(['area', 'a', 'b', 'key']);
        expect(readDiagram(writeDiagram(graph.document))).toEqual(doc);
        expect(() => diagramGraph('{"version":2}')).toThrow(/version/);
    });

    it('projects named ports onto shared geometry and keeps them attached throughout a group drag', () => {
        const doc = pipeline();
        const graph = diagramGraph(doc);
        const scene = createDrawing(graph.nodes, graph.links);
        expect(scene.link('send')).toEqual({ id: 'send', start: { x: 5, y: 140 }, end: { x: 90, y: 160 } });
        const drag = scene.begin(graph.movable(['area', 'b', 'key']));
        drag.preview(32, -40);
        expect(scene.link('send')).toMatchObject({ start: { x: 37, y: 100 }, end: { x: 122, y: 120 } });
        expect(scene.node('area').x).toBe(-28);
        expect(scene.node('key').x).toBe(300);
        drag.cancel();
        expect(scene.node('a')).toEqual(expect.objectContaining({ x: -40, y: 80 }));
        expect(writeDiagram(doc)).toBe(writeDiagram(pipeline()));
    });

    it('captures visible positions for storage without dropping hidden data or mutating the source', () => {
        const doc = pipeline();
        doc.layers![1].hidden = true;
        doc.links.push({ id: 'hidden', from: 'key', to: 'b' });
        const graph = diagramGraph(doc);
        const scene = createDrawing(graph.nodes, graph.links);
        const drag = scene.begin(graph.movable(['pair']));
        drag.preview(18, 9);
        const entry = drag.commit()!;
        const stored = writeDiagram(graph.snapshot(scene));
        const opened = diagramGraph(stored);
        expect(opened.document.nodes[0]).toEqual({ ...doc.nodes[0], x: -22, y: 89 });
        expect(opened.document.nodes[3]).toEqual(doc.nodes[3]);
        expect(opened.document.links).toEqual(doc.links);
        expect(doc.nodes[0].x).toBe(-40);
        entry.undo();
        expect(graph.snapshot(scene)).toEqual(doc);
        entry.redo();
        expect(writeDiagram(graph.snapshot(scene))).toBe(stored);
    });

    it('hides descendants and their links, and respects a locked ancestor even for explicit selections', () => {
        const doc = pipeline();
        doc.layers![0].locked = true;
        expect(diagramGraph(doc).movable(['a', 'b', 'area'])).toEqual([]);
        doc.layers![0].hidden = true;
        const graph = diagramGraph(doc);
        expect(graph.nodes.map(n => n.id)).toEqual(['key']);
        expect(graph.links).toEqual([]);
        expect(doc.links).toHaveLength(1);
    });

    it('preserves labels as plain text and resolves IDs without property-name collisions', () => {
        const doc = pipeline();
        doc.nodes[0].label = '<b>Review</b> → 受注';
        doc.nodes[1].id = doc.links[0].to = '__proto__';
        expect(readDiagram(writeDiagram(doc))).toEqual(doc);
        expect(diagramGraph(doc).links[0].to).toBe('__proto__');
    });

    it('rejects unknown versions, malformed JSON and silent field loss', () => {
        expect(() => readDiagram('{')).toThrow(SyntaxError);
        expect(() => readDiagram({ ...pipeline(), version: 2 })).toThrow(/version/);
        expect(() => readDiagram({ ...pipeline(), extensions: [] })).toThrow(/extensions/);
        expect(() => readDiagram({ version: 1, nodes: [], links: {} })).toThrow(/links/);
    });

    const invalid: [string, (doc: DiagramDocument) => void][] = [
        ['nodes[1].id', d => { d.nodes[1].id = 'a'; }],
        ['nodes[0].layer', d => { d.nodes[0].layer = 'missing'; }],
        ['nodes[0].width', d => { d.nodes[0].width = 0; }],
        ['nodes[0].x', d => { d.nodes[0].x = Infinity; }],
        ['nodes[0].ports[0].y', d => { d.nodes[0].ports![0].y = -1; }],
        ['nodes[0].ports[1].id', d => { d.nodes[0].ports!.push({ id: 'yes', x: 0, y: 1 }); }],
        ['nodes[0].data.ref', d => { d.nodes[0].data!.ref = NaN; }],
        ['nodes[0].parent', d => { d.nodes[0].parent = 'b'; }],
        ['links[0].to', d => { d.links[0].to = 'gone'; }],
        ['links[0].fromPort', d => { d.links[0].fromPort = 'in'; }],
        ['links[0].toPort', d => { d.links[0].toPort = 'out'; }],
        ['layers[1].id', d => { d.layers![1].id = 'ops'; }],
    ];
    it.each(invalid)('reports the exact path %s on input and save', (path, change) => {
        const doc = pipeline();
        change(doc);
        expect(() => readDiagram(doc)).toThrow(path);
        expect(() => writeDiagram(doc)).toThrow(path);
    });

    it('accepts cyclic flow but rejects cyclic containment without recursion', () => {
        const doc = pipeline();
        doc.links.push({ id: 'again', from: 'b', to: 'a' });
        expect(readDiagram(writeDiagram(doc))).toEqual(doc);
        doc.nodes[2].parent = 'pair';
        expect(() => readDiagram(doc)).toThrow(/cycle/i);
        const groups = Array.from({ length: 10_000 }, (_, i) => ({ id: 'g' + i, parent: 'g' + (i + 1) }));
        const deep = { ...pipeline(), groups: [...groups, { id: 'g10000' }, { id: 'pair', parent: 'g0' }] };
        expect(diagramGraph(deep).movable(['g0']).sort()).toEqual(['a', 'b']);
    });
});
