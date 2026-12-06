// The plot of each chart type, drawn in the area the layout left (#1657, out of the engine): a gauge,
// a pie, a radar, a heatmap, a funnel, a sankey, bullets, a treemap, or the cartesian axes and their
// candlesticks, bars and lines.
// The engine lays the chart out and draws its title and legend; this draws what is inside.

import type { ChartArea, ChartTheme, MarkRef, Series, TooltipInfo } from './types';
import type { ChartGeometry } from './interaction';
import type { CanvasRenderer } from './renderer';
import type { ChartNumbers } from './numbers';
import type { AxisFormatter } from './axis';
import { drawXAxis, drawYAxis } from './axis';
import { emphasis } from './selection';
import { drawLine, mapPoints, type LinePx } from '../series/line';
import { drawBars } from '../series/bar';
import { drawPie } from '../series/pie';
import { drawGauge, type GaugeConfig } from '../series/gauge';
import { drawRadarGrid, drawRadarSeries } from '../series/radar';
import { drawCandlesticks } from '../series/candlestick';
import { drawHeatmap } from '../series/heatmap';
import { drawFunnel } from '../series/funnel';
import { sankeyOf } from '../series/sankey';
import { drawSankey } from '../series/sankey-draw';
import { bulletOf, bulletFieldsOf } from '../series/bullet';
import { drawBullets } from '../series/bullet-draw';
import { treemapOf } from '../series/treemap';
import { drawTreemap } from '../series/treemap-draw';

/** What the plot is drawn from: the geometry, and how it looks. */
export interface PlotState extends ChartGeometry {
    theme: ChartTheme;
    numbers: ChartNumbers;
    xFormatter?: AxisFormatter;
    yFormatter?: AxisFormatter;
    yRightFormatter?: AxisFormatter;
    /** The marks drawn selected (#1620), and whether several may be: then they are outlined. */
    selection: readonly MarkRef[];
    multiple: boolean;
    /** The series as the zoom shows them. */
    visible(series: Series[]): Series[];
}

/** The hover's marks over the plot: a dashed line at the category, and a ring on each point the tooltip lists. */
export function drawHoverMarks(r: CanvasRenderer, info: TooltipInfo, area: ChartArea, theme: ChartTheme): void {
    const cx = info.points[0].px;
    r.line(cx, area.y, cx, area.y + area.height, theme.gridColor, 1, [4, 3]);
    for (const p of info.points) r.circle(p.px, p.py, 5, '#fff', p.series.color);
}

/**
 * Draw the plot of `s` at `animProgress`. A line's points in pixels go into `pixelCache`, cleared
 * first: the hover and the clicks read them (interaction.ts).
 */
export function drawPlot(r: CanvasRenderer, s: PlotState, pixelCache: Map<string, LinePx[]>, animProgress: number): void {
    const { config, theme, numbers } = s;
    const area = s.area!;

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

    // The selection's drawing (#1620): null while nothing is selected.
    const emph = emphasis(s.selection, s.multiple);
    const ring = theme.focusColor || theme.textColor;
    const single = s.series[0]?.name ?? '';
    const singleMark = emph ? {
        alpha: (i: number) => emph.alpha(single, i), outlined: (i: number) => emph.outlined(single, i), color: ring,
    } : undefined;

    // Pie / Doughnut
    if (config.type === 'pie' || config.type === 'doughnut') {
        drawPie(r, s.pieSlices, area, theme, config.type === 'doughnut', animProgress, numbers, singleMark);
        return;
    }

    // Radar
    if (config.type === 'radar') {
        const labels = s.series[0]?.data.map(p => String(p.x)) ?? [];
        const allVals = s.series.flatMap(k => k.data.map(p => p.y));
        const maxVal = Math.max(...allVals, 1);
        drawRadarGrid(r, labels, area, theme);
        for (const k of s.series.filter((_, i) => s.legendItems[i]?.visible !== false)) {
            const normalized: Series = { ...k, data: k.data.map(p => ({ ...p, y: p.y / maxVal })) };
            drawRadarSeries(r, normalized, area, animProgress);
        }
        return;
    }

    // Heatmap
    if (config.type === 'heatmap' && s.heatmapData) {
        const h = s.heatmapData;
        drawHeatmap(r, h.cells, h.xLabels, h.yLabels, h.min, h.max, area, theme, animProgress, numbers);
        return;
    }

    // Funnel
    if (config.type === 'funnel' && s.series.length > 0) {
        drawFunnel(r, s.series[0].data, area, theme, theme.palette, false, animProgress, numbers, singleMark);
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

    // Bullet (#1675): the labels measured here, so the value axes start after the widest one.
    if (config.type === 'bullet') {
        const vertical = config.bullet?.orientation === 'vertical';
        const font = `${theme.fontSize}px ${theme.fontFamily}`;
        const label = bulletFieldsOf(config).label;
        const widest = Math.max(0, ...(config.data ?? []).map(row => r.measureText(String(row[label] ?? ''), font)));
        const labelSpace = vertical ? theme.fontSize + 10 : Math.min(area.width * 0.4, widest + 12);
        const layout = bulletOf(config, area, labelSpace);
        if (layout) drawBullets(r, layout, theme, s.series[0]?.color || theme.palette[0], animProgress, singleMark);
        return;
    }

    // Cartesian axes
    if (s.xScale) drawXAxis(r, s.xScale, area, theme, config.xAxisName, s.xFormatter);
    if (s.yScale) drawYAxis(r, s.yScale, area, theme, config.yAxisName, 'left', s.yFormatter, true);
    if (s.yScaleRight) {
        const rightColor = s.series.find((_, i) => s.seriesAxisIndex[i] === 1)?.color;
        drawYAxis(r, s.yScaleRight, area, theme, config.yAxisRightName, 'right', s.yRightFormatter, false, rightColor);
    }

    // Candlestick
    if (config.type === 'candlestick' && s.candleData.length) {
        drawCandlesticks(r, s.candleData, s.xScale!, s.yScale, area, theme, animProgress);
        return;
    }

    // Series rendering (supports mixed types, zoom-filtered)
    const visibleSeries = s.visible(s.series.filter((_, i) => s.legendItems[i]?.visible !== false));
    pixelCache.clear();

    // Collect bar series for grouped rendering
    const barSeries = visibleSeries.filter(k => k.type === 'bar');
    const lineSeries = visibleSeries.filter(k => k.type !== 'bar');
    const yScaleOf = (k: Series) => {
        const origIdx = s.series.findIndex(os => os.name === k.name);
        return s.seriesAxisIndex[origIdx] === 1 && s.yScaleRight ? s.yScaleRight : s.yScale;
    };

    // Draw bars first (behind lines)
    for (let bi = 0; bi < barSeries.length; bi++) {
        drawBars(r, barSeries, bi, barSeries.length, s.xScale!, yScaleOf(barSeries[bi]), area, !!config.stacked, animProgress, emph, ring);
    }

    // Draw lines/areas
    for (const k of lineSeries) {
        const px = mapPoints(k, s.xScale!, yScaleOf(k));
        pixelCache.set(k.name, px);
        drawLine(r, k, px, area, animProgress, emph, ring);
    }
}
