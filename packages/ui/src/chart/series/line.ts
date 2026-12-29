// Line series renderer — line, smooth, area, markers.

import type { ChartArea, Series, DataPoint } from '../core/types';
import type { Scale } from '../core/scales';
import type { CanvasRenderer } from '../core/renderer';
import type { Emphasis } from '../core/selection';

export interface LinePx { x: number; y: number; point: DataPoint }

/** Map data points to pixel positions. */
export function mapPoints(series: Series, xScale: Scale, yScale: Scale): LinePx[] {
    return series.data.map(p => ({
        x: xScale.map(p.x),
        y: yScale.map(p.y),
        point: p,
    }));
}

/**
 * Draw a line series (with optional area fill and markers). With a selection (#1620) the points carry
 * it: a selected point is drawn larger (and outlined in `ring` when several may be), the other markers
 * dimmed; a selected point is drawn even where a long series draws no markers.
 */
export function drawLine(
    r: CanvasRenderer,
    series: Series,
    pixels: LinePx[],
    area: ChartArea,
    _animProgress = 1,
    emph: Emphasis | null = null,
    ring = '',
    backdrop = '',
): void {
    if (!pixels.length) return;

    // Clip to chart area
    r.ctx.save();
    r.ctx.beginPath();
    // The Pareto line can end exactly at 100%. Leave room for its selected marker and ring.
    const inset = backdrop ? 9 : 1;
    r.ctx.rect(area.x - 1, area.y - inset, area.width + 2, area.height + inset * 2);
    r.ctx.clip();

    // Animated y positions (grow from baseline)
    const baseY = area.y + area.height;
    const pts = _animProgress === 1 ? pixels : pixels.map(p => ({
        x: p.x,
        y: baseY + (p.y - baseY) * _animProgress,
    }));

    // Area fill
    if (series.area) {
        r.fillArea(pts, baseY, series.color, 0.12, !!series.smooth);
    }

    // Separate the cumulative line from the bars even on palettes of similar luminance.
    if (backdrop) r.polyline(pts, backdrop, 5);
    if (series.smooth) {
        r.smoothLine(pts, series.color, 2);
    } else {
        r.polyline(pts, series.color, 2, series.dash);
    }

    // Markers
    const markers = series.markers !== false && pixels.length <= 50;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const index = pixels[i].point.index;
        const selected = !!emph && emph.alpha(series.name, index) === 1;
        if (!markers && !selected) continue;
        if (emph) r.ctx.globalAlpha = selected ? 1 : 0.4;
        r.circle(p.x, p.y, selected ? 5.5 : 3.5, selected ? series.color : backdrop || '#fff', series.color);
        if (emph) r.ctx.globalAlpha = 1;
        if (emph?.outlined(series.name, index)) {
            r.ctx.beginPath();
            r.ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
            r.ctx.strokeStyle = ring;
            r.ctx.lineWidth = 2;
            r.ctx.stroke();
        }
    }

    r.ctx.restore();
}
