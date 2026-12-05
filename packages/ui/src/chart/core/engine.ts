// Chart engine — holds the chart's state, lays it out, animates it, and orchestrates its drawing and
// its pointer (#1657): series in build-series.ts, scales in build-scales.ts, each type's plot in
// draw-plot.ts, and what lies under the pointer in interaction.ts, over the geometry drawn here.

import type { ChartArea, ChartTheme, Series, MarkRef, PointHit, TooltipInfo } from './types';
import type { ChartConfig } from './config';
import type { Scale } from './scales';
import { CanvasRenderer } from './renderer';
import { resolveTheme } from './theme';
import { computeLayout, legendOrigin } from './layout';
import { measureXAxisHeight, resolveFormatter, type AxisFormatter } from './axis';
import { drawLegend, type LegendItem, type LegendHit } from './legend';
import { showTooltip, hideTooltip } from './tooltip';
import { buildSeries, pieSlicesOf, type HeatmapData } from './build-series';
import { buildScales } from './build-scales';
import { pointAt, pointInfo, cartesianHover, markHover, legendHitAt, focusTarget, type ChartGeometry } from './interaction';
import { drawPlot, drawHoverMarks } from './draw-plot';
import type { LinePx } from '../series/line';
import type { PieSlice } from '../series/pie';
import type { CandlePoint } from '../series/candlestick';
import { createZoom, type ZoomController } from './zoom';
import { exportPng, toPngDataUrl, copyToClipboard } from './export';
import { chartNumbers, type ChartNumbers } from './numbers';

export type { ChartConfig, SeriesConfig } from './config';

// ─── Engine ────────────────────────────────────────

export class ChartEngine {
    private renderer: CanvasRenderer;
    private container: HTMLElement;
    private resizeObs: ResizeObserver;
    private theme!: ChartTheme;
    private config!: ChartConfig;
    private series: Series[] = [];
    private area!: ChartArea;
    private xScale!: Scale;
    private yScale!: Scale;
    private yScaleRight: Scale | null = null;
    /** The X axis's measured height (rotated labels included): a bottom legend goes below it. */
    private xAxisHeight: number | undefined;
    private xFormatter?: AxisFormatter;
    private yFormatter?: AxisFormatter;
    private yRightFormatter?: AxisFormatter;
    /** Every number the chart prints, in its locale and currency. */
    private numbers: ChartNumbers = chartNumbers();
    private pixelCache: Map<string, LinePx[]> = new Map();
    private pieSlices: PieSlice[] = [];
    private legendItems: LegendItem[] = [];
    private legendHits: LegendHit[] = [];
    /** Per-series: which Y-axis (0=left, 1=right). */
    private seriesAxisIndex: number[] = [];
    private candleData: CandlePoint[] = [];
    private heatmapData: HeatmapData | null = null;
    /** A heatmap's value field: the series its cells' clicks name. */
    private heatmapValueField = '';
    /** The marks drawn selected (#1620), and whether several may be: then they are outlined. */
    private selection: MarkRef[] = [];
    private multiple = false;
    /** Called with the mark a click lands on (#1620); pdx-chart dispatches `pdx-point-click`. */
    onPointClick: ((hit: PointHit) => void) | null = null;
    private zoom: ZoomController | null = null;
    private zoomCleanup: (() => void) | null = null;
    private themeObs: MutationObserver | null = null;

    // Animation
    private animProgress = 0;
    private animFrame = 0;

    constructor(container: HTMLElement) {
        this.container = container;
        this.renderer = new CanvasRenderer(container);
        this.resizeObs = new ResizeObserver(() => {
            if (this.renderer.resize()) this.draw(1);
        });
        this.resizeObs.observe(container);

        // Watch for theme/scheme changes on <html> to re-render with new colors
        this.themeObs = new MutationObserver(() => {
            if (!this.config) return;
            this.theme = resolveTheme(this.container);
            this.buildSeries(); // rebuild series colors from new theme
            this.draw(1);
        });
        this.themeObs.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['pdx-theme', 'pdx-scheme'],
        });

        this.renderer.canvas.addEventListener('mousemove', this.onMouseMove);
        this.renderer.canvas.addEventListener('mouseleave', this.onMouseLeave);
        this.renderer.canvas.addEventListener('click', this.onClick);
    }

    update(config: ChartConfig): void {
        this.config = config;
        this.theme = resolveTheme(this.container);
        this.numbers = chartNumbers(config.locale, config.currency);
        this.xFormatter = resolveFormatter(config.xFormat, this.numbers);
        this.yFormatter = resolveFormatter(config.yFormat, this.numbers);
        this.yRightFormatter = resolveFormatter(config.yRightFormat, this.numbers);
        this.buildSeries();
        this.renderer.resize();

        // Zoom setup
        if (config.zoom === 'inside' && !this.zoom) {
            this.zoom = createZoom();
            this.zoomCleanup = this.zoom.attach(this.renderer.canvas, () => this.draw(1));
        } else if (!config.zoom && this.zoom) {
            this.zoomCleanup?.();
            this.zoom = null;
            this.zoomCleanup = null;
        }

        // Re-animating the whole chart on every update (streaming/subscribe) would cause
        // continuous redraws and interrupt the hover: the animation runs only on the first
        // render, later updates draw the final state.
        if (!this._renderedOnce) {
            this._renderedOnce = true;
            this.animate();
        } else {
            this.draw(1);
        }
    }

    private _renderedOnce = false;

    // ─── Series and scales ─────────────────────────

    /** The series of the config, from build-series.ts; with no rows, none — and the rest as it was. */
    private buildSeries(): void {
        const built = buildSeries(this.config, this.theme, this.legendItems);
        if (!built) { this.series = []; return; }
        this.series = built.series;
        this.seriesAxisIndex = built.seriesAxisIndex;
        this.legendItems = built.legendItems;
        if (this.config.type === 'pie' || this.config.type === 'doughnut') this.buildPieSlices();
        if (built.candleData) this.candleData = built.candleData;
        if (built.heatmap) {
            this.heatmapData = built.heatmap.data;
            this.heatmapValueField = built.heatmap.valueField;
        }
    }

    /** The slices the legend leaves on. */
    private buildPieSlices(): void {
        this.pieSlices = pieSlicesOf(this.series, this.theme.palette, this.legendItems);
    }

    /** Get the visible data range (accounting for zoom). */
    private getVisibleData(series: Series[]): Series[] {
        if (!this.zoom || (this.zoom.state.start <= 0 && this.zoom.state.end >= 1)) return series;
        return series.map(s => {
            const [start, end] = this.zoom!.getVisibleRange(s.data.length);
            return { ...s, data: s.data.slice(start, end) };
        });
    }

    /** The scales, from build-scales.ts: the ones this chart does not set keep what they were. */
    private buildScales(): void {
        const scales = buildScales({
            config: this.config, series: this.series, legendItems: this.legendItems,
            seriesAxisIndex: this.seriesAxisIndex, candleData: this.candleData, area: this.area,
            numbers: this.numbers, visible: (s) => this.getVisibleData(s),
        });
        if (scales.xScale) this.xScale = scales.xScale;
        if (scales.yScale) this.yScale = scales.yScale;
        if ('yScaleRight' in scales) this.yScaleRight = scales.yScaleRight ?? null;
    }

    // ─── Animation ─────────────────────────────────

    private animate(): void {
        if (this.animFrame) cancelAnimationFrame(this.animFrame);
        this.animProgress = 0;
        const start = performance.now();
        const duration = 400;
        const step = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            this.animProgress = 1 - Math.pow(1 - t, 3); // ease-out cubic
            this.draw(this.animProgress);
            if (t < 1) this.animFrame = requestAnimationFrame(step);
        };
        this.animFrame = requestAnimationFrame(step);
    }

    // ─── Draw ──────────────────────────────────────

    private draw(animProgress: number): void {
        const r = this.renderer;
        r.clear();
        if (!this.config) return;

        const isGauge = this.config.type === 'gauge';
        if (!isGauge && !this.series.length) return;

        const isPie = this.config.type === 'pie' || this.config.type === 'doughnut';
        const isRadar = this.config.type === 'radar';
        const noAxes = isPie || isGauge || isRadar;
        const hasRightAxis = this.seriesAxisIndex.some(idx => idx === 1);
        const legendPos = this.config.legendPosition ?? 'top';
        // More than one ITEM: for a pie those are its slices, one series or not.
        const showLegend = this.config.legend !== false && this.legendItems.length > 1;

        // Pre-measure x-axis height (for label rotation)
        let xAxisH: number | undefined;
        if (!noAxes && this.xScale) {
            xAxisH = measureXAxisHeight(r, this.xScale, r.width * 0.7, this.theme, this.xFormatter, this.config.xAxisName);
        }
        this.xAxisHeight = xAxisH;

        // Build scales once against a provisional full-canvas area so the layout can measure
        // tick-label widths using the REAL data domain (e.g. "€3000" vs a stale default).
        // Pixel ranges are corrected by the post-layout buildScales() call below.
        if (!this.area) this.area = { x: 0, y: 0, width: r.width, height: r.height };
        this.buildScales();

        // Layout. A heatmap labels its rows with categories, not Y ticks: those are reserved instead.
        const isHeatmap = this.config.type === 'heatmap' && !!this.heatmapData;
        this.area = computeLayout(
            r.width, r.height,
            noAxes || isHeatmap ? null : this.yScale ?? null,
            this.theme,
            {
                title: this.config.title,
                showLegend,
                legendPosition: legendPos,
                legendItems: showLegend ? this.legendItems : undefined,
                xAxisName: noAxes ? undefined : this.config.xAxisName,
                yAxisName: noAxes ? undefined : this.config.yAxisName,
                hasRightAxis: !noAxes && hasRightAxis,
                rightAxisName: this.config.yAxisRightName,
                xAxisHeight: xAxisH,
                noXAxis: noAxes,
                leftAxisFormatter: this.yFormatter,
                rightAxisFormatter: this.yRightFormatter,
                leftLabels: isHeatmap ? this.heatmapData!.yLabels : undefined,
            },
            r,
            !noAxes && hasRightAxis ? this.yScaleRight : undefined,
        );

        this.buildScales();

        // Title
        if (this.config.title) {
            const titleFont = `600 ${this.theme.fontSize + 2}px ${this.theme.fontFamily}`;
            r.text(this.config.title, this.area.x, 10, this.theme.textColor, titleFont, 'left', 'top');
        }

        // Legend
        if (showLegend) {
            const { x, y } = legendOrigin(legendPos, this.area, this.theme, !!this.config.title, this.xAxisHeight);
            this.legendHits = drawLegend(r, this.legendItems, x, y, this.area.width, this.theme, legendPos, this.area.height);
        }

        // The plot of this type (draw-plot.ts): a line's pixels land in pixelCache.
        drawPlot(r, {
            ...this.geometry(), theme: this.theme, numbers: this.numbers, xFormatter: this.xFormatter,
            yFormatter: this.yFormatter, yRightFormatter: this.yRightFormatter, selection: this.selection,
            multiple: this.multiple, visible: (s) => this.getVisibleData(s),
        }, this.pixelCache, animProgress);
    }

    // ─── Interaction (interaction.ts reads; the engine draws and shows) ───

    /** What was drawn last, for interaction.ts to read. */
    private geometry(): ChartGeometry {
        return {
            config: this.config, area: this.area, series: this.series, legendItems: this.legendItems,
            seriesAxisIndex: this.seriesAxisIndex, xScale: this.xScale, yScale: this.yScale,
            yScaleRight: this.yScaleRight, pixelCache: this.pixelCache, pieSlices: this.pieSlices,
            candleData: this.candleData, heatmapData: this.heatmapData, heatmapValueField: this.heatmapValueField,
        };
    }

    /** The mark `series`/`index` as a click on it reports it: its value and its record; null when there is none. */
    pointInfo(series: string, index: number): PointHit | null {
        return pointInfo(this.geometry(), series, index);
    }

    /** Draw these marks selected — the others dimmed, and outlined when `multiple` — or none (#1620). */
    setSelection(marks: readonly MarkRef[], multiple: boolean): void {
        this.selection = marks.map(m => ({ series: m.series, index: m.index }));
        this.multiple = multiple;
        if (this.config && this.animProgress >= 1) this.draw(1);
    }

    private onMouseMove = (e: MouseEvent): void => {
        const rect = this.renderer.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        // A selectable chart says which marks take a click (#1620).
        const selectable = !!this.config?.selectable && this.config.selectable !== 'none';
        this.renderer.canvas.style.cursor = selectable && pointAt(this.geometry(), mx, my) ? 'pointer' : '';
        this.hoverAt(mx, my);
    };

    /** Highlight the points under (mx, my) and show their tooltip: the mouse's path, and the keyboard's. */
    private hoverAt(mx: number, my: number): void {
        if (this.config?.tooltip === false) return;
        if (!this.area || mx < this.area.x || mx > this.area.x + this.area.width) { hideTooltip(); return; }

        const type = this.config.type;
        if (type === 'pie' || type === 'doughnut' || type === 'sankey' || type === 'bullet' || type === 'treemap') { this.markHoverAt(mx, my); return; }
        if (type === 'gauge' || type === 'radar') return;

        const info: TooltipInfo | null = cartesianHover(this.geometry(), mx, my);
        if (info) {
            this.draw(this.animProgress);
            drawHoverMarks(this.renderer, info, this.area, this.theme);
            showTooltip(info, this.theme, this.container, this.numbers);
        }
    }

    /** The tooltip of the slice, or the sankey's node or link, under (mx, my); a sankey draws its flows over the plot. */
    private markHoverAt(mx: number, my: number): void {
        const hover = markHover(this.geometry(), mx, my, this.theme);
        if (this.config.type === 'sankey' && this.animProgress >= 1) this.draw(1);
        hover?.overlay?.(this.renderer, this.theme);
        if (hover) showTooltip(hover.info, this.theme, this.container, this.numbers);
        else hideTooltip();
    }

    private onMouseLeave = (): void => {
        hideTooltip();
        if (this.animProgress >= 1) this.draw(1);
    };

    private onClick = (e: MouseEvent): void => {
        const rect = this.renderer.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const legendName = legendHitAt(this.legendHits, mx, my);
        if (legendName !== null) {
            const item = this.legendItems.find(l => l.name === legendName);
            if (item) { item.visible = !item.visible; this.afterToggle(); this.animate(); }
            return;
        }
        const hit = pointAt(this.geometry(), mx, my);
        if (hit) this.onPointClick?.(hit);
    };

    // ─── Public API ─────────────────────────────────

    /** The series as the legend lists them: name, colour, visible. pdx-chart renders them as buttons. */
    getLegendItems(): LegendItem[] {
        return this.legendItems.map(l => ({ ...l }));
    }

    /** Show or hide a series — or, on a pie, a slice: what a legend button does. */
    setSeriesVisible(name: string, visible: boolean): void {
        const item = this.legendItems.find(l => l.name === name);
        if (!item || item.visible === visible) return;
        item.visible = visible;
        this.afterToggle();
        this.draw(1);
    }

    /** A pie's slices are computed, not filtered at draw time: the ones left share the circle. */
    private afterToggle(): void {
        if (this.config.type === 'pie' || this.config.type === 'doughnut') this.buildPieSlices();
    }

    /**
     * Highlight the index-th point (category, or pie slice) and show its tooltip, as the mouse would;
     * null hides it. The keyboard's way to the tooltips, so they are not mouse-only.
     */
    focusPoint(index: number | null): void {
        if (index === null || !this.area) {
            hideTooltip();
            if (this.animProgress >= 1) this.draw(1);
            return;
        }
        const target = focusTarget(this.geometry(), index);
        if (!target) return;
        if (target.mark) this.markHoverAt(target.x, target.y);
        else this.hoverAt(target.x, target.y);
    }

    /** Download chart as PNG file. */
    exportPng(filename?: string): void { exportPng(this.renderer, filename); }

    /** Get chart as PNG data URL (for embedding). */
    toPngDataUrl(): string { return toPngDataUrl(this.renderer); }

    /** Copy chart to clipboard as PNG. */
    async copyToClipboard(): Promise<boolean> { return copyToClipboard(this.renderer); }

    destroy(): void {
        if (this.animFrame) cancelAnimationFrame(this.animFrame);
        this.zoomCleanup?.();
        this.themeObs?.disconnect();
        this.resizeObs.disconnect();
        this.renderer.canvas.removeEventListener('mousemove', this.onMouseMove);
        this.renderer.canvas.removeEventListener('mouseleave', this.onMouseLeave);
        this.renderer.canvas.removeEventListener('click', this.onClick);
        this.renderer.destroy();
        hideTooltip();
    }
}
