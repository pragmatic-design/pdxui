// On demand for specialized plots. No canvas is allocated by this module.
import type { PlotState } from './draw-plot';
import type { CanvasRenderer } from './renderer';
import type { Series, ChartTheme, TooltipInfo, ChartArea, PointHit } from './types';
import type { ChartGeometry, MarkHover } from './interaction';
import { drawGauge, type GaugeConfig } from '../series/gauge';
import { drawRadarGrid, drawRadarSeries } from '../series/radar';
import { bulletOf, bulletFieldsOf, bulletAt, bulletBand } from '../series/bullet';
import { drawBullets } from '../series/bullet-draw';
import { drawHeatmap } from '../series/heatmap';
import { funnelAt, funnelPosition, heatCellAt } from './special-marks';
export { parseHeatmapData, heatStep } from '../series/heatmap';
import { drawFunnel, funnelValue, type FunnelStage } from '../series/funnel';
import { sankeyOf, sankeyAt } from '../series/sankey';
import { drawSankey, drawSankeyHover, sankeyColour } from '../series/sankey-draw';
import { treemapOf, treemapAt, treemapTree, treemapFocus, treemapFieldsOf } from '../series/treemap';
import { drawTreemap, treemapColour } from '../series/treemap-draw';

// Each frame has its own area. Read its painted stages even during the entrance animation.
const funnels = new WeakMap<ChartArea, FunnelStage[]>();

export function funnelFocus(area: ChartArea, index: number) {
    const s = funnels.get(area)?.[index];
    return s ? { mark: true, x: s.cx, y: s.y + s.height / 2 } : null;
}

export function hit(g: ChartGeometry, area: ChartArea, mx: number, my: number): PointHit | null {
    if (g.heatmapData) return heatCellAt(g.heatmapData, area, g.config.data, g.heatmapValueField, mx, my);
    const series = g.series[0];
    return series && g.config.type === 'funnel' ? funnelAt(funnels.get(area) ?? [], series.name, mx, my) : null;
}

export function paint(
    r: CanvasRenderer, s: PlotState, animProgress: number,
    singleMark?: { alpha(index: number): number; outlined(index: number): boolean; color: string },
): void {
    const { config, theme, numbers } = s;
    const area = s.area!;

    // Heatmap
    if (config.type === 'heatmap' && s.heatmapData) {
        const h = s.heatmapData;
        drawHeatmap(r, h, area, theme, animProgress, numbers, s.selection, s.heatmapValueField);
        return;
    }

    // Funnel
    if (config.type === 'funnel' && s.series.length > 0) {
        funnels.set(area, drawFunnel(r, s.series[0].data, area, theme, theme.palette, false, animProgress, numbers, singleMark));
        return;
    }

    // Sankey (#1674): nothing when its links make a cycle.
    if (config.type === 'sankey') {
        const layout = sankeyOf(config, area);
        if (layout) drawSankey(r, layout, theme, animProgress, singleMark);
        return;
    }

    // Treemap (#1676): a parent's header strip fits one line of its name.
    if (config.type === 'treemap') {
        const header = theme.fontSize + 10;
        const layout = treemapOf(config, area, header);
        if (layout) drawTreemap(r, layout, theme, header, animProgress);
        return;
    }

    // Gauge
    if (config.type === 'gauge') {
        const firstPoint = s.series[0]?.data[0];
        const gc: GaugeConfig = {
            value: firstPoint?.y ?? (config.gauge?.value ?? 0),
            min: config.gauge?.min ?? 0,
            max: config.gauge?.max ?? 100,
            label: config.gauge?.label ?? config.title,
            format: config.gauge?.format,
            ticks: config.gauge?.ticks,
            thresholds: config.gauge?.thresholds,
        };
        drawGauge(r, gc, area, theme, theme.palette[0], animProgress, numbers);
        return;
    }

    // Radar
    if (config.type === 'radar') {
        const labels = s.series[0]?.data.map(p => String(p.x)) ?? [];
        let maxVal = 1;
        for (const k of s.series) for (const p of k.data) maxVal = Math.max(maxVal, p.y);
        drawRadarGrid(r, labels, area, theme);
        for (const k of s.series.filter((_, i) => s.legendItems[i]?.visible !== false)) {
            const normalized: Series = { ...k, data: k.data.map(p => ({ ...p, y: p.y / maxVal })) };
            drawRadarSeries(r, normalized, area, animProgress);
        }
        return;
    }

    // Bullet (#1675): the labels measured here, so the value axes start after the widest one.
    if (config.type === 'bullet') {
        const vertical = config.bullet?.orientation === 'vertical';
        const font = `${theme.fontSize}px ${theme.fontFamily}`;
        const label = bulletFieldsOf(config).label;
        let widest = 0;
        for (const row of config.data) widest = Math.max(widest, r.measureText(String(row[label] ?? ''), font));
        const labelSpace = vertical ? theme.fontSize + 10 : Math.min(area.width * 0.4, widest + 12);
        const layout = bulletOf(config, area, labelSpace);
        if (layout) drawBullets(r, layout, theme, s.series[0]?.color || theme.palette[0], animProgress, singleMark);
        return;
    }
}

/** Hover uses the same colours and overlays as the optional canvas painter. */
export function hover(g: ChartGeometry, mx: number, my: number, theme: ChartTheme): MarkHover | null {
    if (g.config.type === 'funnel' && g.area) {
        const stages = funnels.get(g.area);
        if (!stages) return null;
        const pos = funnelPosition(stages, mx, my);
        if (pos < 0) return null;
        const point = stages[pos].point;
        const series = { name: g.series[0].name, data: [], color: theme.palette[pos % theme.palette.length] };
        return { info: { x: mx, y: my, label: String(point.x),
            points: [{ series, point, px: mx, py: my, text: nf => funnelValue(nf, point.y, stages[0].point.y) }] } };
    }
    if (g.config.type === 'heatmap' && g.heatmapData && g.area) {
        const grid = g.heatmapData;
        const hit = heatCellAt(grid, g.area, g.config.data, g.heatmapValueField, mx, my);
        if (!hit) return null;
        const cell = grid.cells[hit.index]!;
        const label = grid.yLabels[cell.row] + ' · ' + grid.xLabels[cell.col];
        const series = { name: hit.series, data: [], color: theme.palette[0] };
        const point = { x: label, y: cell.value, raw: g.config.data[hit.index], index: hit.index };
        return { info: { x: mx, y: my, label, points: [{ series, point, px: mx, py: my }] } };
    }
    if (g.config.type === 'bullet') return bulletHover(g, mx, my);
    if (g.config.type === 'treemap') return treemapHover(g, mx, my, theme);
    if (g.config.type !== 'sankey') return null;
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
