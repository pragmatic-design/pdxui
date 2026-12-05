// Drawing bullets laid out by bullet.ts (#1675): the bands in steps of the muted colour, darkest
// first, the measure as a bar in the series colour, the target as a line across it, and each label.

import type { ChartTheme } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import type { BulletMark } from './bullet';

/** The bands' opacity over the muted colour, darkest (the lowest range) first: the neutral ramp. */
const BAND_ALPHA = [0.34, 0.22, 0.12, 0.07];

/**
 * Draw `layout`, the bars grown by `animProgress`. While bullets are selected (`mark`), the others'
 * bars are dimmed; in a multiple selection the selected are outlined.
 */
export function drawBullets(
    r: CanvasRenderer, layout: readonly BulletMark[], theme: ChartTheme, colour: string, animProgress = 1,
    mark?: { alpha(index: number): number; outlined(index: number): boolean; color: string },
): void {
    const c = r.ctx;
    const font = `${theme.fontSize}px ${theme.fontFamily}`;
    for (const m of layout) {
        m.bands.forEach((b, k) => {
            c.globalAlpha = BAND_ALPHA[Math.min(k, BAND_ALPHA.length - 1)];
            c.fillStyle = theme.mutedColor;
            c.fillRect(b.x, b.y, b.width, b.height);
        });
        c.globalAlpha = mark ? mark.alpha(m.row.index) : 1;
        c.fillStyle = colour;
        const horizontal = m.end > m.start;
        const bar = m.bar;
        if (horizontal) c.fillRect(bar.x, bar.y, bar.width * animProgress, bar.height);
        else c.fillRect(bar.x, bar.y + bar.height * (1 - animProgress), bar.width, bar.height * animProgress);
        c.globalAlpha = 1;
        if (mark?.outlined(m.row.index)) {
            c.strokeStyle = mark.color;
            c.lineWidth = 2;
            c.strokeRect(bar.x - 1, bar.y - 1, bar.width + 2, bar.height + 2);
        }
        if (m.target) {
            c.strokeStyle = theme.textColor;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(m.target.x0, m.target.y0);
            c.lineTo(m.target.x1, m.target.y1);
            c.stroke();
        }
        r.text(m.row.label, m.label.x, m.label.y, theme.textColor, font, m.label.align, m.label.baseline);
    }
}
