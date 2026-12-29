// pdx-chart's treemap (#1676): part-to-whole over a hierarchy. Nested rows, a parent worth the sum of
// its children, laid out squarified — each rectangle's area its share, none of them a sliver — one
// level at a time, and a drill-down that zooms into a parent.
import { describe, it, expect } from 'vitest';
import { treemapTree, squarify, treemapFocus, treemapLayout, treemapVisible } from '../../src/chart/series/treemap';
import { chartDataTable, navigableSeries } from '../../src/chart/core/describe';
import type { ChartConfig } from '../../src/chart/core/config';
import * as special from '../../src/chart/core/special-plots';
import { pointAt, markHover, focusTarget, type ChartGeometry } from '../../src/chart/core/interaction';
import { treemapOf } from '../../src/chart/series/treemap';
import { treemapColour } from '../../src/chart/series/treemap-draw';
import { chartNumbers } from '../../src/chart/core/numbers';
import { mostReadableOn, mixRgb, parseRgb, rgbString } from '../../src/chart/core/color';

const FIELDS = { label: 'name', value: 'value', children: 'children' };
const SALES = [
    { name: 'Europe', children: [
        { name: 'Italy', value: 30 },
        { name: 'France', value: 20, children: [{ name: 'Paris', value: 15 }, { name: 'Lyon', value: 5 }] },
    ] },
    { name: 'Asia', children: [{ name: 'Japan', value: 25 }, { name: 'India', value: 15 }] },
    { name: 'Oceania', value: 10 },
];
const AREA = { x: 0, y: 0, width: 600, height: 400 };
const area = (r: { width: number; height: number }) => r.width * r.height;
const aspect = (r: { width: number; height: number }) => Math.max(r.width / r.height, r.height / r.width);

describe('the treemap tree', () => {
    it('a leaf is worth its value, a parent the sum of its children', () => {
        const root = treemapTree(SALES, FIELDS);
        expect(root.value).toBe(100);
        expect(root.children.map(c => [c.name, c.value])).toEqual([['Europe', 50], ['Asia', 40], ['Oceania', 10]]);
        const france = root.children[0].children[1];
        expect([france.value, france.path]).toEqual([20, ['Europe', 'France']]);
    });

    it('skips a node with no positive value', () => {
        const root = treemapTree([...SALES, { name: 'Antarctica', value: 0 }, { name: 'Moon', children: [] }], FIELDS);
        expect(root.children.map(c => c.name)).toEqual(['Europe', 'Asia', 'Oceania']);
    });
});

describe('the squarified layout', () => {
    // Bruls, Huizing and van Wijk's example: 6, 6, 4, 3, 2, 2, 1 in a 6 × 4 rectangle.
    const values = [6, 6, 4, 3, 2, 2, 1];

    it('gives each rectangle an area proportional to its value, within 1 px²', () => {
        const rects = squarify(values, AREA);
        const total = values.reduce((s, v) => s + v, 0);
        rects.forEach((r, i) => expect(Math.abs(area(r) - (values[i] / total) * area(AREA))).toBeLessThan(1));
        expect(rects.reduce((s, r) => s + area(r), 0)).toBeCloseTo(area(AREA), 3);
    });

    it('keeps every rectangle inside the area, none overlapping another', () => {
        const rects = squarify(values, AREA);
        for (const r of rects) {
            expect(r.x).toBeGreaterThanOrEqual(-1e-6);
            expect(r.y).toBeGreaterThanOrEqual(-1e-6);
            expect(r.x + r.width).toBeLessThanOrEqual(600 + 1e-6);
            expect(r.y + r.height).toBeLessThanOrEqual(400 + 1e-6);
        }
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
            const [a, b] = [rects[i], rects[j]];
            const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
            expect(w > 1e-6 && h > 1e-6, `rectangles ${i} and ${j} overlap`).toBe(false);
        }
    });

    it('keeps the aspect ratios squarish: none above 3 for the paper\'s example', () => {
        for (const r of squarify(values, AREA)) expect(aspect(r)).toBeLessThan(3);
    });
});

describe('drill-down', () => {
    const root = treemapTree(SALES, FIELDS);

    it('the focus is the node a path names, or the deepest that exists', () => {
        expect(treemapFocus(root, []).name).toBe('');
        expect(treemapFocus(root, ['Europe']).name).toBe('Europe');
        expect(treemapFocus(root, ['Europe', 'France']).name).toBe('France');
        expect(treemapFocus(root, ['Europe', 'Spain']).name).toBe('Europe');
    });

    it('lays out the focus\'s children over the whole area, their children nested inside them', () => {
        const layout = treemapLayout(root, ['Europe'], AREA, { depth: 2, header: 18 });
        const top = layout.filter(m => m.level === 1);
        expect(top.map(m => m.node.name)).toEqual(['Italy', 'France']);
        expect(top.reduce((s, m) => s + area(m.rect), 0)).toBeCloseTo(area(AREA), 3);
        const france = top[1];
        const nested = layout.filter(m => m.level === 2);
        expect(nested.map(m => m.node.name)).toEqual(['Paris', 'Lyon']);
        for (const m of nested) {
            expect(m.rect.y).toBeGreaterThanOrEqual(france.rect.y + 18 - 1e-6);
            expect(m.rect.x).toBeGreaterThanOrEqual(france.rect.x);
            expect(m.rect.x + m.rect.width).toBeLessThanOrEqual(france.rect.x + france.rect.width + 1e-6);
            expect(m.rect.y + m.rect.height).toBeLessThanOrEqual(france.rect.y + france.rect.height + 1e-6);
        }
        expect(area(nested[0].rect) / area(nested[1].rect)).toBeCloseTo(15 / 5, 5);
    });

    it('depth 1 draws one level', () => {
        expect(treemapLayout(root, [], AREA, { depth: 1, header: 18 }).every(m => m.level === 1)).toBe(true);
    });

    it('the visible level, for the table and the keyboard: the focus\'s children, largest first', () => {
        expect(treemapVisible(root, []).map(n => n.name)).toEqual(['Europe', 'Asia', 'Oceania']);
        expect(treemapVisible(root, ['Asia']).map(n => n.path)).toEqual([['Asia', 'Japan'], ['Asia', 'India']]);
    });
});

describe('the treemap, said', () => {
    const config: ChartConfig = { type: 'treemap', data: SALES, xField: 'name', treemap: { path: ['Europe'] } };

    it('the data table lists the visible level with its values and shares', () => {
        const table = chartDataTable(config, new Set(), 'Category')!;
        expect(table.columns.slice(1)).toEqual(['value', '%']);
        expect(table.rows).toEqual([['Italy', '30', '60%'], ['France', '20', '40%']]);
        expect(table.indices).toEqual([0, 1]);
    });

    it('is walked as one series', () => {
        expect(navigableSeries(config, new Set())).toEqual(['']);
    });
});

describe('the treemap under the pointer and the keyboard', () => {
    const config: ChartConfig = { special, type: 'treemap', data: SALES, xField: 'name', treemap: { path: [], depth: 2 } };
    const theme = { palette: ['#1f4e9a', '#9a1f4e', '#4e9a1f'], textColor: '#111111', mutedColor: '#666666', gridColor: '#cccccc', bgColor: '#ffffff', fontFamily: 'x', fontSize: 12 };
    const geometry: ChartGeometry = {
        config, area: AREA, series: [{ name: '', data: [], color: '', type: 'treemap' }], legendItems: [], seriesAxisIndex: [0],
        xScale: undefined, yScale: undefined as never, yScaleRight: null, pixelCache: new Map(), pieSlices: [], candleData: [],
        heatmapData: null, heatmapValueField: '',
    };
    // The drawing lays it out (it knows the header's height) and keeps it; the pointer reads that layout.
    const layout = treemapOf(config, AREA, 18)!;
    const centre = (name: string) => { const r = layout.find(m => m.node.name === name)!.rect; return [r.x + r.width / 2, r.y + r.height / 2] as const; };

    it('a click inside a shown rectangle, on a nested child too, reports the shown one', () => {
        // France is drawn nested in Europe (depth 2); Paris, a level further, is not drawn.
        expect(layout.some(m => m.node.name === 'Paris')).toBe(false);
        const hit = pointAt(geometry, ...centre('France'));
        expect(hit).toMatchObject({ series: '', index: 0, value: 50 });
        expect((hit!.datum as { name: string }).name).toBe('Europe');
        expect(pointAt(geometry, ...centre('Oceania'))?.index).toBe(2);
    });

    it('the tooltip names the deepest rectangle, its path, its value and its share', () => {
        const hover = markHover(geometry, ...centre('France'), theme)!;
        expect(hover.info.label).toBe('Europe › France');
        const p = hover.info.points[0];
        expect([p.series.name, p.text!(chartNumbers('en'))]).toEqual(['France', '20 (20%)']);
    });

    it('a descendant is a lighter step of its top-level ancestor', () => {
        const europe = layout.find(m => m.node.name === 'Europe')!;
        const italy = layout.find(m => m.node.name === 'Italy')!;
        expect(treemapColour(europe, theme)).toBe('#1f4e9a');
        expect(treemapColour(italy, theme)).not.toBe('#1f4e9a');
        expect(italy.top).toBe(europe.top);
    });

    it('a lighter step that would leave a mid tone goes lighter, so a label reads on it', () => {
        // A dark brown a third of the way to white reads with neither white nor dark text.
        const brown = { ...theme, palette: ['#7a3000'] };
        const step = { ...layout.find(m => m.level === 2)!, top: 0 };
        const fill = treemapColour(step, brown);
        const readable = mostReadableOn(fill, ['#ffffff', brown.textColor, brown.bgColor])!;
        expect(readable.ratio).toBeGreaterThanOrEqual(4.5);
        expect(fill).not.toBe(rgbString(mixRgb(parseRgb('#7a3000')!, parseRgb('#ffffff')!, 0.3)));
    });

    it('the keyboard lands on the shown rectangles in their order', () => {
        const names = [0, 1, 2].map(i => {
            const t = focusTarget(geometry, i)!;
            expect(t.mark).toBe(true);
            return layout.filter(m => m.level === 1).find(m => t.x >= m.rect.x && t.x <= m.rect.x + m.rect.width && t.y >= m.rect.y && t.y <= m.rect.y + m.rect.height)!.node.name;
        });
        expect(names).toEqual(['Europe', 'Asia', 'Oceania']);
    });
});
