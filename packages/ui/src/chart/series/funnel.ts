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
    const sorted = ascending ? [...data].reverse() : data;
    let maxVal = 1;
    for (const point of data) maxVal = Math.max(maxVal, Math.abs(point.y));
    const count = sorted.length;
    const gap = Math.min(FUNNEL_GAP, area.height / (count * 4));
    const sliceH = (area.height - gap * (count - 1)) / count;
    const maxWidth = area.width - 2 * Math.min(108, area.width * 0.3);
    const cx = area.x + area.width / 2;
    return sorted.map((d, i) => {
        const nextD = sorted[i + 1];
        const topW = (Math.abs(d.y) / maxVal) * maxWidth * animProgress;
        const botW = d.y === 0 ? 0 : nextD
            ? (Math.abs(nextD.y) / maxVal) * maxWidth * animProgress
            : topW * 0.3; // last slice tapers
        return { point: d, y: area.y + i * (sliceH + gap), height: sliceH, topW, botW, cx };
    });
}

export function funnelValue(nf: ChartNumbers, value: number, first: number) {
    return first ? nf.number(value) + ' (' + nf.percent(value / first) + ')' : nf.number(value);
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
): FunnelStage[] {
    if (!data.length) return [];

    const stages = funnelLayout(data, area, ascending, animProgress);
    const count = stages.length;
    const sliceH = stages[0].height;
    const cx = stages[0].cx;
    const c = r.ctx;
    const font = `${theme.fontSize}px ${theme.fontFamily}`;
    const boldFont = `600 ${theme.fontSize}px ${theme.fontFamily}`;

    for (let i = 0; i < count; i++) {
        const { point: d, topW, botW, y } = stages[i];
        const color = palette[i % palette.length];

        const alpha = mark?.alpha(d.index) ?? 1;
        const outlined = mark && mark.outlined(d.index);
        const labelY = y + sliceH / 2;
        c.globalAlpha = alpha;
        if (d.y === 0 && sliceH >= 12) {
            // An empty stage has a target but never gets a fabricated area.
            r.circle(cx, labelY, 4, outlined ? color : '', theme.textColor);
            if (outlined) r.circle(cx, labelY, 7, '', mark.color);
        } else {
            c.beginPath();
            c.moveTo(cx - topW / 2, y);
            c.lineTo(cx + topW / 2, y);
            c.lineTo(cx + botW / 2, y + sliceH);
            c.lineTo(cx - botW / 2, y + sliceH);
            c.closePath();
            c.fillStyle = color;
            c.fill();
            if (outlined) {
                c.strokeStyle = mark.color;
                c.lineWidth = 2;
                c.stroke();
            }
        }
        c.globalAlpha = 1;

        if (animProgress < 1 || sliceH < theme.fontSize + 2) continue;
        const offset = Math.max(16, Math.max(topW, botW) / 2) + 6;
        const space = area.width / 2 - offset;
        const label = String(d.x ?? '');
        if (r.measureText(label, font) <= space) {
            r.text(label, cx - offset, labelY, theme.textColor, font, 'right', 'middle');
        } else {
            // Keep the entire name available through the tooltip and the accessible table.
            const chars = Array.from(label);
            let lo = 0, hi = chars.length;
            while (lo < hi) {
                const mid = Math.ceil((lo + hi) / 2);
                if (r.measureText(chars.slice(0, mid).join('') + '…', font) <= space) lo = mid;
                else hi = mid - 1;
            }
            if (lo) r.text(chars.slice(0, lo).join('') + '…', cx - offset, labelY, theme.textColor, font, 'right', 'middle');
        }

        const text = funnelValue(nf, d.y, stages[0].point.y);
        // Keep text clear of the sloping edges across its full height, including after selection.
        const width = (topW + botW - Math.abs(topW - botW) * theme.fontSize / sliceH) / 2;
        const fits = alpha === 1 && d.y !== 0 && r.measureText(text, boldFont) + 12 <= width;
        const ink = fits && mostReadableOn(color, ['#ffffff', '#000000']);
        if (ink && ink.ratio >= 4.5) {
            r.text(text, cx, labelY, ink.color, boldFont, 'center', 'middle');
        } else {
            let value = text;
            if (r.measureText(value, boldFont) > space) value = nf.number(d.y);
            if (r.measureText(value, boldFont) > space) value = nf.compact(d.y);
            if (r.measureText(value, boldFont) <= space) {
                r.text(value, cx + offset, labelY, theme.textColor, boldFont, 'left', 'middle');
            }
        }
    }
    return stages;
}
