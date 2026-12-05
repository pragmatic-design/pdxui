// Treemap series (#1676): part-to-whole over a hierarchy. Rows nest by a children field; a leaf is
// worth its value, a parent the sum of its children. One level is shown at a time — the children of
// the node the drill-down is on — laid out squarified (Bruls, Huizing, van Wijk), each rectangle's
// area its share, with `depth` levels drawn nested. Drawing is in treemap-draw.ts.

import type { ChartArea } from '../core/types';
import type { ChartConfig } from '../core/config';

/** The fields a node's label, value and children are read from. */
export interface TreemapFields { label: string; value: string; children: string }

export interface TreemapNode {
    name: string;
    /** Its own value for a leaf; the sum of its children for a parent. */
    value: number;
    children: TreemapNode[];
    /** The names from the root's children down to it: what a drill-down names. */
    path: string[];
    /** The row it was read from. */
    raw: Record<string, unknown>;
}

export interface Rect { x: number; y: number; width: number; height: number }

/** One rectangle laid out: its node, where it is, its level below the focus (1 = shown), its top-level ancestor's place. */
export interface TreemapMark { node: TreemapNode; rect: Rect; level: number; top: number }

/** The fields of `config`'s rows: `xField` (or `name`), `valueField` (or `value`), `childrenField` (or `children`). */
export function treemapFieldsOf(config: Pick<ChartConfig, 'xField' | 'treemap'>): TreemapFields {
    return {
        label: config.xField || 'name',
        value: config.treemap?.valueField || 'value',
        children: config.treemap?.childrenField || 'children',
    };
}

/** The tree of `rows`, under a root named ''. A node with no positive value — a leaf without one, a parent whose children have none — is left out. */
export function treemapTree(rows: readonly Record<string, unknown>[], f: TreemapFields): TreemapNode {
    const build = (row: Record<string, unknown>, parent: string[]): TreemapNode | null => {
        const name = String(row[f.label] ?? '');
        const path = [...parent, name];
        const nested = row[f.children];
        const children = Array.isArray(nested)
            ? nested.map(c => build(c as Record<string, unknown>, path)).filter((c): c is TreemapNode => c !== null)
            : [];
        const value = Array.isArray(nested) ? children.reduce((s, c) => s + c.value, 0) : Number(row[f.value]);
        return value > 0 ? { name, value, children, path, raw: row } : null;
    };
    const children = rows.map(r => build(r, [])).filter((c): c is TreemapNode => c !== null);
    return { name: '', value: children.reduce((s, c) => s + c.value, 0), children, path: [], raw: {} };
}

/** The node `path` names under `root`: down as far as the names exist. */
export function treemapFocus(root: TreemapNode, path: readonly string[]): TreemapNode {
    let node = root;
    for (const name of path) {
        const next = node.children.find(c => c.name === name);
        if (!next) break;
        node = next;
    }
    return node;
}

/** `node`'s children, largest first (ties in their order): the order they are laid out, listed and walked. */
const largestFirst = (node: TreemapNode): TreemapNode[] =>
    node.children.map((c, i) => ({ c, i })).sort((a, b) => b.c.value - a.c.value || a.i - b.i).map(x => x.c);

/** The level shown under the drill-down's focus: what the data table lists and the keyboard walks. */
export function treemapVisible(root: TreemapNode, path: readonly string[]): TreemapNode[] {
    return largestFirst(treemapFocus(root, path));
}

/**
 * `values` (positive) laid out squarified in `area`, one rectangle each, in `values`' order. Each
 * rectangle's area is its share of the area; rows are added to a strip along the shorter side while
 * that does not worsen the strip's worst aspect ratio.
 */
export function squarify(values: readonly number[], area: Rect): Rect[] {
    const out: Rect[] = values.map(() => ({ x: area.x, y: area.y, width: 0, height: 0 }));
    const total = values.reduce((s, v) => s + v, 0);
    if (!(total > 0) || area.width <= 0 || area.height <= 0) return out;
    const scale = (area.width * area.height) / total;
    const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a] || a - b);
    const size = (i: number) => values[i] * scale;
    const worst = (row: number[], side: number): number => {
        const s = row.reduce((t, i) => t + size(i), 0);
        const max = Math.max(...row.map(size));
        const min = Math.min(...row.map(size));
        return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
    };
    // The strip along the shorter side of what is left; returns what is left after it.
    const place = (row: number[], r: Rect): Rect => {
        const s = row.reduce((t, i) => t + size(i), 0);
        if (r.width >= r.height) {
            const t = s / r.height;
            let y = r.y;
            for (const i of row) { const h = size(i) / t; out[i] = { x: r.x, y, width: t, height: h }; y += h; }
            return { x: r.x + t, y: r.y, width: r.width - t, height: r.height };
        }
        const t = s / r.width;
        let x = r.x;
        for (const i of row) { const w = size(i) / t; out[i] = { x, y: r.y, width: w, height: t }; x += w; }
        return { x: r.x, y: r.y + t, width: r.width, height: r.height - t };
    };
    let rest: Rect = { ...area };
    let row: number[] = [];
    for (let k = 0; k < order.length;) {
        const side = Math.min(rest.width, rest.height);
        if (!row.length || worst([...row, order[k]], side) <= worst(row, side)) { row.push(order[k]); k++; }
        else { rest = place(row, rest); row = []; }
    }
    if (row.length) place(row, rest);
    return out;
}

/** The padding inside a parent around its nested children. */
const INSET = 2;

/**
 * The rectangles for the drill-down at `path`: the focus's children over `area` (level 1), and inside
 * each, below a `header` strip for its name, its own children, down to `depth` levels. A parent too
 * small to hold its children draws none. Parents come before their children: drawn in order, a child
 * covers its parent.
 */
export function treemapLayout(root: TreemapNode, path: readonly string[], area: Rect, o: { depth: number; header: number }): TreemapMark[] {
    const marks: TreemapMark[] = [];
    const lay = (nodes: TreemapNode[], r: Rect, level: number, top: number | null) => {
        const rects = squarify(nodes.map(n => n.value), r);
        nodes.forEach((node, i) => {
            const at = top ?? i;
            marks.push({ node, rect: rects[i], level, top: at });
            if (level >= o.depth || !node.children.length) return;
            const inner = {
                x: rects[i].x + INSET, y: rects[i].y + o.header,
                width: rects[i].width - 2 * INSET, height: rects[i].height - o.header - INSET,
            };
            if (inner.width > 4 && inner.height > 4) lay(largestFirst(node), inner, level + 1, at);
        });
    };
    lay(treemapVisible(root, path), area, 1, null);
    return marks;
}

/** The deepest rectangle under (mx, my); null outside them all. */
export function treemapAt(layout: readonly TreemapMark[], mx: number, my: number): TreemapMark | null {
    for (let i = layout.length - 1; i >= 0; i--) {
        const r = layout[i].rect;
        if (mx >= r.x && mx <= r.x + r.width && my >= r.y && my <= r.y + r.height) return layout[i];
    }
    return null;
}

/** The last layout drawn for each chart, by its config — the object its drawing and its pointer share. */
const laidOut = new WeakMap<ChartConfig, { key: string; layout: TreemapMark[] }>();

/**
 * `config`'s treemap laid out in `area`. With `header` (the drawing, which knows its font) it is laid
 * out and kept; without (the pointer), the kept layout is returned while it is for the same area.
 */
export function treemapOf(config: ChartConfig, area: ChartArea, header?: number): TreemapMark[] | null {
    const key = [area.x, area.y, area.width, area.height].join('|');
    if (header === undefined) {
        const known = laidOut.get(config);
        return known?.key === key ? known.layout : null;
    }
    const root = treemapTree(config.data ?? [], treemapFieldsOf(config));
    const layout = treemapLayout(root, config.treemap?.path ?? [], area, { depth: Math.max(1, config.treemap?.depth ?? 2), header });
    laidOut.set(config, { key, layout });
    return layout;
}
