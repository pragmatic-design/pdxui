// Heatmap series renderer — grid-based color intensity chart.

import type { ChartArea, ChartTheme, MarkRef } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import { parseRgb, mixRgb, rgbString, contrastRatio } from '../core/color';
import { chartNumbers, type ChartNumbers } from '../core/numbers';

interface HeatmapCell {
    col: number;
    row: number;
    value: number;
}

export interface HeatmapData {
    /** Original record positions. Missing readings leave holes, not zeroes. */
    cells: (HeatmapCell | undefined)[];
    xLabels: string[];
    yLabels: string[];
    min: number;
    max: number;
    /** One index for drawing, pointer hits and keyboard moves. */
    positions: Map<number, number>;
}

function coordinate(labels: Map<string, number>, raw: unknown): number {
    const key = String(raw ?? '');
    const existing = labels.get(key);
    if (existing !== undefined) return existing;
    const index = labels.size;
    labels.set(key, index);
    return index;
}

export function parseHeatmapData(
    data: Record<string, unknown>[],
    xField: string,
    yField: string,
    valueField: string,
): HeatmapData {
    const cells: HeatmapData['cells'] = [];
    const x = new Map<string, number>(), y = new Map<string, number>();
    for (const record of data) {
        const col = coordinate(x, record[xField]);
        const row = coordinate(y, record[yField]);
        const raw = record[valueField];
        const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
        cells.push(Number.isFinite(value) ? { col, row, value } : undefined);
    }

    // The last reading at a coordinate wins, as in the canvas. A numeric
    // slot is unambiguous even if either category contains a separator.
    const positions = new Map<number, number>();
    for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        if (!cell) continue;
        const slot = cell.row * x.size + cell.col;
        const old = positions.get(slot);
        if (old !== undefined) cells[old] = undefined;
        positions.set(slot, i);
    }
    let min = Infinity, max = -Infinity;
    for (const cell of cells) {
        if (!cell) continue;
        min = Math.min(min, cell.value);
        max = Math.max(max, cell.value);
    }
    return {
        cells, positions, xLabels: [...x.keys()], yLabels: [...y.keys()],
        min: min === Infinity ? 0 : min, max: max === -Infinity ? 1 : max,
    };
}

/** Arrow keys stay on their axis, skipping empty cells. Home and End take the visual extremes. */
export function heatStep(grid: HeatmapData, index: number, key: string): number {
    const { positions, cells, xLabels, yLabels } = grid;
    const current = cells[index];
    if (!current || key === 'Home' || key === 'End') {
        let edge = key === 'End' ? -Infinity : Infinity;
        for (const slot of positions.keys()) edge = key === 'End' ? Math.max(edge, slot) : Math.min(edge, slot);
        return positions.get(edge) ?? -1;
    }
    const dx = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
    const dy = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
    if (!dx && !dy) return index;
    for (let x = current.col + dx, y = current.row + dy;
        x >= 0 && y >= 0 && x < xLabels.length && y < yLabels.length; x += dx, y += dy) {
        const next = positions.get(y * xLabels.length + x);
        if (next !== undefined) return next;
    }
    return index;
}

/**
 * The colour of a cell at t (0–1) between the low and high ends, or null when either end cannot be
 * resolved. Not a hex-only lerp: with one, the theme's oklch() tokens become `rgb(NaN,NaN,NaN)`, which
 * the canvas ignores, so each cell keeps the previous fill — white or black.
 */
export function heatCellColour(low: string, high: string, t: number): string | null {
    const a = parseRgb(low), b = parseRgb(high);
    return a && b ? rgbString(mixRgb(a, b, t)) : null;
}

/**
 * The value text colour on a cell: whichever of the theme's text and surface contrasts more with
 * it. It was white above t = 0.6 and the text colour below, a guess that did not know the cell.
 */
export function heatValueColour(cell: string, text: string, surface: string): string | null {
    const c = parseRgb(cell), t = parseRgb(text), s = parseRgb(surface);
    if (!c || !t || !s) return null;
    const ink = contrastRatio(c, t), bg = contrastRatio(c, s);
    if (Math.max(ink, bg) >= 4.5) return ink >= bg ? text : surface;
    return contrastRatio(c, [0, 0, 0, 1]) >= 4.5 ? '#000' : '#fff';
}

/** Draw heatmap grid. */
export function drawHeatmap(
    r: CanvasRenderer,
    grid: HeatmapData,
    area: ChartArea,
    theme: ChartTheme,
    animProgress = 1,
    nf: ChartNumbers = chartNumbers(),
    selection: readonly MarkRef[] = [],
    field = '',
): void {
    const { cells, positions, xLabels, yLabels, min, max } = grid;
    const c = r.ctx;
    const colW = area.width / (xLabels.length || 1);
    const rowH = area.height / (yLabels.length || 1);
    const font = `${Math.min(theme.fontSize, rowH * 0.5)}px ${theme.fontFamily}`;
    const range = max - min || 1;

    // Colour ramp: the theme's inset surface → its primary. A fixed light low end would be a
    // white cell on a dark surface in the dark scheme.
    const lowColor = theme.insetColor || theme.bgColor;
    const highColor = theme.palette[0] || '#5470c6';

    const low = parseRgb(lowColor), high = parseRgb(highColor);
    // Dense grids have no room for gutters. Snap shared boundaries to the same pixel.
    const dense = rowH < 6 || colW < 6;
    // A sparse chart draws only the observed cells, even during animation.
    for (const index of positions.values()) {
        const { col: xi, row: yi, value: val } = cells[index]!;
        const t = Math.max(0, Math.min(1, ((val - min) / range) * animProgress));
        const color = low && high ? rgbString(mixRgb(low, high, t)) : null;

        const x = area.x + xi * colW;
        const y = area.y + yi * rowH;

        const left = dense ? Math.round(x) : x + 1;
        const top = dense ? Math.round(y) : y + 1;
        const width = dense ? Math.round(x + colW) - left : colW - 2;
        const height = dense ? Math.round(y + rowH) - top : rowH - 2;
        if (color) {
            c.fillStyle = color;
            c.fillRect(left, top, width, height);
        } else {
            // Ends the canvas could not read back: the high colour over the low, at t.
            c.fillStyle = lowColor;
            c.fillRect(left, top, width, height);
            c.save();
            c.globalAlpha = t;
            c.fillStyle = highColor;
            c.fillRect(left, top, width, height);
            c.restore();
        }

        // Value label (if cell is big enough), in the colour that reads on this cell
        if (colW > 30 && rowH > 20) {
            const textColor = (color && heatValueColour(color, theme.textColor, theme.bgColor)) || theme.textColor;
            r.text(nf.number(val), x + colW / 2, y + rowH / 2, textColor, font, 'center', 'middle');
        }
    }

    // Do not dim the other values. Their colours encode the readings.
    if (selection.length) {
        c.save();
        for (const mark of selection) {
            const cell = cells[mark.index];
            if (!cell || mark.series !== field) continue;
            const x = area.x + cell.col * colW, y = area.y + cell.row * rowH;
            c.strokeStyle = theme.bgColor;
            c.lineWidth = 4;
            c.strokeRect(x, y, colW, rowH);
            c.strokeStyle = theme.focusColor || theme.textColor;
            c.lineWidth = 2;
            c.strokeRect(x, y, colW, rowH);
        }
        c.restore();
    }

    // X labels (bottom)
    const size = Math.max(10, theme.fontSize - 1);
    const labelFont = `${size}px ${theme.fontFamily}`;
    let edge = 0;
    for (let xi = 0; xi < xLabels.length; xi++) {
        const x = area.x + (xi + 0.5) * colW;
        if (x < edge) continue;
        const half = r.measureText(xLabels[xi], labelFont) / 2;
        if (x - half < edge || x + half > r.width) continue;
        r.text(xLabels[xi], x, area.y + area.height + size, theme.mutedColor, labelFont, 'center', 'top');
        edge = x + half + 6;
    }

    // Y labels (left)
    const stride = Math.max(1, Math.ceil((size + 4) / rowH));
    for (let yi = 0; yi < yLabels.length; yi += stride) {
        const y = area.y + yi * rowH + rowH / 2;
        r.text(yLabels[yi], area.x - 6, y, theme.mutedColor, labelFont, 'right', 'middle');
    }
}
