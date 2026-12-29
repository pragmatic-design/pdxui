// pdx-chart's sankey (#1674): flows between stages, drawn from links { source, target, value }. The
// nodes are derived from the links; they stand in columns by their longest path from a source, each
// as tall as its throughput, and a cycle is rejected rather than drawn.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { sankeyGraph, sankeyLayout, sankeyAt, sankeyKeyOrder } from '../../src/chart/series/sankey';
import { chartDataTable, sankeyNodeTable, navigableSeries } from '../../src/chart/core/describe';
import { SELECTABLE_TYPES } from '../../src/chart/core/selection';
import type { ChartConfig } from '../../src/chart/core/config';
import * as special from '../../src/chart/core/special-plots';
import { pointAt, pointInfo, markHover, focusTarget, type ChartGeometry } from '../../src/chart/core/interaction';
import { sankeyOf } from '../../src/chart/series/sankey';

const FIELDS = { source: 'source', target: 'target', value: 'value' };
const AREA = { x: 0, y: 0, width: 600, height: 300 };
const THEME = { palette: ['#111111', '#222222'], textColor: '#000000', mutedColor: '#666666', gridColor: '#cccccc', bgColor: '#ffffff', fontFamily: 'x', fontSize: 12 };

// Three stages: two sources feed a middle node, which splits in two.
const FLOW = [
    { source: 'Salary', target: 'Budget', value: 60 },
    { source: 'Freelance', target: 'Budget', value: 20 },
    { source: 'Budget', target: 'Rent', value: 30 },
    { source: 'Budget', target: 'Savings', value: 50 },
];

const node = (layout: ReturnType<typeof sankeyLayout>, name: string) => layout.nodes.find(n => n.name === name)!;

afterEach(() => vi.restoreAllMocks());

describe('the sankey layout', () => {
    it('derives the nodes from the links, with their in and out totals', () => {
        const g = sankeyGraph(FLOW, FIELDS)!;
        expect(g.nodes.map(n => n.name)).toEqual(['Salary', 'Budget', 'Freelance', 'Rent', 'Savings']);
        const budget = g.nodes.find(n => n.name === 'Budget')!;
        expect([budget.incoming, budget.outgoing]).toEqual([80, 80]);
        expect(g.links.map(l => l.index)).toEqual([0, 1, 2, 3]);
    });

    it('puts each node in the column of its longest path from a source, left to right', () => {
        const layout = sankeyLayout(sankeyGraph(FLOW, FIELDS)!, AREA);
        expect(['Salary', 'Freelance', 'Budget', 'Rent', 'Savings'].map(n => node(layout, n).column)).toEqual([0, 0, 1, 2, 2]);
        expect(node(layout, 'Salary').x).toBeLessThan(node(layout, 'Budget').x);
        expect(node(layout, 'Budget').x).toBeLessThan(node(layout, 'Rent').x);
        // A node one link from a source, and two links from another, goes by the longer path.
        const skip = sankeyLayout(sankeyGraph([...FLOW, { source: 'Salary', target: 'Savings', value: 5 }], FIELDS)!, AREA);
        expect(node(skip, 'Savings').column).toBe(2);
    });

    it('draws each node as tall as its throughput, and keeps it inside the plot', () => {
        const layout = sankeyLayout(sankeyGraph(FLOW, FIELDS)!, AREA);
        const ratio = (a: string, b: string) => node(layout, a).height / node(layout, b).height;
        expect(ratio('Budget', 'Salary')).toBeCloseTo(80 / 60, 5);
        expect(ratio('Savings', 'Rent')).toBeCloseTo(50 / 30, 5);
        for (const n of layout.nodes) {
            expect(n.y).toBeGreaterThanOrEqual(AREA.y - 0.5);
            expect(n.y + n.height).toBeLessThanOrEqual(AREA.y + AREA.height + 0.5);
        }
        // Nodes in one column do not overlap.
        const [rent, savings] = [node(layout, 'Rent'), node(layout, 'Savings')].sort((a, b) => a.y - b.y);
        expect(rent.y + rent.height).toBeLessThanOrEqual(savings.y);
    });

    it('gives each link a band as wide as its value, stacked on its source and on its target', () => {
        const layout = sankeyLayout(sankeyGraph(FLOW, FIELDS)!, AREA);
        const budget = node(layout, 'Budget');
        const out = layout.links.filter(l => l.source === budget);
        expect(out.reduce((s, l) => s + l.width, 0)).toBeCloseTo(budget.height, 5);
        for (const l of out) {
            expect(l.y0 - l.width / 2).toBeGreaterThanOrEqual(budget.y - 0.01);
            expect(l.y0 + l.width / 2).toBeLessThanOrEqual(budget.y + budget.height + 0.01);
        }
    });

    it('rejects a cycle with a warning, and lays nothing out', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const cyclic = [...FLOW, { source: 'Savings', target: 'Salary', value: 5 }];
        expect(sankeyGraph(cyclic, FIELDS)).toBeNull();
        expect(warn).toHaveBeenCalled();
        expect(String(warn.mock.calls[0][0])).toContain('cycle');
    });

    it('skips a link without a positive value', () => {
        const g = sankeyGraph([...FLOW, { source: 'Budget', target: 'Fun', value: 0 }, { source: 'Budget', target: 'X', value: 'n/a' }], FIELDS)!;
        expect(g.nodes.map(n => n.name)).not.toContain('Fun');
        expect(g.links).toHaveLength(4);
    });

    it('finds the node, or the link, under the pointer', () => {
        const layout = sankeyLayout(sankeyGraph(FLOW, FIELDS)!, AREA);
        const budget = node(layout, 'Budget');
        expect(sankeyAt(layout, budget.x + budget.width / 2, budget.y + budget.height / 2)).toEqual({ kind: 'node', node: budget });
        const link = layout.links[0];
        const midX = (link.source.x + link.source.width + link.target.x) / 2;
        const hit = sankeyAt(layout, midX, (link.y0 + link.y1) / 2);
        expect(hit?.kind).toBe('link');
        expect(sankeyAt(layout, AREA.width / 2, AREA.height + 50)).toBeNull();
    });
});

describe('the sankey, said and walked', () => {
    const config: ChartConfig = { type: 'sankey', data: FLOW };

    it('the data table lists the links', () => {
        const table = chartDataTable(config, new Set(), 'Category')!;
        expect(table.columns).toEqual(['source', 'target', 'value']);
        expect(table.rows[2]).toEqual(['Budget', 'Rent', '30']);
        expect(table.indices).toEqual([0, 1, 2, 3]);
    });

    it('the keyboard walks the nodes in column order, each with its in and out totals', () => {
        const nodes = sankeyNodeTable(config, { incoming: 'in', outgoing: 'out' })!;
        expect(nodes.rows.map(r => r[0])).toEqual(['Salary', 'Freelance', 'Budget', 'Rent', 'Savings']);
        expect(nodes.rows[2]).toEqual(['Budget', '80', '80']);
        expect(nodes.columns.slice(1)).toEqual(['in', 'out']);
        // A row's index is its node's: what a click on the node reports.
        const g = sankeyGraph(FLOW, FIELDS)!;
        expect(nodes.indices).toEqual(sankeyKeyOrder(g));
        expect(nodes.indices.map(i => g.nodes[i].name)).toEqual(nodes.rows.map(r => r[0]));
        expect(navigableSeries(config, new Set())).toEqual(['']);
    });

    it('reads its fields from sourceField, targetField and valueField', () => {
        const renamed = FLOW.map(r => ({ from: r.source, to: r.target, amount: r.value }));
        const table = sankeyNodeTable({ type: 'sankey', data: renamed, sankey: { sourceField: 'from', targetField: 'to', valueField: 'amount' } },
            { incoming: 'in', outgoing: 'out' })!;
        expect(table.rows.map(r => r[0])).toEqual(['Salary', 'Freelance', 'Budget', 'Rent', 'Savings']);
    });

    it('a node can be selected', () => {
        expect(SELECTABLE_TYPES.has('sankey')).toBe(true);
    });
});

describe('the sankey under the pointer and the keyboard', () => {
    const config: ChartConfig = { special, type: 'sankey', data: FLOW };
    const geometry: ChartGeometry = {
        config, area: AREA, series: [{ name: '', data: [], color: '', type: 'sankey' }], legendItems: [], seriesAxisIndex: [0],
        xScale: undefined, yScale: undefined as never, yScaleRight: null, pixelCache: new Map(), pieSlices: [], candleData: [],
        heatmapData: null, heatmapValueField: '',
    };
    const layout = sankeyOf(config, AREA)!;
    const centreOf = (name: string) => { const n = node(layout, name); return [n.x + n.width / 2, n.y + n.height / 2] as const; };

    it('a click on a node reports it, with its in and out totals; a click on a link reports nothing', () => {
        const budget = node(layout, 'Budget');
        expect(pointAt(geometry, ...centreOf('Budget'))).toEqual({
            series: '', index: budget.index, value: 80, datum: { name: 'Budget', incoming: 80, outgoing: 80 },
        });
        const link = layout.links[0];
        expect(pointAt(geometry, (link.source.x + link.source.width + link.target.x) / 2, (link.y0 + link.y1) / 2)).toBeNull();
        expect(pointInfo(geometry, '', budget.index)?.value).toBe(80);
    });

    it('the tooltip says a link as "source → target" with its value, a node with its throughput', () => {
        const link = layout.links.find(l => l.source.name === 'Salary')!;
        const onLink = markHover(geometry, (link.source.x + link.source.width + link.target.x) / 2, (link.y0 + link.y1) / 2, THEME)!;
        expect(onLink.info.points.map(p => [p.series.name, p.point.y])).toEqual([['Salary → Budget', 60]]);
        expect(onLink.overlay).toBeTypeOf('function');
        const onNode = markHover(geometry, ...centreOf('Savings'), THEME)!;
        expect(onNode.info.points.map(p => [p.series.name, p.point.y])).toEqual([['Savings', 50]]);
        expect(markHover(geometry, AREA.width / 2, AREA.height + 40, THEME)).toBeNull();
    });

    it('the keyboard lands on the nodes in column order', () => {
        const names = [0, 1, 2, 3, 4].map(i => {
            const t = focusTarget(geometry, i)!;
            expect(t.mark).toBe(true);
            return layout.nodes.find(n => t.x === n.x + n.width / 2 && t.y === n.y + n.height / 2)!.name;
        });
        expect(names).toEqual(['Salary', 'Freelance', 'Budget', 'Rent', 'Savings']);
    });
});
