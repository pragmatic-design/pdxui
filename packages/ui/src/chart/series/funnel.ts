// Funnel series renderer — conversion/pipeline visualization.
// Trapezoids stacked vertically, widest at top (descending) or bottom (ascending).

import type { ChartArea, DataPoint, ChartTheme } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import { chartNumbers, type ChartNumbers } from '../core/numbers';
import { mostReadableOn } from '../core/color';

/** One stage of a funnel: its record, its top edge and height, and its widths at the top and bottom. */
export interface FunnelStage {
    point: DataPoint;
    y: number;
    height: number;
    topW: number;
    botW: number;
    /** The funnel's centre line. */
    cx: number;
}

const FUNNEL_GAP = 3;

/** Where each stage of a funnel is: what it draws, and what a click on it hits (#1620). */
export function funnelLayout(data: DataPoint[], area: ChartArea, ascending = false, animProgress = 1): FunnelStage[] {
    const sorted = ascending ? [...data].reverse() : [...data];
    const maxVal = Math.max(...sorted.map(d => Math.abs(d.y)), 1);
    const count = sorted.length;
    const sliceH = (area.height - FUNNEL_GAP * (count - 1)) / count;
    const maxWidth = area.width * 0.85;
    const cx = area.x + area.width / 2;
    return sorted.map((d, i) => {
        const nextD = sorted[i + 1];
        const topW = (Math.abs(d.y) / maxVal) * maxWidth * animProgress;
        const botW = nextD
            ? (Math.abs(nextD.y) / maxVal) * maxWidth * animProgress
            : topW * 0.3 * animProgress; // last slice tapers
        return { point: d, y: area.y + i * (sliceH + FUNNEL_GAP), height: sliceH, topW, botW, cx };
    });
}

/** Draw funnel chart. `alpha` dims a stage that is not selected, `outline` rings one that is (#1620). */
export function drawFunnel(
    r: CanvasRenderer,
    data: DataPoint[],
    area: ChartArea,
    theme: ChartTheme,
    palette: string[],
    ascending = false,
    animProgress = 1,
    nf: ChartNumbers = chartNumbers(),
    mark?: { alpha(index: number): number; outlined(index: number): boolean; color: string },
): void {
    if (!data.length) return;

    const stages = funnelLayout(data, area, ascending, animProgress);
    const sorted = stages.map(s => s.point);
    const count = stages.length;
    const gap = FUNNEL_GAP;
    const sliceH = stages[0].height;
    const cx = stages[0].cx;
    const c = r.ctx;
    const font = `${theme.fontSize}px ${theme.fontFamily}`;
    const boldFont = `600 ${theme.fontSize}px ${theme.fontFamily}`;

    for (let i = 0; i < count; i++) {
        const { point: d, topW, botW, y } = stages[i];
        const color = palette[i % palette.length];

        // Trapezoid
        c.beginPath();
        c.moveTo(cx - topW / 2, y);
        c.lineTo(cx + topW / 2, y);
        c.lineTo(cx + botW / 2, y + sliceH);
        c.lineTo(cx - botW / 2, y + sliceH);
        c.closePath();
        if (mark) c.globalAlpha = mark.alpha(d.index);
        c.fillStyle = color;
        c.fill();
        if (mark) c.globalAlpha = 1;
        if (mark?.outlined(d.index)) {
            c.strokeStyle = mark.color;
            c.lineWidth = 2;
            c.stroke();
        }

        // Separator
        if (i > 0) {
            c.strokeStyle = theme.bgColor;
            c.lineWidth = gap;
            c.beginPath();
            c.moveTo(cx - topW / 2 - gap, y);
            c.lineTo(cx + topW / 2 + gap, y);
            c.stroke();
        }

        // Label (inside the trapezoid)
        if (animProgress > 0.8) {
            const labelY = y + sliceH / 2;
            const label = String(d.x ?? '');
            const text = `${nf.number(d.y)} (${nf.percent(sorted[0].y ? d.y / sorted[0].y : 0)})`;
            const halfW = Math.max(topW, botW) / 2;

            // Label on the left side
            const labelX = cx - halfW - 8;
            if (labelX > area.x) {
                r.text(label, labelX, labelY, theme.textColor, font, 'right', 'middle');
            }

            // Value + percentage: centred on the slice, in whichever text colour reads best on its
            // fill, when it fits and that colour reaches 4.5:1; otherwise right of the slice, on the
            // surface. In the background colour it would not read (dark on blue in the dark scheme,
            // white on yellow in the light one), and dropped when it does not fit, a narrow slice
            // would show none.
            const avgW = (topW + botW) / 2;
            const ink = mostReadableOn(color, ['#ffffff', theme.textColor, theme.bgColor]);
            if (ink && ink.ratio >= 4.5 && r.measureText(text, boldFont) + 16 <= avgW) {
                r.text(text, cx, labelY, ink.color, boldFont, 'center', 'middle');
            } else {
                r.text(text, cx + halfW + 8, labelY, theme.textColor, boldFont, 'left', 'middle');
            }
        }
    }
}
