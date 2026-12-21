// pdx-sparkline's bars stood on the series' minimum (#1996): the lowest bar had no height, so [10, 20, 30]
// read as [0, 1, 2]. `baseline` says where the scale starts: `zero`, `min`, or `auto` (the default),
// zero for bars and the minimum for a line or an area, which follow the shape of the trend.
//
// happy-dom has no canvas and lays nothing out: the context is a recorder, and the canvas is 100×32.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, mount } from './helpers';
import '../../src/chart/pdx-sparkline.pdx';

type Rect = { x: number; y: number; w: number; h: number };

let rects: Rect[];
let points: Array<{ x: number; y: number }>;

beforeEach(() => {
    cleanup();
    rects = [];
    points = [];
    const ctx = {
        setTransform() {}, beginPath() {}, closePath() {}, fill() {}, stroke() {}, arc() {},
        moveTo(x: number, y: number) { points.push({ x, y }); },
        lineTo(x: number, y: number) { points.push({ x, y }); },
        bezierCurveTo() {},
        fillRect(x: number, y: number, w: number, h: number) { rects.push({ x, y, w, h }); },
        fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1, lineJoin: '', lineCap: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
        { width: 100, height: 32, x: 0, y: 0, top: 0, left: 0, right: 100, bottom: 32, toJSON() {} } as DOMRect);
});

afterEach(() => { vi.restoreAllMocks(); });

// The plot is the canvas less 2px of padding on each side: 28px tall, its floor at y = 30.
const PLOT_H = 28;
const FLOOR = 30;

describe('pdx-sparkline baseline', () => {
    it('bars stand on zero by default: the lowest bar has a height', async () => {
        await mount('pdx-sparkline', { data: '10,20,30', type: 'bar' });
        await vi.waitFor(() => { expect(rects).toHaveLength(3); });
        expect(rects[0].h).toBeCloseTo((10 / 30) * PLOT_H, 5);
        expect(rects[2].h).toBeCloseTo(PLOT_H, 5);
        expect(rects[0].y + rects[0].h).toBeCloseTo(FLOOR, 5);
    });

    it('a negative value hangs below the zero line', async () => {
        await mount('pdx-sparkline', { data: '-10,10', type: 'bar' });
        await vi.waitFor(() => { expect(rects).toHaveLength(2); });
        const zeroY = 2 + PLOT_H / 2;
        expect(rects[0].y).toBeCloseTo(zeroY, 5);
        expect(rects[0].h).toBeCloseTo(PLOT_H / 2, 5);
        expect(rects[1].y + rects[1].h).toBeCloseTo(zeroY, 5);
    });

    it('the control: baseline="min" keeps the old scale, the lowest bar flat', async () => {
        await mount('pdx-sparkline', { data: '10,20,30', type: 'bar', baseline: 'min' });
        await vi.waitFor(() => { expect(rects).toHaveLength(3); });
        expect(rects[0].h).toBeCloseTo(0, 5);
    });

    it('the control: a line still spans the plot from its minimum by default', async () => {
        await mount('pdx-sparkline', { data: '10,20,30', smooth: 'false' });
        await vi.waitFor(() => { expect(points.length).toBeGreaterThan(0); });
        // The stroke's first point: the lowest value sits on the floor.
        const stroke = points.slice(-3);
        expect(stroke[0].y).toBeCloseTo(FLOOR, 5);
        expect(stroke[2].y).toBeCloseTo(2, 5);
    });

    it('baseline="zero" on a line puts the minimum above the floor', async () => {
        await mount('pdx-sparkline', { data: '10,20,30', smooth: 'false', baseline: 'zero' });
        await vi.waitFor(() => { expect(points.length).toBeGreaterThan(0); });
        const stroke = points.slice(-3);
        expect(stroke[0].y).toBeCloseTo(FLOOR - (10 / 30) * PLOT_H, 5);
    });
});
