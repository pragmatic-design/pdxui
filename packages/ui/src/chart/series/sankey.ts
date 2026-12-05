// Sankey series (#1674): flows between stages, from links { source, target, value }. The nodes are
// derived from the links; each stands in the column of its longest path from a source, as tall as
// its throughput, and the links are bands as wide as their value. A cycle has no columns: it is
// rejected with a dev warning, and nothing is drawn. Drawing is in sankey-draw.ts.

import { DEV } from '@pdxui/core';
import type { ChartArea } from '../core/types';
import type { ChartConfig } from '../core/config';

/** The fields a link's source, target and value are read from. */
export interface SankeyFields { source: string; target: string; value: string }

export interface SankeyNode {
    name: string;
    /** Its index among the nodes, in the order the links first name them: what a click on it reports. */
    index: number;
    incoming: number;
    outgoing: number;
    /** Its throughput, the larger of the two: what its height is drawn from. */
    value: number;
    column: number;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface SankeyLink {
    source: SankeyNode;
    target: SankeyNode;
    value: number;
    /** The record it was read from. */
    index: number;
    /** Its band's width, and the band's centre where it leaves its source (y0) and enters its target (y1). */
    width: number;
    y0: number;
    y1: number;
}

export interface SankeyGraph { nodes: SankeyNode[]; links: SankeyLink[] }

/** What lies under the pointer: a node, or a link's band. */
export type SankeyHit = { kind: 'node'; node: SankeyNode } | { kind: 'link'; link: SankeyLink };

const NODE_WIDTH = 12;
const NODE_PADDING = 10;
/** Passes of the relaxation that moves each node towards the nodes it is linked to, to reduce crossings. */
const RELAX_PASSES = 6;

/** The fields of `config`'s links: `sourceField`, `targetField`, `valueField`, or those names. */
export function sankeyFieldsOf(config: Pick<ChartConfig, 'sankey'>): SankeyFields {
    const s = config.sankey;
    return { source: s?.sourceField || 'source', target: s?.targetField || 'target', value: s?.valueField || 'value' };
}

/** The data a cycle was reported for: one warning per data, not one per draw. */
const warnedCycle = new WeakSet<object>();

/**
 * The nodes and links of `rows`, the nodes in columns. A link without a positive value is skipped.
 * Null when there is no link, or when the links make a cycle (a dev warning says so).
 */
export function sankeyGraph(rows: readonly Record<string, unknown>[], f: SankeyFields): SankeyGraph | null {
    const nodes: SankeyNode[] = [];
    const byName = new Map<string, SankeyNode>();
    const nodeOf = (name: string): SankeyNode => {
        let n = byName.get(name);
        if (!n) {
            n = { name, index: nodes.length, incoming: 0, outgoing: 0, value: 0, column: 0, x: 0, y: 0, width: 0, height: 0 };
            byName.set(name, n);
            nodes.push(n);
        }
        return n;
    };
    const links: SankeyLink[] = [];
    rows.forEach((row, index) => {
        const value = Number(row[f.value]);
        if (!(value > 0) || row[f.source] == null || row[f.target] == null) return;
        const source = nodeOf(String(row[f.source]));
        const target = nodeOf(String(row[f.target]));
        source.outgoing += value;
        target.incoming += value;
        links.push({ source, target, value, index, width: 0, y0: 0, y1: 0 });
    });
    if (!links.length) return null;
    for (const n of nodes) n.value = Math.max(n.incoming, n.outgoing);

    // Columns by the longest path from a source, in topological order (Kahn). A node never reached
    // is on a cycle.
    const pending = nodes.map(() => 0);
    const outs = nodes.map(() => [] as SankeyLink[]);
    for (const l of links) { pending[l.target.index]++; outs[l.source.index].push(l); }
    const queue = nodes.filter(n => pending[n.index] === 0);
    let reached = 0;
    while (queue.length) {
        const n = queue.shift()!;
        reached++;
        for (const l of outs[n.index]) {
            l.target.column = Math.max(l.target.column, n.column + 1);
            if (--pending[l.target.index] === 0) queue.push(l.target);
        }
    }
    if (reached < nodes.length) {
        if (DEV && !warnedCycle.has(rows)) {
            warnedCycle.add(rows);
            const stuck = nodes.filter(n => pending[n.index] > 0).map(n => n.name);
            console.warn(`[pdx-chart] the sankey's links make a cycle (through ${stuck.join(', ')}): a sankey flows one way, so nothing is drawn.`);
        }
        return null;
    }
    return { nodes, links };
}

/** The nodes' indices in the order the keyboard walks them: by column, then as the links first name them. */
export function sankeyKeyOrder(g: { nodes: readonly SankeyNode[] }): number[] {
    return [...g.nodes].sort((a, b) => a.column - b.column || a.index - b.index).map(n => n.index);
}

const centre = (n: SankeyNode) => n.y + n.height / 2;

/** `g` laid out in `area`: a copy, the graph is left as it was. */
export function sankeyLayout(g: SankeyGraph, area: ChartArea): SankeyGraph {
    const nodes = g.nodes.map(n => ({ ...n }));
    const links = g.links.map(l => ({ ...l, source: nodes[l.source.index], target: nodes[l.target.index] }));
    const maxCol = Math.max(...nodes.map(n => n.column));
    const cols: SankeyNode[][] = Array.from({ length: maxCol + 1 }, () => []);
    for (const n of nodes) cols[n.column].push(n);
    const ins = nodes.map(() => [] as SankeyLink[]);
    const outs = nodes.map(() => [] as SankeyLink[]);
    for (const l of links) { outs[l.source.index].push(l); ins[l.target.index].push(l); }

    // The padding between the nodes of a column, smaller where a column has many; one scale of
    // value to pixels, the one the fullest column fits with.
    const tallest = Math.max(...cols.map(c => c.length));
    const pad = tallest > 1 ? Math.min(NODE_PADDING, (area.height * 0.4) / (tallest - 1)) : 0;
    const ky = Math.min(...cols.map(c => (area.height - pad * (c.length - 1)) / c.reduce((s, n) => s + n.value, 0)));
    const width = Math.min(NODE_WIDTH, area.width / (maxCol + 1));
    for (const c of cols) {
        let y = area.y;
        for (const n of c) {
            n.width = width;
            n.height = n.value * ky;
            n.x = maxCol ? area.x + (n.column * (area.width - width)) / maxCol : area.x + (area.width - width) / 2;
            n.y = y;
            y += n.height + pad;
        }
    }
    for (const l of links) l.width = l.value * ky;

    // Push a column's nodes apart and inside the plot: down from the top, then up from the bottom.
    const resolve = (c: SankeyNode[]) => {
        c.sort((a, b) => a.y - b.y);
        let top = area.y;
        for (const n of c) { n.y = Math.max(n.y, top); top = n.y + n.height + pad; }
        let bottom = area.y + area.height;
        for (let i = c.length - 1; i >= 0; i--) {
            const n = c[i];
            if (n.y + n.height > bottom) n.y = bottom - n.height;
            bottom = n.y - pad;
        }
    };
    // Each node moves towards the weighted centre of the nodes it is linked to, left to right by
    // its sources, then right to left by its targets.
    const towards = (n: SankeyNode, along: SankeyLink[], other: (l: SankeyLink) => SankeyNode, alpha: number) => {
        const total = along.reduce((s, l) => s + l.value, 0);
        if (!total) return;
        const target = along.reduce((s, l) => s + centre(other(l)) * l.value, 0) / total;
        n.y += (target - centre(n)) * alpha;
    };
    for (let pass = 0; pass < RELAX_PASSES; pass++) {
        const alpha = Math.pow(0.99, pass);
        for (let c = 1; c <= maxCol; c++) {
            for (const n of cols[c]) towards(n, ins[n.index], l => l.source, alpha);
            resolve(cols[c]);
        }
        for (let c = maxCol - 1; c >= 0; c--) {
            for (const n of cols[c]) towards(n, outs[n.index], l => l.target, alpha);
            resolve(cols[c]);
        }
    }

    // Each node's links stacked on it, in the order of the nodes at their other end: fewer crossings.
    for (const n of nodes) {
        let y = n.y;
        for (const l of [...outs[n.index]].sort((a, b) => centre(a.target) - centre(b.target))) { l.y0 = y + l.width / 2; y += l.width; }
        y = n.y;
        for (const l of [...ins[n.index]].sort((a, b) => centre(a.source) - centre(b.source))) { l.y1 = y + l.width / 2; y += l.width; }
    }
    return { nodes, links };
}

/** A link band's centre line is a cubic from (x0, y0) to (x1, y1), its control points at the middle x. */
function bandCentreAt(l: SankeyLink, mx: number): number | null {
    const x0 = l.source.x + l.source.width;
    const x1 = l.target.x;
    if (mx < x0 || mx > x1 || x1 <= x0) return null;
    // x(t) = x0 + (x1 - x0)(1.5t − 1.5t² + t³), increasing: found by bisection.
    const goal = (mx - x0) / (x1 - x0);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
        const t = (lo + hi) / 2;
        if (1.5 * t - 1.5 * t * t + t * t * t < goal) lo = t; else hi = t;
    }
    const t = (lo + hi) / 2;
    return l.y0 + (l.y1 - l.y0) * (3 * t * t - 2 * t * t * t);
}

/** The node under (mx, my), or else the topmost link band; null when neither. */
export function sankeyAt(layout: SankeyGraph, mx: number, my: number): SankeyHit | null {
    for (const node of layout.nodes) {
        if (mx >= node.x - 2 && mx <= node.x + node.width + 2 && my >= node.y && my <= node.y + node.height) return { kind: 'node', node };
    }
    for (let i = layout.links.length - 1; i >= 0; i--) {
        const link = layout.links[i];
        const y = bandCentreAt(link, mx);
        if (y !== null && Math.abs(my - y) <= Math.max(link.width / 2, 3)) return { kind: 'link', link };
    }
    return null;
}

/** The last layout of each data, by fields and area: the drawing, the hover and the clicks share it. */
const laidOut = new WeakMap<object, { key: string; layout: SankeyGraph | null }>();

/** `config`'s sankey laid out in `area`; null when it has no link or its links make a cycle. */
export function sankeyOf(config: Pick<ChartConfig, 'data' | 'sankey'>, area: ChartArea): SankeyGraph | null {
    const f = sankeyFieldsOf(config);
    const key = [f.source, f.target, f.value, area.x, area.y, area.width, area.height].join('|');
    const known = laidOut.get(config.data);
    if (known?.key === key) return known.layout;
    const graph = sankeyGraph(config.data, f);
    const layout = graph && sankeyLayout(graph, area);
    laidOut.set(config.data, { key, layout });
    return layout;
}
