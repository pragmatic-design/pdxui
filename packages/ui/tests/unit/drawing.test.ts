import { describe, expect, it } from 'vitest';
import { createDrawing, documentPoint, viewPoint, zoomAt, type DrawingChange } from '../../src/drawing';

const nodes = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, x: i * 120, y: 0, width: 80, height: 40 }));
const links = [
    { id: 'ab', from: 'a', to: 'b' },
    { id: 'bc', from: 'b', to: 'c', start: { x: 0.5, y: 1 } },
    { id: 'cd', from: 'c', to: 'd' },
];

describe('drawing coordinates', () => {
    it('anchors zoom at the same document point across scroll offsets and fractional scales', () => {
        const at = viewPoint({ clientX: 38, clientY: 72 }, { left: 18, top: -20 });
        expect(at).toEqual({ x: 20, y: 92 });
        const view = { x: 12, y: 22, scale: 0.25 };
        expect(documentPoint(zoomAt(view, at, 4), at)).toEqual({ x: 32, y: 280 });
        expect(() => zoomAt(view, at, 0)).toThrow(RangeError);
        expect(() => documentPoint({ ...view, scale: Infinity }, at)).toThrow(RangeError);
    });
});

describe('drawing scene', () => {
    it('moves both ends of internal links once and reports only incident geometry', () => {
        const updates: DrawingChange[] = [];
        const scene = createDrawing(nodes, links, change => updates.push(change));
        const move = scene.begin(['a', 'b', 'a']);
        move.preview(10, 4);
        expect(updates).toHaveLength(1);
        expect(updates[0].links.map(l => l.id)).toEqual(['ab', 'bc']);
        expect(updates[0].links[0]).toMatchObject({ start: { x: 90, y: 24 }, end: { x: 130, y: 24 } });
        expect(updates[0].links[1]).toMatchObject({ start: { x: 170, y: 44 }, end: { x: 240, y: 20 } });
        expect(updates[0].before.map(n => n.x)).toEqual([0, 120]);
        move.preview(-30, 0);
        move.preview(-30, 0);
        expect(updates).toHaveLength(2);
        expect(updates[1].before.map(n => n.x)).toEqual([10, 130]);
        expect(updates[1].previousLinks).toEqual(updates[0].links);
        expect(scene.node('a').x).toBe(-30);
        const step = move.commit()!;
        expect(move.commit()).toBeUndefined();
        move.preview(70, 90);
        expect(scene.node('a').x).toBe(-30);
        step.undo();
        expect(scene.node('a').x).toBe(0);
        step.redo();
        expect(scene.node('a').x).toBe(-30);
        expect(nodes[0].x).toBe(0);
    });

    it('cancels the previous preview, and never records a round trip', () => {
        const scene = createDrawing(nodes, links);
        const first = scene.begin(['a']);
        first.preview(24, 10);
        const next = scene.begin(['b']);
        expect(scene.node('a')).toEqual(nodes[0]);
        expect(first.commit()).toBeUndefined();
        next.preview(10, -5);
        next.preview(0, 0);
        expect(next.commit()).toBeUndefined();
        expect(scene.link('ab').end.x).toBe(120);
    });

    it('picks the topmost visible box and intersects a marquee in paint order', () => {
        const scene = createDrawing(nodes, links);
        const drag = scene.begin(['b']);
        drag.preview(-100, 0);
        expect(scene.hit({ x: 35, y: 15 })?.id).toBe('b');
        expect(scene.select({ x: 25, y: 10, width: 20, height: 20 })).toEqual(['a', 'b']);
        drag.cancel();
        expect(scene.hit({ x: 35, y: 15 })?.id).toBe('a');
        expect(scene.hit({ x: 85, y: 15 })).toBeUndefined();
    });

    it('keeps the whole selection inside a bounded surface, preserving relative positions', () => {
        const scene = createDrawing(nodes, links);
        const drag = scene.begin(['a', 'b'], { x: 0, y: 0, width: 400, height: 200 });
        drag.preview(800, -100);
        expect(scene.node('a')).toMatchObject({ x: 200, y: 0 });
        expect(scene.node('b')).toMatchObject({ x: 320, y: 0 });
        drag.preview(-240, 800);
        expect(scene.node('a')).toMatchObject({ x: 0, y: 160 });
        drag.cancel();
        expect(scene.node('b')).toEqual(nodes[1]);
    });

    it('moves an outlying selection back into bounds without a jump or further overflow', () => {
        const scene = createDrawing(nodes, links);
        const move = scene.begin(['b'], { x: 0, y: 0, width: 140, height: 80 });
        move.preview(10, -5);
        expect(scene.node('b')).toEqual(nodes[1]);
        move.preview(-20, 10);
        expect(scene.node('b')).toMatchObject({ x: 100, y: 10 });
        move.preview(-300, 100);
        expect(scene.node('b')).toMatchObject({ x: 0, y: 40 });
        move.cancel();
        expect(scene.node('b')).toEqual(nodes[1]);
    });

    it('rejects invalid topology, geometry and unknown IDs without partially moving', () => {
        expect(() => createDrawing(nodes, [{ ...links[0], to: 'missing' }])).toThrow();
        expect(() => createDrawing([...nodes, nodes[0]])).toThrow();
        expect(() => createDrawing(nodes, [...links, links[0]])).toThrow();
        expect(() => createDrawing([{ ...nodes[0], width: -1 }])).toThrow();
        const scene = createDrawing(nodes, links);
        expect(() => scene.begin(['a', 'missing'])).toThrow();
        expect(() => scene.begin(['b']).preview(NaN, 0)).toThrow();
        expect(scene.node('b')).toEqual(nodes[1]);
    });
});
