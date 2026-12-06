// The chart's interaction (#1657): which mark is under the pointer, what the tooltip shows there,
// which legend item a click lands on, and where the keyboard's point is. Functions over a snapshot of
// what the engine drew — its geometry — as marks.ts is; the engine draws and shows what they find.

import type { ChartArea, ChartTheme, PointHit, Series, TooltipInfo } from './types';
import type { CanvasRenderer } from './renderer';
import type { ChartConfig } from './config';
import type { LegendHit, LegendItem } from './legend';
import type { Scale } from './scales';
import type { HeatmapData } from './build-series';
import type { LinePx } from '../series/line';
import type { PieSlice } from '../series/pie';
import type { CandlePoint } from '../series/candlestick';
import { barAt, sliceAt, funnelAt, nearestPoint, heatCellAt, categoryAt, radarPointAt } from './marks';
import { barSlot } from '../series/bar';
import { funnelLayout } from '../series/funnel';
import { sankeyOf, sankeyAt, sankeyKeyOrder, type SankeyNode } from '../series/sankey';
import { drawSankeyHover, sankeyColour } from '../series/sankey-draw';
import { bulletOf, bulletAt, bulletBand, bulletFieldsOf } from '../series/bullet';
import { treemapOf, treemapAt, treemapTree, treemapFocus, treemapVisible, treemapFieldsOf } from '../series/treemap';
import { treemapColour } from '../series/treemap-draw';

/** What the engine drew last: the plot, its series and scales, and where each mark is. */
export interface ChartGeometry {
    config: ChartConfig;
    area: ChartArea | undefined;
    series: readonly Series[];
    legendItems: readonly LegendItem[];
    /** Per series: which Y axis (0 = left, 1 = right). */
    seriesAxisIndex: readonly number[];
    xScale: Scale | undefined;
    yScale: Scale;
    yScaleRight: Scale | null;
    /** Each line's points in pixels, by series name. */
    pixelCache: ReadonlyMap<string, LinePx[]>;
    pieSlices: PieSlice[];
    candleData: CandlePoint[];
    heatmapData: HeatmapData | null;
    /** A heatmap's value field: the series its cells' clicks name. */
    heatmapValueField: string;
}

const isPieType = (g: ChartGeometry) => g.config.type === 'pie' || g.config.type === 'doughnut';
const visibleIn = (g: ChartGeometry, s: Series) => !!g.legendItems.find(l => l.name === s.name)?.visible;
const yScaleOf = (g: ChartGeometry, s: Series) =>
    (g.seriesAxisIndex[g.series.indexOf(s)] === 1 && g.yScaleRight ? g.yScaleRight : g.yScale);

/** The mark under (mx, my), by what this chart type draws: one hit-test per kind (marks.ts, #1620). */
export function pointAt(g: ChartGeometry, mx: number, my: number): PointHit | null {
    const type = g.config?.type;
    if (!g.area || !type || type === 'gauge') return null;
    const area = g.area;
    const single = g.series[0]?.name ?? '';
    if (type === 'pie' || type === 'doughnut') return sliceAt(g.pieSlices, area, type === 'doughnut', single, mx, my);
    if (type === 'funnel') return g.series[0] ? funnelAt(funnelLayout(g.series[0].data, area), single, mx, my) : null;
    if (type === 'sankey') {
        // A click selects a node; a link only shows its flow on the hover.
        const layout = sankeyOf(g.config, area);
        const hit = layout && sankeyAt(layout, mx, my);
        return hit?.kind === 'node' ? nodeHit(g, hit.node) : null;
    }
    if (type === 'bullet') {
        const layout = bulletOf(g.config, area);
        const hit = layout && bulletAt(layout, mx, my);
        return hit ? pointInfo(g, single, hit.row.index) : null;
    }
    if (type === 'treemap') {
        // A click anywhere in a shown rectangle, nested children included, is a click on it: what a
        // drill-down zooms into.
        const layout = treemapOf(g.config, area);
        const hit = layout && treemapAt(layout, mx, my);
        return hit ? pointInfo(g, '', hit.top) : null;
    }
    if (type === 'heatmap' && g.heatmapData) {
        const h = g.heatmapData;
        return heatCellAt(h.cells, h.xLabels, h.yLabels, area, g.config.data, g.heatmapValueField, mx, my);
    }
    if (type === 'candlestick') {
        const i = categoryAt(g.candleData.length, area, mx);
        return i === null ? null : pointInfo(g, '', g.candleData[i].index);
    }
    const visible = g.series.filter(s => visibleIn(g, s));
    if (type === 'radar') {
        const maxVal = Math.max(...visible.flatMap(s => s.data.map(p => p.y)), 1);
        const hit = radarPointAt(visible.map(s => ({ ...s, data: s.data.map(p => ({ ...p, y: p.y / maxVal })) })), area, mx, my);
        return hit && pointInfo(g, hit.series, hit.index);
    }
    const bars = visible.filter(s => s.type === 'bar');
    return nearestPoint([...g.pixelCache.entries()], mx, my)
        ?? (bars.length && g.xScale ? barAt(bars, (s) => yScaleOf(g, s), g.xScale, area, !!g.config.stacked, mx, my) : null);
}

/** The mark `series`/`index` as a click on it reports it: its value and its record; null when there is none. */
export function pointInfo(g: ChartGeometry, series: string, index: number): PointHit | null {
    if (g.config?.type === 'sankey') {
        const node = g.area ? sankeyOf(g.config, g.area)?.nodes[index] : undefined;
        return node ? nodeHit(g, node) : null;
    }
    // A treemap's mark is the index-th node of the level shown (#1676), its datum the row it was read from.
    if (g.config?.type === 'treemap') {
        const root = treemapTree(g.config.data ?? [], treemapFieldsOf(g.config));
        const node = treemapVisible(root, g.config.treemap?.path ?? [])[index];
        return node ? { series: '', index, value: node.value, datum: node.raw } : null;
    }
    const datum = g.config?.data?.[index];
    if (!datum) return null;
    if (g.config.type === 'candlestick') {
        const c = g.candleData.find(k => k.index === index);
        return c ? { series: '', index, value: { open: c.open, high: c.high, low: c.low, close: c.close }, datum } : null;
    }
    if (g.config.type === 'heatmap') return { series: g.heatmapValueField, index, value: datum[g.heatmapValueField], datum };
    const s = g.series.find(k => k.name === series);
    const p = s?.data.find(k => k.index === index);
    return s && p ? { series: s.name, index, value: p.y, datum } : null;
}

/**
 * A sankey's node as a click reports it (#1674): its index among the nodes, its throughput, and as its
 * datum its name and its in and out totals — a node is no record of the data, its links are.
 */
function nodeHit(g: ChartGeometry, node: SankeyNode): PointHit {
    return { series: g.series[0]?.name ?? '', index: node.index, value: node.value, datum: { name: node.name, incoming: node.incoming, outgoing: node.outgoing } };
}

/** The tooltip of a mark under the pointer, and what to draw over the plot for it. */
export interface MarkHover {
    info: TooltipInfo;
    /** Drawn over the plot, drawn again first: a sankey's flows through what the pointer is on. */
    overlay?: (r: CanvasRenderer, theme: ChartTheme) => void;
}

/**
 * The hover of a chart drawn as marks, not over a category axis: a pie's slice, or a sankey's node
 * ("Budget: 80") or link ("Salary → Budget: 60"). Null off every mark.
 */
export function markHover(g: ChartGeometry, mx: number, my: number, theme: ChartTheme): MarkHover | null {
    if (g.config.type === 'bullet') return bulletHover(g, mx, my);
    if (g.config.type === 'treemap') return treemapHover(g, mx, my, theme);
    if (g.config.type !== 'sankey') {
        const info = pieHover(g, mx, my);
        return info && { info };
    }
    const layout = g.area ? sankeyOf(g.config, g.area) : null;
    const hit = layout && sankeyAt(layout, mx, my);
    if (!layout || !hit) return null;
    const [name, value, from] = hit.kind === 'node'
        ? [hit.node.name, hit.node.value, hit.node]
        : [`${hit.link.source.name} → ${hit.link.target.name}`, hit.link.value, hit.link.source];
    const series = { name, data: [], color: sankeyColour(from, theme.palette) };
    return {
        info: { x: mx, y: my, label: '', points: [{ series, point: { x: name, y: value, raw: {}, index: from.index }, px: mx, py: my }] },
        overlay: (r, theme) => drawSankeyHover(r, layout, hit, theme),
    };
}

/**
 * A treemap's tooltip (#1676): the deepest rectangle under the pointer, its path from the level shown
 * as the label, and its value with its share of the focus ("Paris: 15 (30%)"). It names what a
 * rectangle too small for its label does not.
 */
function treemapHover(g: ChartGeometry, mx: number, my: number, theme: ChartTheme): MarkHover | null {
    const layout = g.area ? treemapOf(g.config, g.area) : null;
    const hit = layout && treemapAt(layout, mx, my);
    if (!hit) return null;
    const path = g.config.treemap?.path ?? [];
    const focus = treemapFocus(treemapTree(g.config.data ?? [], treemapFieldsOf(g.config)), path);
    const share = focus.value ? hit.node.value / focus.value : 0;
    const colour = treemapColour(hit, theme);
    return {
        info: {
            x: mx, y: my, label: hit.node.path.slice(path.length).join(' › '),
            points: [{
                series: { name: hit.node.name, data: [], color: colour }, point: { x: hit.node.name, y: hit.node.value, raw: hit.node.raw, index: hit.top },
                px: mx, py: my, text: (nf) => `${nf.number(hit.node.value)} (${nf.percent(share)})`,
            }],
        },
    };
}

/** A bullet's tooltip (#1675): its label, its measure, its target and the band the measure is in. */
function bulletHover(g: ChartGeometry, mx: number, my: number): MarkHover | null {
    const layout = g.area ? bulletOf(g.config, g.area) : null;
    const hit = layout && bulletAt(layout, mx, my);
    const series = g.series[0];
    if (!hit || !series) return null;
    const f = bulletFieldsOf(g.config);
    const point = series.data.find(p => p.index === hit.row.index);
    if (!point) return null;
    const plain = { data: [], color: 'currentColor' };
    const band = bulletBand(hit.row);
    const points: TooltipInfo['points'] = [{ series, point, px: mx, py: my }];
    if (hit.row.target !== null) points.push({ series: { ...plain, name: f.target }, point: { ...point, y: hit.row.target }, px: mx, py: my });
    if (band) {
        points.push({
            series: { ...plain, name: f.ranges }, point, px: mx, py: my,
            text: (nf) => (band.to === null ? `> ${nf.number(band.from)}` : `${nf.number(band.from)}–${nf.number(band.to)}`),
        });
    }
    return { info: { x: mx, y: my, label: hit.row.label, points } };
}

/**
 * The tooltip of a cartesian chart at (mx, my): the point of each visible series at that category —
 * a bar's on the bar it belongs to, a line's the nearest — and the category's label. Null when no
 * series has a point there.
 */
export function cartesianHover(g: ChartGeometry, mx: number, my: number): TooltipInfo | null {
    const area = g.area!;
    const info: TooltipInfo = { x: mx, y: my, points: [], label: '' };

    // The bar series that are actually drawn, in the order drawBars receives them: a grouped
    // bar's x depends on its index AMONG THE BARS, not among all series.
    const visibleBars = g.series.filter(s => s.type === 'bar' && visibleIn(g, s));

    for (const s of g.series) {
        if (!visibleIn(g, s)) continue;

        if (s.type === 'bar') {
            // Bar: find by category index
            if (!s.data.length) continue;
            const catWidth = area.width / s.data.length;
            const catIdx = Math.floor((mx - area.x) / catWidth);
            const point = s.data[Math.max(0, Math.min(catIdx, s.data.length - 1))];
            if (point) {
                const yS = yScaleOf(g, s);
                // On the bar it belongs to, not on the centre of the category: with two series
                // both markers would stack over the gap between the two bars.
                const slot = barSlot(
                    g.xScale!.map(point.x), visibleBars.indexOf(s), visibleBars.length,
                    area, s.data.length, !!g.config.stacked,
                );
                info.points.push({ series: s, point, px: slot.centre, py: yS.map(point.y) });
                if (!info.label) info.label = String(point.x);
            }
        } else {
            // Line: find closest point
            const cache = g.pixelCache.get(s.name);
            if (!cache?.length) continue;
            let closest = cache[0];
            let minDist = Math.abs(cache[0].x - mx);
            for (let i = 1; i < cache.length; i++) {
                const d = Math.abs(cache[i].x - mx);
                if (d < minDist) { minDist = d; closest = cache[i]; }
            }
            info.points.push({ series: s, point: closest.point, px: closest.x, py: closest.y });
            if (!info.label) info.label = String(closest.point.x);
        }
    }
    return info.points.length ? info : null;
}

/** The tooltip of a pie's slice under (mx, my); null outside the circle or between slices. */
export function pieHover(g: ChartGeometry, mx: number, my: number): TooltipInfo | null {
    const area = g.area!;
    const cx = area.x + area.width / 2;
    const cy = area.y + area.height / 2;
    const dx = mx - cx, dy = my - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = Math.min(area.width, area.height) / 2 * 0.85;
    if (dist > radius) return null;
    let angle = Math.atan2(dy, dx);
    if (angle < -Math.PI / 2) angle += Math.PI * 2;
    for (const slice of g.pieSlices) {
        if (angle >= slice.startAngle && angle < slice.endAngle) {
            return {
                x: mx, y: my,
                points: [{ series: { name: slice.label, data: [], color: slice.color }, point: slice.point, px: mx, py: my }],
                label: slice.label,
            };
        }
    }
    return null;
}

/** The name of the legend item drawn on the canvas at (mx, my); null when none. */
export function legendHitAt(hits: readonly LegendHit[], mx: number, my: number): string | null {
    for (const hit of hits) {
        const r = hit.rect;
        if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return hit.name;
    }
    return null;
}

/**
 * Where the keyboard's index-th point is, for the hover to show it: inside a pie's slice, on a
 * sankey's node (in the order the keyboard walks them), or on a category of the first visible series.
 * `mark` when it is on a mark, not a category. Null when there is no such point.
 */
export function focusTarget(g: ChartGeometry, index: number): { mark: boolean; x: number; y: number } | null {
    const area = g.area!;
    if (isPieType(g)) {
        const slice = g.pieSlices[index];
        if (!slice) return null;
        const mid = (slice.startAngle + slice.endAngle) / 2;
        const radius = Math.min(area.width, area.height) / 2 * 0.5;
        return { mark: true, x: area.x + area.width / 2 + Math.cos(mid) * radius, y: area.y + area.height / 2 + Math.sin(mid) * radius };
    }
    if (g.config.type === 'sankey') {
        const layout = sankeyOf(g.config, area);
        const node = layout?.nodes[sankeyKeyOrder(layout)[index]];
        return node ? { mark: true, x: node.x + node.width / 2, y: node.y + node.height / 2 } : null;
    }
    if (g.config.type === 'treemap') {
        // The index-th rectangle of the level shown, at its top left (its own, not a nested child's).
        const m = treemapOf(g.config, area)?.find(k => k.level === 1 && k.top === index);
        return m ? { mark: true, x: m.rect.x + Math.min(4, m.rect.width / 2), y: m.rect.y + Math.min(4, m.rect.height / 2) } : null;
    }
    if (g.config.type === 'bullet') {
        // On the bullet's band, past its label: where the pointer would show its tooltip.
        const m = bulletOf(g.config, area)?.[index];
        const band = m?.bands[0] ?? m?.bar;
        return m && band ? { mark: true, x: band.x + band.width / 2, y: band.y + band.height / 2 } : null;
    }
    const series = g.series.find(s => visibleIn(g, s));
    const point = series?.data[index];
    if (!point || !g.xScale) return null;
    return { mark: false, x: g.xScale.map(point.x), y: area.y + area.height / 2 };
}
