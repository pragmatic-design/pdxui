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
import { drawCandlesticks } from '../series/candlestick';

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

    // The selection's drawing (#1620): null while nothing is selected.
    const emph = emphasis(s.selection, s.multiple);
    const ring = theme.focusColor || theme.textColor;
    const single = s.series[0]?.name ?? '';
    const singleMark = emph ? {
        alpha: (i: number) => emph.alpha(single, i), outlined: (i: number) => emph.outlined(single, i), color: ring,
    } : undefined;
    if (config.special) return config.special.paint(r, s, animProgress, singleMark);

    // Pie / Doughnut
    if (config.type === 'pie' || config.type === 'doughnut') {
        drawPie(r, s.pieSlices, area, theme, config.type === 'doughnut', animProgress, numbers, singleMark);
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
        drawBars(r, barSeries, bi, barSeries.length, s.xScale!, yScaleOf(barSeries[bi]), area, !!config.stacked, animProgress, emph, ring, config.distribution === 'histogram');
    }

    // Draw lines/areas
    for (const k of lineSeries) {
        const px = mapPoints(k, s.xScale!, yScaleOf(k));
        pixelCache.set(k.name, px);
        drawLine(r, k, px, area, animProgress, emph, ring, config.distribution === 'pareto' ? theme.bgColor : '');
    }
}
