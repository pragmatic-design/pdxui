// The geometry of pdx-image-editor (#1852): the output's size, and the one transform from the edit
// frame to the output that the source, the annotations and the redactions are drawn through.

import { describe, it, expect } from 'vitest';
import { emptyEdits } from '../../src/image-editor/image-editor-edits';
import type { ImageEdits } from '../../src/image-editor/image-editor-edits';
import { outputSize, editTransform, sourceTransform, applyTransform, mapRect, cropLimit, invertTransform } from '../../src/image-editor/image-editor-geometry';

const source = { width: 100, height: 50 };
const edits = (patch: Partial<ImageEdits>): ImageEdits => ({ ...emptyEdits(), ...patch });
const square = { x: 0, y: 0, width: 50, height: 50 };

describe('inverse for hit testing', () => {
    it('rejects collapsed or non-finite frames before they can write NaN to a shape', () => {
        expect(() => invertTransform([1, 2, 2, 4, 3, 5])).toThrow(RangeError);
        expect(() => invertTransform([1, 0, 0, 1, NaN, 0])).toThrow(RangeError);
        expect(() => invertTransform([Number.MIN_VALUE, 0, 0, 1, 0, 0])).toThrow(RangeError);
    });
});

describe('outputSize', () => {
    it('is the source with no edit', () => {
        expect(outputSize(source, emptyEdits())).toEqual({ width: 100, height: 50 });
    });

    it('is the crop: a 50×50 crop gives 50×50, turned or not', () => {
        expect(outputSize(source, edits({ crop: square }))).toEqual({ width: 50, height: 50 });
        expect(outputSize(source, edits({ crop: square, rotation: 90 }))).toEqual({ width: 50, height: 50 });
    });

    it('swaps the sides at a quarter turn: no crop and rotation 90 gives 50×100', () => {
        expect(outputSize(source, edits({ rotation: 90 }))).toEqual({ width: 50, height: 100 });
        expect(outputSize(source, edits({ rotation: 180 }))).toEqual({ width: 100, height: 50 });
        expect(outputSize(source, edits({ rotation: 270 }))).toEqual({ width: 50, height: 100 });
    });

    it('fits the limits keeping its ratio: maxWidth 40 gives 40×20', () => {
        expect(outputSize(source, emptyEdits(), { maxWidth: 40, maxHeight: 0 })).toEqual({ width: 40, height: 20 });
        expect(outputSize(source, emptyEdits(), { maxWidth: 0, maxHeight: 10 })).toEqual({ width: 20, height: 10 });
        expect(outputSize(source, emptyEdits(), { maxWidth: 1000, maxHeight: 1000 })).toEqual({ width: 100, height: 50 });
    });

    it('resizes, then fits: 200×100 with maxWidth 150 gives 150×75', () => {
        expect(outputSize(source, edits({ resize: { width: 200, height: 100 } }), { maxWidth: 150, maxHeight: 0 }))
            .toEqual({ width: 150, height: 75 });
    });
});

describe('editTransform', () => {
    it('maps the crop onto the output', () => {
        const e = edits({ crop: { x: 20, y: 10, width: 50, height: 30 } });
        const t = editTransform(source, e, outputSize(source, e));
        expect(applyTransform(t, 20, 10)).toEqual([0, 0]);
        expect(applyTransform(t, 70, 40)).toEqual([50, 30]);
    });

    it('with flipX maps the crop\'s top-left corner to the output\'s top-right', () => {
        const e = edits({ crop: { x: 20, y: 10, width: 50, height: 30 }, flipX: true });
        const out = outputSize(source, e);
        const [x, y] = applyTransform(editTransform(source, e, out), 20, 10);
        expect(x).toBeCloseTo(out.width);
        expect(y).toBeCloseTo(0);
    });

    it('with flipY maps the top-left to the bottom-left', () => {
        const e = edits({ flipY: true });
        const out = outputSize(source, e);
        const [x, y] = applyTransform(editTransform(source, e, out), 0, 0);
        expect(x).toBeCloseTo(0);
        expect(y).toBeCloseTo(out.height);
    });

    it('turns clockwise: at 90° the frame\'s top-left lands at the output\'s top-right', () => {
        const e = edits({ rotation: 90 });
        const out = outputSize(source, e);
        const [x, y] = applyTransform(editTransform(source, e, out), 0, 0);
        expect([x, y].map(v => Math.round(v))).toEqual([out.width, 0]);
        const [x2, y2] = applyTransform(editTransform(source, e, out), 100, 50);
        expect([x2, y2].map(v => Math.round(v))).toEqual([0, out.height]);
    });

    it('flips after it turns, in the output\'s own axes', () => {
        const e = edits({ rotation: 90, flipX: true });
        const out = outputSize(source, e);
        const [x, y] = applyTransform(editTransform(source, e, out), 0, 0);
        expect([x, y].map(v => Math.round(v))).toEqual([0, 0]);
    });

    it('scales onto a resized output', () => {
        const e = edits({ resize: { width: 200, height: 100 } });
        const out = outputSize(source, e);
        expect(applyTransform(editTransform(source, e, out), 100, 50).map(v => Math.round(v))).toEqual([200, 100]);
    });
});

describe('sourceTransform', () => {
    it('is the edit transform when there is no straighten', () => {
        const e = edits({ crop: { x: 5, y: 5, width: 40, height: 40 }, rotation: 270, flipY: true });
        const out = outputSize(source, e);
        const a = sourceTransform(source, e, out);
        const b = editTransform(source, e, out);
        a.forEach((v, i) => expect(v).toBeCloseTo(b[i]));
    });

    it('turns the source about its centre by the straighten angle before the rest', () => {
        const e = edits({ straighten: 30 });
        const out = outputSize(source, e);
        const [cx, cy] = applyTransform(sourceTransform(source, e, out), 50, 25);
        expect(cx).toBeCloseTo(50);
        expect(cy).toBeCloseTo(25);
        // A point right of the centre moves down: positive is clockwise on screen.
        const [, y] = applyTransform(sourceTransform(source, e, out), 60, 25);
        expect(y).toBeGreaterThan(25);
    });
});

describe('mapRect', () => {
    it('is the bounding box of the rect\'s corners in output pixels', () => {
        const e = edits({ rotation: 90 });
        const out = outputSize(source, e);
        expect(mapRect({ x: 0, y: 0, width: 10, height: 20 }, editTransform(source, e, out)))
            .toEqual({ x: 30, y: 0, width: 20, height: 10 });
    });
});

describe('invertTransform', () => {
    it('takes a point of the output back to the frame, through a turn, a flip, a crop and a scale', () => {
        const e = edits({ rotation: 90, flipX: true, crop: { x: 10, y: 5, width: 60, height: 40 }, resize: { width: 20, height: 30 } });
        const t = editTransform(source, e, outputSize(source, e));
        const back = invertTransform(t);
        const [ox, oy] = applyTransform(t, 37, 21);
        const [x, y] = applyTransform(back, ox, oy);
        expect(x).toBeCloseTo(37);
        expect(y).toBeCloseTo(21);
    });
});

describe('cropLimit', () => {
    it('is the whole frame at 0°', () => {
        expect(cropLimit({ width: 100, height: 100 }, 0)).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    });

    it('is 70.71 × 70.71, centred, for a 100 × 100 square at 45°', () => {
        const r = cropLimit({ width: 100, height: 100 }, 45);
        expect(r.width).toBeCloseTo(70.71, 2);
        expect(r.height).toBeCloseTo(70.71, 2);
        expect(r.x + r.width / 2).toBeCloseTo(50);
        expect(r.y + r.height / 2).toBeCloseTo(50);
    });

    it('is the same for a turn either way, and every corner lies inside the turned image', () => {
        const src = { width: 100, height: 50 };
        const left = cropLimit(src, -12);
        const right = cropLimit(src, 12);
        expect(left).toEqual(right);
        // A corner of the limit, turned back by the angle about the centre, is inside the source.
        const rad = (12 * Math.PI) / 180;
        for (const [px, py] of [[right.x, right.y], [right.x + right.width, right.y], [right.x, right.y + right.height], [right.x + right.width, right.y + right.height]]) {
            const dx = px - 50, dy = py - 25;
            const sx = dx * Math.cos(rad) + dy * Math.sin(rad);
            const sy = -dx * Math.sin(rad) + dy * Math.cos(rad);
            expect(Math.abs(sx)).toBeLessThanOrEqual(50 + 1e-9);
            expect(Math.abs(sy)).toBeLessThanOrEqual(25 + 1e-9);
        }
    });
});
