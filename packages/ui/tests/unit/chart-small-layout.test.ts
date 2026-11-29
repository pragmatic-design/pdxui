// A small chart keeps room for its plot (#1529).
//
// On the showcase's chart-advanced page a 340 × 220 chart drew its plot about 50px tall: rotated X
// labels took the height, and the Y axis showed two ticks, "10K" and "0", so no value could be read
// off it; "Zoom & Pan" drew 30 rotated labels under a 90-point line. The axes now:
//   - thin the X labels first, horizontal, and rotate only when not even two fit flat;
//   - put about one Y tick per 40px of plot, at least 3 while the plot is taller than 80px.
// The axes draw to a canvas: a recording renderer stands in for it, as in chart-axes.test.ts.
import { describe, it, expect } from 'vitest';
import { linearScale, categoryScale } from '../../src/chart/core/scales';
import { drawXAxis, drawYAxis, measureXAxisHeight, yTickCount } from '../../src/chart/core/axis';
import type { ChartArea, ChartTheme } from '../../src/chart/core/types';
import type { CanvasRenderer } from '../../src/chart/core/renderer';

const theme: ChartTheme = {
    palette: ['#000'], textColor: '#000', mutedColor: '#666', gridColor: '#ccc', bgColor: '#fff',
    fontFamily: 'sans-serif', fontSize: 12,
};
const CHAR = 7;

interface Drawn { text: string; x: number; rotation: number }

function recorder() {
    const drawn: Drawn[] = [];
    let rotation = 0;
    const stack: number[] = [];
    const ctx = {
        save() { stack.push(rotation); },
        restore() { rotation = stack.pop()!; },
        translate() {},
        rotate(a: number) { rotation += a; },
    };
    const r = {
        ctx,
        line() {},
        measureText: (s: string) => s.length * CHAR,
        text(text: string, x: number) { drawn.push({ text, x, rotation }); },
    } as unknown as CanvasRenderer;
    return { r, drawn };
}

describe('X labels thin before they rotate', () => {
    const area: ChartArea = { x: 40, y: 20, width: 600, height: 200 };
    const days = Array.from({ length: 90 }, (_, i) => `Day ${i + 1}`);

    it('90 categories in 600px: flat, and no more than one label per 40px', () => {
        const { r, drawn } = recorder();
        drawXAxis(r, categoryScale(days, [area.x, area.x + area.width]), area, theme);
        const labels = drawn.filter((d) => d.text.startsWith('Day '));
        expect(labels.every((l) => l.rotation === 0)).toBe(true);
        expect(labels.length).toBeLessThanOrEqual(area.width / 40);
        expect(labels.length).toBeGreaterThanOrEqual(2);
    });

    it('so the X axis takes one line of height, not a rotated band', () => {
        const { r } = recorder();
        const h = measureXAxisHeight(r, categoryScale(days, [area.x, area.x + area.width]), area.width, theme);
        expect(h).toBe(theme.fontSize + 8);
    });

    it('labels rotate only where not even two fit flat', () => {
        const { r, drawn } = recorder();
        const long = ['A very long category name here', 'Another very long category name', 'A third one, as long'];
        drawXAxis(r, categoryScale(long, [area.x, area.x + 300]), { ...area, width: 300 }, theme);
        expect(drawn.some((d) => d.rotation !== 0)).toBe(true);
    });
});

describe('the Y axis has ticks to read values by', () => {
    it('about one tick per 40px, at least 3 above 80px of plot', () => {
        expect(yTickCount(50)).toBe(2);
        expect(yTickCount(81)).toBeGreaterThanOrEqual(3);
        expect(yTickCount(120)).toBe(3);
        expect(yTickCount(200)).toBe(5);
    });

    it('a 120px plot of 0…9100 shows 0, 5K and 10K, not only 0 and 10K', () => {
        const area: ChartArea = { x: 40, y: 20, width: 300, height: 120 };
        const { r, drawn } = recorder();
        drawYAxis(r, linearScale([0, 10000], [area.y + area.height, area.y]), area, theme);
        expect(drawn.length).toBeGreaterThanOrEqual(3);
    });
});
