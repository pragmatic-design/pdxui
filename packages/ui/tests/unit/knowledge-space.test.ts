import { describe, expect, it } from 'vitest';
import { arrangeSpace, createCamera, pickNote } from '../../src/knowledge-graph-3d/space';
import { createKnowledgeGraph } from '../../src/knowledge-graph/model';

const nodes = ['answer', 'memory', 'claim', 'document', 'orphan'].map((id, i) => ({ id, label: id, group: 'Team ' + i % 2 }));
const links = [
    { id: 'a', from: 'answer', to: 'memory' },
    { id: 'b', from: 'claim', to: 'answer' },
    { id: 'c', from: 'memory', to: 'document' },
    { id: 'd', from: 'memory', to: 'answer' },
    { id: 'e', from: 'memory', to: 'memory' },
];

describe('spatial knowledge graph', () => {
    it('uses depth, includes incoming and isolated notes and retains existing points across live edits', () => {
        const graph = createKnowledgeGraph({ nodes, links });
        const layout = arrangeSpace(graph.view(), 'answer');
        const points = layout.points;
        expect([...points.values()]).toEqual([...arrangeSpace(graph.view(), 'answer').points.values()]);
        expect(points.get('answer')).toEqual({ x: 0, y: 0, z: 0 });
        expect(new Set([...points.values()].map(point => point.z)).size).toBeGreaterThan(2);
        expect(points.size).toBe(5);
        graph.patch({ removeNodes: ['claim'], nodes: [{ id: 'memory', label: 'New label' }, { id: 'new', label: 'Added' }],
            links: [{ id: 'f', from: 'new', to: 'document' }] });
        const next = arrangeSpace(graph.view(), 'answer', points);
        expect(next.points.get('memory')).toBe(points.get('memory'));
        expect(next.points.get('document')).toBe(points.get('document'));
        expect(next.points.has('claim')).toBe(false);
        expect(new Set([...next.points.values()].map(p => JSON.stringify(p))).size).toBe(5);
    });

    it('frames all points after rotation, resize and reset, even in portrait', () => {
        const { points, radius } = arrangeSpace({ nodes, links });
        const camera = createCamera();
        for (const [w, h] of [[295, 430], [925, 312]]) {
            camera.resize(w, h);
            camera.fit(radius);
            for (let i = 0; i < 10; i++) {
                camera.orbit(0.61, i % 2 ? -0.5 : 0.3);
                for (const p of points.values()) {
                    const { x, y, depth } = camera.project(p);
                    expect(x).toBeGreaterThan(20);
                    expect(x).toBeLessThan(w - 20);
                    expect(y).toBeGreaterThan(20);
                    expect(y).toBeLessThan(h - 20);
                    expect(depth).toBeGreaterThan(0);
                }
            }
        }
    });

    it('projects with perspective and picks the closest visible note after a pan, orbit and zoom', () => {
        const camera = createCamera();
        camera.resize(640, 480);
        camera.fit(180);
        const first = { x: 20, y: 0, z: 40 }, last = { x: 20, y: 0, z: -40 };
        expect(camera.project(first).x).toBeGreaterThan(camera.project(last).x);
        const near = { ...first, x: 0 }, far = { ...last, x: 0 };
        const items = new Map([['near', near], ['far', far]]);
        expect(pickNote(camera, items, 320, 240, 14)).toBe('near');
        expect(pickNote(camera, items, 32, 24, 14)).toBeNull();
        camera.orbit(Math.PI / 2, 0);
        camera.pan(40, -20);
        camera.zoom(1.25);
        const at = camera.project(far);
        expect(pickNote(camera, items, at.x, at.y, 14)).toBe('far');
        camera.centre(far);
        expect(camera.project(far)).toMatchObject({ x: 320, y: 240 });
        const saved = camera.snapshot();
        camera.pan(8, 18);
        camera.zoom(4);
        camera.restore(saved);
        expect(camera.snapshot()).toEqual(saved);
    });

    it('keeps the cursor anchor fixed on zoom, clamps extreme gestures and survives an empty viewport', () => {
        const camera = createCamera();
        const origin = { x: 0, y: 0, z: 0 };
        camera.resize(0, 0);
        camera.fit(arrangeSpace({ nodes: [], links: [] }).radius);
        camera.resize(360, 400);
        camera.pan(53, 67);
        const a = camera.project(origin);
        camera.zoom(2.75, a.x, a.y);
        expect(camera.project(origin).x).toBeCloseTo(a.x);
        expect(camera.project(origin).y).toBeCloseTo(a.y);
        for (const f of [0, -1, Infinity, NaN, 1e38, 1e-38]) {
            camera.zoom(f);
            expect([...camera.matrix].every(Number.isFinite)).toBe(true);
        }
    });

    it('places a wide 10k star without an all-pairs simulation and keeps repeated frames stable', () => {
        const big = Array.from({ length: 10000 }, (_, i) => ({ id: String(i), label: String(i) }));
        const edges = big.slice(1).map(n => ({ id: n.id, from: '0', to: n.id }));
        const { points, radius } = arrangeSpace({ nodes: big, links: edges });
        expect(points.size).toBe(10000);
        expect(new Set([...points.values()].map(p => JSON.stringify(p))).size).toBe(10000);
        expect(radius).toBeLessThan(4000);
        const camera = createCamera();
        camera.fit(radius);
        const matrix = camera.matrix;
        camera.orbit(0.4, -0.25);
        expect(camera.matrix).toBe(matrix);
    });
});
