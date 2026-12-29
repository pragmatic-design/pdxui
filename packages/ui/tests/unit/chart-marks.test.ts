// What a click on a pdx-chart lands on (#1620): one hit-test per kind of mark, pure functions of the
// geometry the engine draws with, so the click, the keyboard's Enter and the tooltip agree on the mark.
// The selection model beside it: a click on a selected mark deselects it, `single` replaces,
// `multiple` adds.
import { describe, it, expect } from 'vitest';
import { parseHeatmapData } from '../../src/chart/series/heatmap';
import { barAt, sliceAt, nearestPoint } from '../../src/chart/core/marks';
import { funnelAt, heatCellAt } from '../../src/chart/core/special-marks';
import { toggleMark, emphasis } from '../../src/chart/core/selection';
import { categoryScale, linearScale } from '../../src/chart/core/scales';
import { computeSlices } from '../../src/chart/series/pie';
import { funnelLayout } from '../../src/chart/series/funnel';
import { barSlot } from '../../src/chart/series/bar';
import type { Series, DataPoint } from '../../src/chart/core/types';

const AREA = { x: 0, y: 0, width: 400, height: 200 };
const ROWS = [
    { q: 'Q1', desktop: 10, mobile: 5 },
    { q: 'Q2', desktop: 20, mobile: 15 },
    { q: 'Q3', desktop: 30, mobile: 25 },
    { q: 'Q4', desktop: 40, mobile: 35 },
];
const points = (field: 'desktop' | 'mobile'): DataPoint[] => ROWS.map((r, index) => ({ x: r.q, y: r[field], raw: r, index }));
const series = (name: string, field: 'desktop' | 'mobile'): Series => ({ name, data: points(field), color: '#000', type: 'bar' });

const xScale = categoryScale(ROWS.map(r => r.q), [AREA.x, AREA.x + AREA.width]);
const yScale = linearScale([0, 80], [AREA.y + AREA.height, AREA.y]);
const BARS = [series('Desktop', 'desktop'), series('Mobile', 'mobile')];

describe('barAt', () => {
    it('the third category\'s second bar is Mobile, index 2, its value and its record', () => {
        const slot = barSlot(xScale.map('Q3'), 1, 2, AREA, 4, false);
        const hit = barAt(BARS, () => yScale, xScale, AREA, false, slot.centre, AREA.height - 1);
        expect(hit).toEqual({ series: 'Mobile', index: 2, value: 25, datum: ROWS[2] });
    });

    it('the gap between two categories is no bar', () => {
        expect(barAt(BARS, () => yScale, xScale, AREA, false, 100, 150)).toBeNull();
    });

    it('stacked: the segment under the pointer, by height', () => {
        const cx = xScale.map('Q2');
        // Desktop 20 from 0, Mobile 15 above it: 0–20 is Desktop, 20–35 is Mobile.
        expect(barAt(BARS, () => yScale, xScale, AREA, true, cx, yScale.map(10))?.series).toBe('Desktop');
        expect(barAt(BARS, () => yScale, xScale, AREA, true, cx, yScale.map(30))?.series).toBe('Mobile');
        expect(barAt(BARS, () => yScale, xScale, AREA, true, cx, yScale.map(60))).toBeNull();
    });
});

describe('sliceAt', () => {
    const slices = computeSlices(points('desktop'), ['#a', '#b', '#c', '#d']);
    const centre = { x: AREA.x + AREA.width / 2, y: AREA.y + AREA.height / 2 };

    it('the slice under the pointer, with the series it belongs to', () => {
        // Q1 is 10 of 100: from 12 o'clock to 36°. A point just right of the top is in it.
        const hit = sliceAt(slices, AREA, false, 'Traffic', centre.x + 5, centre.y - 40);
        expect(hit).toEqual({ series: 'Traffic', index: 0, value: 10, datum: ROWS[0] });
    });

    it('outside the circle, and inside a doughnut\'s hole, is no slice', () => {
        expect(sliceAt(slices, AREA, false, 'Traffic', centre.x, centre.y - 99)).toBeNull();
        expect(sliceAt(slices, AREA, true, 'Traffic', centre.x + 2, centre.y - 10)).toBeNull();
    });
});

describe('funnelAt', () => {
    it('keeps dense stages positive and inside the plot', () => {
        const layout = funnelLayout(points('desktop'), { ...AREA, height: 3 });
        expect(layout.every(s => s.height > 0 && s.y >= AREA.y && s.y + s.height <= AREA.y + 3)).toBe(true);
    });

    it('keeps a zero stage reachable without giving it a positive width', () => {
        const stage = funnelLayout([{ raw: {}, index: 3, x: 'Paid', y: 0 }], AREA)[0];
        expect(stage.topW).toBe(0);
        expect(funnelAt([stage], 'users', stage.cx + 10, stage.y + 6)?.value).toBe(0);
    });

    it('accepts a large series without spreading its values onto the stack', () => {
        const point = { raw: {}, index: 0, x: 'Stage', y: 2 };
        const layout = funnelLayout(Array(150_000).fill(point), AREA);
        expect(layout).toHaveLength(150_000);
    });

    it('the stage under the pointer', () => {
        const layout = funnelLayout(points('desktop').reverse(), AREA);
        const second = layout[1];
        const hit = funnelAt(layout, 'Stages', AREA.x + AREA.width / 2, second.y + second.height / 2);
        expect(hit?.index).toBe(second.point.index);
    });

    it('beside a stage, outside its width, is no stage', () => {
        const layout = funnelLayout(points('desktop'), AREA);
        expect(funnelAt(layout, 'Stages', AREA.x + 2, layout[0].y + 2)).toBeNull();
    });
});

describe('nearestPoint', () => {
    const px = (name: string, field: 'desktop' | 'mobile') =>
        [name, points(field).map(p => ({ x: xScale.map(p.x), y: yScale.map(p.y), point: p }))] as const;

    it('the closest point of any series, within reach', () => {
        const lines = [px('Desktop', 'desktop'), px('Mobile', 'mobile')];
        const target = lines[1][1][3];
        expect(nearestPoint(lines, target.x + 3, target.y - 3)).toEqual({ series: 'Mobile', index: 3, value: 35, datum: ROWS[3] });
    });

    it('nothing within reach is no point', () => {
        expect(nearestPoint([px('Desktop', 'desktop')], 5, 5)).toBeNull();
    });
});

describe('heatCellAt', () => {
    it('the cell under the pointer is the record it was drawn from', () => {
        const data = [
            { day: 'Mon', hour: 'AM', n: 3 }, { day: 'Tue', hour: 'AM', n: 5 },
            { day: 'Mon', hour: 'PM', n: 7 }, { day: 'Tue', hour: 'PM', n: 9 },
        ];
        const grid = parseHeatmapData(data, 'day', 'hour', 'n');
        // Two columns, two rows: the bottom right cell is Tue PM.
        const hit = heatCellAt(grid, AREA, data, 'n', 300, 150);
        expect(hit).toEqual({ series: 'n', index: 3, value: 9, datum: data[3] });
    });
});

describe('the selection model', () => {
    const a = { series: 'Desktop', index: 0 };
    const b = { series: 'Desktop', index: 2 };

    it('single: a new mark replaces the selection; the selected one deselects', () => {
        expect(toggleMark([], a, 'single')).toEqual([a]);
        expect(toggleMark([a], b, 'single')).toEqual([b]);
        expect(toggleMark([b], b, 'single')).toEqual([]);
    });

    it('multiple: a new mark is added; the selected one is removed', () => {
        expect(toggleMark([a], b, 'multiple')).toEqual([a, b]);
        expect(toggleMark([a, b], a, 'multiple')).toEqual([b]);
    });

    it('none: nothing changes', () => {
        expect(toggleMark([], a, 'none')).toBeNull();
    });

    it('emphasis: with a selection, selected marks at full opacity, the others at 40 %; outlined in multiple', () => {
        expect(emphasis([], true)).toBeNull();
        const single = emphasis([b], false)!;
        expect([single.alpha('Desktop', 2), single.alpha('Desktop', 0), single.alpha('Mobile', 2)]).toEqual([1, 0.4, 0.4]);
        expect(single.outlined('Desktop', 2)).toBe(false);
        expect(emphasis([b], true)!.outlined('Desktop', 2)).toBe(true);
    });
});
