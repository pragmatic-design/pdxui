// The chart's pointer (#1727): the mouse over the canvas, and the keyboard's way to the same tooltips.
// It reads what the engine drew last (interaction.ts over the geometry), and asks the engine to draw
// again; the engine attaches it to its canvas and detaches it when it is destroyed.

import type { ChartTheme, PointHit, TooltipInfo } from './types';
import type { CanvasRenderer } from './renderer';
import type { LegendHit } from './legend';
import type { ChartNumbers } from './numbers';
import { showTooltip, hideTooltip } from './tooltip';
import { pointAt, cartesianHover, markHover, legendHitAt, focusTarget, type ChartGeometry } from './interaction';
import { drawHoverMarks } from './draw-plot';

/** What the pointer reads from the engine, and asks of it. Getters: each is read when the pointer acts. */
export interface PointerPort {
    readonly renderer: CanvasRenderer;
    /** The element the tooltip is placed in. */
    readonly container: HTMLElement;
    /** What was drawn last: the config, the plot's area, the series and their scales. */
    geometry(): ChartGeometry;
    theme(): ChartTheme;
    numbers(): ChartNumbers;
    /** The first render's animation, 0 to 1: a hover draws over the frame it is at. */
    progress(): number;
    /** Where the canvas legend's items were drawn, when it drew one. */
    legendHits(): LegendHit[];
    draw(progress: number): void;
    /** A canvas legend item clicked: show or hide its series. */
    toggleLegendItem(name: string): void;
    /** A mark clicked. */
    pointClicked(hit: PointHit): void;
    hover(hit: PointHit | null): void;
    context(hit: PointHit, x: number, y: number): boolean;
}

/** The mouse's handlers on the canvas, and `focusPoint`, the keyboard's tooltip. */
export class ChartPointer {
    private pending = 0;
    private latest?: MouseEvent;
    private last?: PointHit | null;
    constructor(private readonly port: PointerPort) {
        const canvas = port.renderer.canvas;
        canvas.addEventListener('mousemove', this.onMouseMove);
        canvas.addEventListener('mouseleave', this.onMouseLeave);
        canvas.addEventListener('click', this.onClick);
        canvas.addEventListener('contextmenu', this.onContext);
    }

    detach(): void {
        const canvas = this.port.renderer.canvas;
        canvas.removeEventListener('mousemove', this.onMouseMove);
        canvas.removeEventListener('mouseleave', this.onMouseLeave);
        canvas.removeEventListener('click', this.onClick);
        canvas.removeEventListener('contextmenu', this.onContext);
        this.reset();
    }

    /** The pointer's position in the canvas's own coordinates. */
    private at(e: MouseEvent): [number, number] {
        const rect = this.port.renderer.canvas.getBoundingClientRect();
        return [e.clientX - rect.left, e.clientY - rect.top];
    }

    private onMouseMove = (e: MouseEvent): void => {
        this.latest = e;
        if (!this.pending) this.pending = requestAnimationFrame(this.flush);
    };

    reset(): void {
        cancelAnimationFrame(this.pending);
        this.pending = 0;
        this.latest = this.last = undefined;
    }

    private flush = (): void => {
        this.pending = 0;
        const [mx, my] = this.at(this.latest!);
        this.latest = undefined;
        const geometry = this.port.geometry();
        const config = geometry.config;
        const hit = pointAt(geometry, mx, my);
        if (hit?.index !== this.last?.index || hit?.series !== this.last?.series) {
            this.last = hit;
            this.port.hover(hit);
        }
        // A selectable chart says which marks take a click (#1620).
        const selectable = !!config?.selectable && config.selectable !== 'none';
        this.port.renderer.canvas.style.cursor = selectable && hit ? 'pointer' : '';
        this.hoverAt(mx, my);
    };

    /** Highlight the points under (mx, my) and show their tooltip: the mouse's path, and the keyboard's. */
    private hoverAt(mx: number, my: number): void {
        const g = this.port.geometry();
        if (g.config?.tooltip === false) return;
        if (!g.area || mx < g.area.x || mx > g.area.x + g.area.width) { hideTooltip(); return; }

        const type = g.config.type;
        if (type === 'gauge' || type === 'radar') return;
        if (type === 'pie' || type === 'doughnut' || g.config.special) { this.markHoverAt(mx, my); return; }

        const info: TooltipInfo | null = cartesianHover(g, mx, my);
        if (info) {
            this.port.draw(this.port.progress());
            drawHoverMarks(this.port.renderer, info, g.area, this.port.theme());
            showTooltip(info, this.port.theme(), this.port.container, this.port.numbers());
        }
    }

    /** The tooltip of the slice, or the sankey's node or link, under (mx, my); a sankey draws its flows over the plot. */
    private markHoverAt(mx: number, my: number): void {
        const g = this.port.geometry();
        const theme = this.port.theme();
        const hover = markHover(g, mx, my, theme);
        if (g.config.type === 'sankey' && this.port.progress() >= 1) this.port.draw(1);
        hover?.overlay?.(this.port.renderer, theme);
        if (hover) showTooltip(hover.info, theme, this.port.container, this.port.numbers());
        else hideTooltip();
    }

    private onContext = (e: MouseEvent): void => {
        const hit = pointAt(this.port.geometry(), ...this.at(e));
        if (hit && !this.port.context(hit, e.clientX, e.clientY)) e.preventDefault();
    };

    private onMouseLeave = (): void => {
        if (this.last) this.port.hover(null);
        this.reset();
        hideTooltip();
        if (this.port.progress() >= 1) this.port.draw(1);
    };

    private onClick = (e: MouseEvent): void => {
        const [mx, my] = this.at(e);
        const legendName = legendHitAt(this.port.legendHits(), mx, my);
        if (legendName !== null) { this.port.toggleLegendItem(legendName); return; }
        const hit = pointAt(this.port.geometry(), mx, my);
        if (hit) this.port.pointClicked(hit);
    };

    /**
     * Highlight the index-th point (category, or pie slice) and show its tooltip, as the mouse would;
     * null hides it. The keyboard's way to the tooltips, so they are not mouse-only.
     */
    focusPoint(index: number | null): void {
        this.reset();
        const g = this.port.geometry();
        if (index === null || !g.area) {
            hideTooltip();
            if (this.port.progress() >= 1) this.port.draw(1);
            return;
        }
        if (g.config.tooltip === false) return;
        const target = focusTarget(g, index);
        if (!target) return;
        if (target.mark) this.markHoverAt(target.x, target.y);
        else this.hoverAt(target.x, target.y);
    }
}
