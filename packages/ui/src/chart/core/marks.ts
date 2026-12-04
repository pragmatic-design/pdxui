// What a click lands on (#1620): one hit-test per kind of mark, pure functions of the geometry the
// series are drawn with — barSlot, computeSlices, funnelLayout, the line's pixels, the heatmap's grid —
// so the mark a click hits is the mark drawn there. The engine picks the one its chart type draws.

import type { ChartArea, DataPoint, PointHit, Series } from './types';
import type { Scale } from './scales';
import type { LinePx } from '../series/line';
import type { PieSlice } from '../series/pie';
import type { FunnelStage } from '../series/funnel';
import type { HeatmapCell } from '../series/heatmap';
import { barSlot } from '../series/bar';

/** How far from a line's point a click still lands on it, in CSS pixels. */
const POINT_REACH = 20;

const hitOf = (series: string, p: DataPoint): PointHit => ({ series, index: p.index, value: p.y, datum: p.raw });

/**
 * The bar under (mx, my). Grouped, the bar whose slot holds mx, anywhere in its column (a short bar is
 * still a target); stacked, the segment whose span holds my. `yScaleOf` is the axis a series is on.
 */
export function barAt(
    bars: Series[], yScaleOf: (s: Series) => Scale, xScale: Scale, area: ChartArea,
    stacked: boolean, mx: number, my: number,
): PointHit | null {
    for (let bi = 0; bi < bars.length; bi++) {
        const s = bars[bi];
        for (let i = 0; i < s.data.length; i++) {
            const p = s.data[i];
            const slot = barSlot(xScale.map(p.x), bi, bars.length, area, s.data.length, stacked);
            if (mx < slot.left || mx > slot.left + slot.width) continue;
            if (!stacked) return hitOf(s.name, p);
            const yS = yScaleOf(s);
            let base = 0;
            for (let k = 0; k < bi; k++) base += bars[k].data[i]?.y ?? 0;
            const a = yS.map(base);
            const b = yS.map(base + p.y);
            if (my >= Math.min(a, b) && my <= Math.max(a, b)) return hitOf(s.name, p);
        }
    }
    return null;
}

/** The slice of a pie (or a doughnut, whose hole is no slice) under (mx, my), in the series `series`. */
export function sliceAt(
    slices: PieSlice[], area: ChartArea, doughnut: boolean, series: string, mx: number, my: number,
): PointHit | null {
    const cx = area.x + area.width / 2;
    const cy = area.y + area.height / 2;
    const dist = Math.hypot(mx - cx, my - cy);
    const radius = Math.min(area.width, area.height) / 2 * 0.85;
    if (dist > radius || (doughnut && dist < radius * 0.55)) return null;
    let angle = Math.atan2(my - cy, mx - cx);
    if (angle < -Math.PI / 2) angle += Math.PI * 2;
    const slice = slices.find(s => angle >= s.startAngle && angle < s.endAngle);
    return slice ? hitOf(series, slice.point) : null;
}

/** The funnel stage under (mx, my): within its height, and within its width at that height. */
export function funnelAt(stages: FunnelStage[], series: string, mx: number, my: number): PointHit | null {
    for (const s of stages) {
        if (my < s.y || my > s.y + s.height) continue;
        const t = (my - s.y) / (s.height || 1);
        const half = (s.topW + (s.botW - s.topW) * t) / 2;
        return Math.abs(mx - s.cx) <= half ? hitOf(series, s.point) : null;
    }
    return null;
}

/** The point of any line within reach of (mx, my), the closest one. `lines` are [series name, its pixels]. */
export function nearestPoint(
    lines: readonly (readonly [string, readonly LinePx[]])[], mx: number, my: number,
): PointHit | null {
    let best: PointHit | null = null;
    let bestDist = POINT_REACH;
    for (const [name, pixels] of lines) {
        for (const px of pixels) {
            const d = Math.hypot(px.x - mx, px.y - my);
            if (d <= bestDist) { bestDist = d; best = hitOf(name, px.point); }
        }
    }
    return best;
}

/**
 * The heatmap cell under (mx, my), as the record it was drawn from: cells are parsed one per record,
 * in order, so a cell's index is its record's. Its series is the value field.
 */
export function heatCellAt(
    cells: HeatmapCell[], xLabels: string[], yLabels: string[], area: ChartArea,
    data: Record<string, unknown>[], valueField: string, mx: number, my: number,
): PointHit | null {
    const xi = Math.floor((mx - area.x) / (area.width / (xLabels.length || 1)));
    const yi = Math.floor((my - area.y) / (area.height / (yLabels.length || 1)));
    if (xi < 0 || yi < 0 || xi >= xLabels.length || yi >= yLabels.length) return null;
    const index = cells.findIndex(c => c.x === xLabels[xi] && c.y === yLabels[yi]);
    return index < 0 ? null : { series: valueField, index, value: cells[index].value, datum: data[index] };
}

/** The category of a category axis under mx: what a candlestick's column is. */
export function categoryAt(count: number, area: ChartArea, mx: number): number | null {
    if (mx < area.x || mx > area.x + area.width || count === 0) return null;
    return Math.min(count - 1, Math.floor((mx - area.x) / (area.width / count)));
}

/** The radar vertex within reach of (mx, my): `series` with values already normalised to 0–1. */
export function radarPointAt(series: Series[], area: ChartArea, mx: number, my: number): PointHit | null {
    const cx = area.x + area.width / 2;
    const cy = area.y + area.height / 2;
    const radius = Math.min(area.width, area.height) / 2 * 0.75;
    const lines = series.map(s => {
        const step = (Math.PI * 2) / (s.data.length || 1);
        return [s.name, s.data.map((p, i) => {
            const angle = -Math.PI / 2 + i * step;
            return { x: cx + Math.cos(angle) * radius * p.y, y: cy + Math.sin(angle) * radius * p.y, point: p };
        })] as const;
    });
    return nearestPoint(lines, mx, my);
}
