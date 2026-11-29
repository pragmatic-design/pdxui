// Gauge series renderer — circular meter for KPI dashboards.
// Supports progress arc, tick marks, and value label.

import type { ChartArea, ChartTheme } from '../core/types';
import type { CanvasRenderer } from '../core/renderer';
import { chartNumbers, type ChartNumbers } from '../core/numbers';

export interface GaugeConfig {
    value: number;
    min: number;
    max: number;
    label?: string;
    format?: string;
    /** Arc start/end in degrees (default: 225 → -45, i.e. 270° sweep). */
    startAngle?: number;
    endAngle?: number;
    /** Show tick marks on the arc. */
    ticks?: boolean;
    /** Color thresholds: [value, color][] — sorted ascending. */
    thresholds?: [number, string][];
}

/** Where a gauge's parts go in its area (#1528). */
export interface GaugeLayout {
    cx: number;
    cy: number;
    radius: number;
    trackWidth: number;
    /** The value's centre line and font size. */
    valueY: number;
    valueFont: number;
    /** The label's centre line, or null where the hollow is too small for it under the value. */
    labelY: number | null;
    /** The box the arc, its track and its end labels take. */
    top: number;
    bottom: number;
    left: number;
    right: number;
}

/** The track's width as a share of the radius. */
const TRACK = 0.15;
/** The gap between the track and the min/max labels. */
const LABEL_GAP = 12;
/** sin 45°: the default arc's ends sit 45° below the horizontal. */
const SIN45 = Math.SQRT1_2;
/** Below this radius the hollow holds the value only. */
const MIN_LABEL_RADIUS = 40;

/**
 * Fit the default 270° gauge to `area` (#1528). The radius was 42% of the smaller side whatever else
 * had to fit; it comes now from what must: above the centre the arc and half its track, below it the
 * open ends and their min/max labels, on each side the arc and half its track. The arc is centred in
 * the height it leaves, so it never reaches the area's top, where the title is.
 */
export function gaugeLayout(area: ChartArea, fontSize: number): GaugeLayout {
    const outer = 1 + TRACK / 2;
    // Below the centre: the end labels, LABEL_GAP past the track, half a line tall.
    const below = (rad: number) => SIN45 * (outer * rad + LABEL_GAP) + fontSize / 2;
    const byHeight = (area.height - SIN45 * LABEL_GAP - fontSize / 2) / (outer + SIN45 * outer);
    const byWidth = area.width / (2 * outer);
    const radius = Math.max(0, Math.min(byHeight, byWidth));
    const trackWidth = radius * TRACK;
    const used = outer * radius + below(radius);
    const cx = area.x + area.width / 2;
    const cy = area.y + (area.height - used) / 2 + outer * radius;
    const valueFont = radius * 0.35;
    const valueY = cy - radius * 0.05;
    // The label goes under the value, inside the track, when there is room for both lines.
    const labelY = valueY + valueFont / 2 + fontSize * 0.75;
    const fits = radius >= MIN_LABEL_RADIUS && labelY + fontSize / 2 < cy + radius - trackWidth / 2;
    const half = outer * radius;
    return {
        cx, cy, radius, trackWidth, valueY, valueFont,
        labelY: fits ? labelY : null,
        top: cy - half,
        bottom: cy + below(radius),
        left: cx - half,
        right: cx + half,
    };
}

/** Draw a gauge chart. */
export function drawGauge(
    r: CanvasRenderer,
    config: GaugeConfig,
    area: ChartArea,
    theme: ChartTheme,
    defaultColor: string,
    animProgress = 1,
    nf: ChartNumbers = chartNumbers(),
): void {
    const layout = gaugeLayout(area, theme.fontSize);
    const { cx, cy, radius } = layout;
    const c = r.ctx;

    // Angles (degrees → radians). Default: 225° to -45° (270° arc, open at bottom)
    const startDeg = config.startAngle ?? 225;
    const endDeg = config.endAngle ?? -45;
    const startRad = (startDeg * Math.PI) / 180;
    const endRad = (endDeg * Math.PI) / 180;
    const totalSweep = startRad - endRad; // positive for clockwise sweep

    const { min, max, value } = config;
    const fraction = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
    const animFraction = fraction * animProgress;

    // Determine color based on thresholds
    let arcColor = defaultColor;
    if (config.thresholds) {
        for (const [threshold, color] of config.thresholds) {
            if (value >= threshold) arcColor = color;
        }
    }

    const trackWidth = layout.trackWidth;
    const arcWidth = layout.trackWidth;

    // Background track
    c.beginPath();
    c.arc(cx, cy, radius, -startRad, -endRad);
    c.strokeStyle = theme.gridColor;
    c.lineWidth = trackWidth;
    c.lineCap = 'round';
    c.stroke();

    // Value arc
    if (animFraction > 0.001) {
        const valueAngle = -startRad + totalSweep * animFraction * -1;
        c.beginPath();
        c.arc(cx, cy, radius, -startRad, valueAngle, totalSweep < 0);
        c.strokeStyle = arcColor;
        c.lineWidth = arcWidth;
        c.lineCap = 'round';
        c.stroke();
    }

    // Tick marks
    if (config.ticks !== false) {
        const tickCount = 10;
        for (let i = 0; i <= tickCount; i++) {
            const t = i / tickCount;
            const angle = -startRad + t * (endRad - startRad) * -1;
            const isMajor = i % 5 === 0;
            const innerR = radius - trackWidth / 2 - (isMajor ? 10 : 6);
            const outerR = radius - trackWidth / 2 - 2;
            c.beginPath();
            c.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
            c.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
            c.strokeStyle = theme.mutedColor;
            c.lineWidth = isMajor ? 1.5 : 0.8;
            c.lineCap = 'butt';
            c.stroke();
        }
    }

    // Value text (center)
    const displayValue = animProgress >= 1 ? value : min + (value - min) * animProgress;
    const formatted = config.format
        ? config.format.replace('{value}', nf.number(Math.round(displayValue)))
        : nf.number(Math.round(displayValue));
    const valueFont = `700 ${layout.valueFont}px ${theme.fontFamily}`;
    r.text(formatted, cx, layout.valueY, theme.textColor, valueFont, 'center', 'middle');

    // Label text, under the value in the arc's hollow; left out where the hollow holds the value only.
    if (config.label && layout.labelY !== null) {
        const labelFont = `${theme.fontSize}px ${theme.fontFamily}`;
        r.text(config.label, cx, layout.labelY, theme.mutedColor, labelFont, 'center', 'middle');
    }

    // Min/max labels
    const minMaxFont = `${theme.fontSize - 1}px ${theme.fontFamily}`;
    const minAngle = -startRad;
    const maxAngle = -endRad;
    const labelR = radius + trackWidth / 2 + LABEL_GAP;
    r.text(nf.number(min), cx + Math.cos(minAngle) * labelR, cy + Math.sin(minAngle) * labelR, theme.mutedColor, minMaxFont, 'center', 'middle');
    r.text(nf.number(max), cx + Math.cos(maxAngle) * labelR, cy + Math.sin(maxAngle) * labelR, theme.mutedColor, minMaxFont, 'center', 'middle');
}
