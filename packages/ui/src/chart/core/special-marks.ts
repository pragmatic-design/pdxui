// Hit testing for the optional matrix and funnel painters.
import type { ChartArea, PointHit } from './types';
import type { FunnelStage } from '../series/funnel';
import type { HeatmapData } from '../series/heatmap';
import { hitOf } from './marks';

/** The funnel stage under (mx, my): within its height, and within its width at that height or a 32 px central target. */
export function funnelAt(stages: FunnelStage[], series: string, mx: number, my: number): PointHit | null {
    const pos = funnelPosition(stages, mx, my);
    return pos < 0 ? null : hitOf(series, stages[pos].point);
}

export function funnelPosition(stages: FunnelStage[], mx: number, my: number): number {
    const first = stages[0];
    if (!first || my < first.y) return -1;
    const stride = stages.length > 1 ? stages[1].y - first.y : 0;
    const pos = stride > 0 ? Math.floor((my - first.y) / stride) : 0;
    const s = stages[pos];
    if (!s || my > s.y + s.height) return -1;
    const t = (my - s.y) / (s.height || 1);
    const half = (s.topW + (s.botW - s.topW) * t) / 2;
    return Math.abs(mx - s.cx) <= Math.max(16, half) ? pos : -1;
}

/**
 * The heatmap cell under (mx, my), as the record it was drawn from: cells are parsed one per record,
 * in order, so a cell's index is its record's. Its series is the value field.
 */
export function heatCellAt(
    grid: HeatmapData, area: ChartArea,
    data: Record<string, unknown>[], valueField: string, mx: number, my: number,
): PointHit | null {
    const { xLabels, yLabels, positions, cells } = grid;
    const xi = Math.floor((mx - area.x) / (area.width / (xLabels.length || 1)));
    const yi = Math.floor((my - area.y) / (area.height / (yLabels.length || 1)));
    if (xi < 0 || yi < 0 || xi >= xLabels.length || yi >= yLabels.length) return null;
    const index = positions.get(yi * xLabels.length + xi);
    return index === undefined ? null : { series: valueField, index, value: cells[index]!.value, datum: data[index] };
}
