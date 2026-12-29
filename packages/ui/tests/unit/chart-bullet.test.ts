// pdx-chart's bullet (#1675): a measure against a target over qualitative ranges. Each row is one
// bullet: its label, its measure as a bar, its target as a perpendicular line, its ranges as bands.
import { describe, it, expect } from 'vitest';
import { bulletRows, bulletLayout, bulletBand, bulletAt, bulletOf } from '../../src/chart/series/bullet';
import { chartDataTable, bulletSentence, navigableSeries } from '../../src/chart/core/describe';
import { SELECTABLE_TYPES } from '../../src/chart/core/selection';
import type { ChartConfig } from '../../src/chart/core/config';
import * as special from '../../src/chart/core/special-plots';
import { pointAt, markHover, focusTarget, type ChartGeometry } from '../../src/chart/core/interaction';
import { buildSeries } from '../../src/chart/core/build-series';
import { chartNumbers } from '../../src/chart/core/numbers';

const AREA = { x: 0, y: 0, width: 600, height: 200 };
const FIELDS = { label: 'kpi', measure: 'value', target: 'goal', ranges: 'bands' };
const DATA = [
    { kpi: 'Revenue', value: 60, goal: 80, bands: [50, 75, 100] },
    { kpi: 'Margin', value: 30, goal: 40, bands: [50, 75, 100] },
];
const OPTS = { orientation: 'horizontal' as const, independent: false, labelSpace: 100 };

describe('the bullet layout', () => {
    it('reads each row as one bullet: label, measure, target, sorted ranges', () => {
        const rows = bulletRows([...DATA, { kpi: 'Bad', value: 'n/a', goal: 1, bands: [1] }, { kpi: 'Unsorted', value: 5, bands: [100, 50] }], FIELDS);
        expect(rows.map(r => r.label)).toEqual(['Revenue', 'Margin', 'Unsorted']);
        expect(rows[2].target).toBeNull();
        expect(rows[2].ranges).toEqual([50, 100]);
        expect(rows.map(r => r.index)).toEqual([0, 1, 3]);
    });

    it('horizontal, on a shared scale: bands, bar and target where the values put them', () => {
        const [a, b] = bulletLayout(bulletRows(DATA, FIELDS), AREA, OPTS);
        // The value axis runs from the label space (100) to the plot's right edge (600): 5 px per unit.
        expect(a.bands.map(k => [k.x, k.x + k.width])).toEqual([[100, 350], [350, 475], [475, 600]]);
        expect(a.bar.x).toBe(100);
        expect(a.bar.width).toBeCloseTo(300, 5);
        expect(a.target!.x0).toBeCloseTo(500, 5);
        expect(a.target!.x1).toBeCloseTo(500, 5);
        expect(b.bar.width).toBeCloseTo(150, 5);
        // One row each, the bar thinner than the bands and inside them; the target spans across the bar.
        expect(a.slot.y).toBe(0);
        expect(b.slot.y).toBe(100);
        expect(a.bar.height).toBeLessThan(a.bands[0].height);
        expect(a.bar.y).toBeGreaterThan(a.bands[0].y);
        expect(a.target!.y1 - a.target!.y0).toBeGreaterThan(a.bar.height);
    });

    it('vertical: columns rising from the label space at the bottom', () => {
        const [a] = bulletLayout(bulletRows(DATA, FIELDS), AREA, { ...OPTS, orientation: 'vertical', labelSpace: 20 });
        // Bottom 180 (200 − 20 for the labels), top 0: 1.8 px per unit.
        expect(a.bar.y + a.bar.height).toBeCloseTo(180, 5);
        expect(a.bar.height).toBeCloseTo(108, 5);
        expect(a.target!.y0).toBeCloseTo(180 - 144, 5);
        expect(a.slot.width).toBe(300);
    });

    it('independentScales gives each bullet its own maximum', () => {
        const data = [DATA[0], { kpi: 'Small', value: 30, goal: 40, bands: [20, 40, 60] }];
        const shared = bulletLayout(bulletRows(data, FIELDS), AREA, OPTS);
        const own = bulletLayout(bulletRows(data, FIELDS), AREA, { ...OPTS, independent: true });
        expect(shared[1].bar.width).toBeCloseTo(150, 5);
        expect(own[1].bar.width).toBeCloseTo(250, 5);
        expect(own[0].bar.width).toBeCloseTo(300, 5);
    });

    it('names the band a measure falls in, and the one past the last range', () => {
        const [revenue] = bulletRows(DATA, FIELDS);
        expect(bulletBand(revenue)).toEqual({ index: 1, from: 50, to: 75 });
        expect(bulletBand({ ...revenue, measure: 120 })).toEqual({ index: 3, from: 100, to: null });
        expect(bulletBand({ ...revenue, ranges: [] })).toBeNull();
    });

    it('two charts on the same data each keep the layout they drew', () => {
        // The showcase draws the same rows twice, horizontal and vertical: the second drawing must not
        // take the first chart's layout away from its pointer.
        const across: ChartConfig = { type: 'bullet', data: DATA, xField: 'kpi', yField: ['value'], bullet: { targetField: 'goal', rangesField: 'bands' } };
        const up: ChartConfig = { ...across, bullet: { ...across.bullet, orientation: 'vertical' } };
        const drawnAcross = bulletOf(across, AREA, 100);
        bulletOf(up, AREA, 20);
        expect(bulletOf(across, AREA)).toBe(drawnAcross);
        expect(bulletOf(up, AREA)?.[0].end).toBe(0);
    });

    it('finds the bullet under the pointer', () => {
        const layout = bulletLayout(bulletRows(DATA, FIELDS), AREA, OPTS);
        expect(bulletAt(layout, 300, 150)?.row.label).toBe('Margin');
        expect(bulletAt(layout, 50, 50)).toBeNull();
    });
});

describe('the bullet, said', () => {
    const config: ChartConfig = {
        type: 'bullet', data: DATA, xField: 'kpi', yField: ['value'],
        bullet: { targetField: 'goal', rangesField: 'bands' },
    };

    it('the data table lists the measure, the target and the band', () => {
        const table = chartDataTable(config, new Set(), 'Category')!;
        expect(table.columns).toEqual(['Category', 'value', 'goal', 'bands']);
        expect(table.rows[0]).toEqual(['Revenue', '60', '80', '50–75']);
    });

    it('each bullet reads "measure X of target Y, in band Z"', () => {
        const text = '{label}: {measure} of target {target}, in band {band}';
        expect(bulletSentence(config, 0, text, 'none')).toBe('Revenue: 60 of target 80, in band 50–75');
        expect(bulletSentence(config, 1, text, 'none')).toBe('Margin: 30 of target 40, in band 0–50');
        const noTarget = { ...config, data: [{ kpi: 'X', value: 5, bands: [10] }] };
        expect(bulletSentence(noTarget, 0, text, 'none')).toBe('X: 5 of target none, in band 0–10');
    });

    it('is walked as one series, and its bullets can be selected', () => {
        expect(navigableSeries(config, new Set())).toEqual(['value']);
        expect(SELECTABLE_TYPES.has('bullet')).toBe(true);
    });
});

describe('the bullet under the pointer and the keyboard', () => {
    const config: ChartConfig = {
        special, type: 'bullet', data: DATA, xField: 'kpi', yField: ['value'],
        bullet: { targetField: 'goal', rangesField: 'bands' },
    };
    const theme = { palette: ['#123456'], textColor: '#000', mutedColor: '#666', gridColor: '#ccc', bgColor: '#fff', fontFamily: 'x', fontSize: 12 };
    const built = buildSeries(config, theme, [])!;
    const geometry: ChartGeometry = {
        config, area: AREA, series: built.series, legendItems: built.legendItems, seriesAxisIndex: built.seriesAxisIndex,
        xScale: undefined, yScale: undefined as never, yScaleRight: null, pixelCache: new Map(), pieSlices: [], candleData: [],
        heatmapData: null, heatmapValueField: '',
    };
    // The drawing lays them out (it measures the labels) and keeps it; the pointer reads that layout.
    bulletOf(config, AREA, 100);

    it('one series, the measure, and no legend', () => {
        expect(built.series.map(s => [s.name, s.data.map(p => p.y)])).toEqual([['value', [60, 30]]]);
        expect(built.legendItems).toEqual([]);
    });

    it('a click on a bullet reports its record', () => {
        expect(pointAt(geometry, 300, 150)).toEqual({ series: 'value', index: 1, value: 30, datum: DATA[1] });
        expect(pointAt(geometry, 50, 150), 'on the label').toBeNull();
    });

    it('the tooltip lists the measure, the target and the band', () => {
        const hover = markHover(geometry, 300, 50, theme)!;
        expect(hover.info.label).toBe('Revenue');
        const nf = chartNumbers('en');
        expect(hover.info.points.map(p => [p.series.name, p.text ? p.text(nf) : p.point.y])).toEqual([
            ['value', 60], ['goal', 80], ['bands', '50–75'],
        ]);
    });

    it('the keyboard lands on each bullet in turn', () => {
        expect(focusTarget(geometry, 0)).toMatchObject({ mark: true, y: 50 });
        expect(focusTarget(geometry, 1)).toMatchObject({ mark: true, y: 150 });
        expect(focusTarget(geometry, 2)).toBeNull();
    });
});
