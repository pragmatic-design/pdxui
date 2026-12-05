// Bullet series (#1675): a measure against a target over qualitative ranges, the compact form of a
// KPI. Each row is one bullet — its label, its measure as a bar, its target as a line across the bar,
// its ranges (thresholds) as bands behind it — horizontal by default, or as columns. Drawing is in
// bullet-draw.ts.

import type { ChartArea } from '../core/types';
import type { ChartConfig } from '../core/config';

/** The fields a bullet's label, measure, target and ranges are read from. */
export interface BulletFields { label: string; measure: string; target: string; ranges: string }

export interface BulletRow {
    label: string;
    measure: number;
    /** Null when the row has none. */
    target: number | null;
    /** The thresholds, ascending: each closes a band that opened at the previous one (or at 0). */
    ranges: number[];
    /** The record it was read from. */
    index: number;
}

export interface Rect { x: number; y: number; width: number; height: number }

/** One bullet laid out. */
export interface BulletMark {
    row: BulletRow;
    /** Its share of the plot, label included. */
    slot: Rect;
    /** Its value axis, in pixels, from its 0 to its maximum. */
    start: number;
    end: number;
    bands: (Rect & { from: number; to: number })[];
    bar: Rect;
    /** The target's line, across the bar; null when the row has no target. */
    target: { x0: number; y0: number; x1: number; y1: number } | null;
    /** Where its label is drawn. */
    label: { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline };
}

export interface BulletOptions {
    orientation: 'horizontal' | 'vertical';
    /** Each bullet on its own maximum, rather than one scale for all. */
    independent: boolean;
    /** The room the labels take: on the left of a horizontal bullet, below a vertical one. */
    labelSpace: number;
}

/** The fields of `config`'s bullets: the measure is `yField` (or the first numeric field that is not the target). */
export function bulletFieldsOf(config: Pick<ChartConfig, 'data' | 'xField' | 'yField' | 'bullet'>): BulletFields {
    const first = config.data?.[0] ?? {};
    const keys = Object.keys(first);
    const label = config.xField || keys[0] || 'label';
    const target = config.bullet?.targetField || 'target';
    const ranges = config.bullet?.rangesField || 'ranges';
    const y = Array.isArray(config.yField) ? config.yField[0] : config.yField;
    const measure = y || keys.find(k => k !== label && k !== target && typeof first[k] === 'number') || 'value';
    return { label, measure, target, ranges };
}

const num = (v: unknown): number | null => {
    const n = v == null || v === '' ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
};

/** The bullets of `rows`: a row without a numeric measure is skipped; ranges are sorted, non-numbers dropped. */
export function bulletRows(rows: readonly Record<string, unknown>[], f: BulletFields): BulletRow[] {
    const out: BulletRow[] = [];
    rows.forEach((row, index) => {
        const measure = num(row[f.measure]);
        if (measure === null) return;
        const raw = row[f.ranges];
        const ranges = (Array.isArray(raw) ? raw : []).map(num).filter((v): v is number => v !== null).sort((a, b) => a - b);
        out.push({ label: String(row[f.label] ?? ''), measure, target: num(row[f.target]), ranges, index });
    });
    return out;
}

/** The band `row`'s measure falls in: its index, and its bounds (`to` null past the last range); null with no ranges. */
export function bulletBand(row: BulletRow): { index: number; from: number; to: number | null } | null {
    if (!row.ranges.length) return null;
    const i = row.ranges.findIndex(r => row.measure <= r);
    if (i < 0) return { index: row.ranges.length, from: row.ranges[row.ranges.length - 1], to: null };
    return { index: i, from: i ? row.ranges[i - 1] : 0, to: row.ranges[i] };
}

const maxOf = (r: BulletRow) => Math.max(r.measure, r.target ?? 0, ...r.ranges, 0);

/** The bullets laid out in `area`, one slot each: rows when horizontal, columns when vertical. */
export function bulletLayout(rows: readonly BulletRow[], area: ChartArea, o: BulletOptions): BulletMark[] {
    const shared = Math.max(...rows.map(maxOf), 1);
    const n = rows.length || 1;
    const horizontal = o.orientation !== 'vertical';
    return rows.map((row, i) => {
        const max = (o.independent ? maxOf(row) : shared) || 1;
        // The slot, and the value axis inside it: left to right, or bottom to top.
        const slot: Rect = horizontal
            ? { x: area.x, y: area.y + (i * area.height) / n, width: area.width, height: area.height / n }
            : { x: area.x + (i * area.width) / n, y: area.y, width: area.width / n, height: area.height };
        const start = horizontal ? area.x + o.labelSpace : area.y + area.height - o.labelSpace;
        const end = horizontal ? area.x + area.width : area.y;
        const at = (v: number) => start + (Math.max(0, v) / max) * (end - start);
        // Across the axis: the bands take most of the slot (up to 40 px), the bar a third of them.
        const across = horizontal ? slot.height : slot.width;
        const bandT = Math.min(across * 0.6, 40);
        const barT = bandT / 3;
        const bandFrom = (horizontal ? slot.y : slot.x) + (across - bandT) / 2;
        const barFrom = (horizontal ? slot.y : slot.x) + (across - barT) / 2;
        const span = (from: number, to: number, a: number, t: number): Rect => {
            const p0 = at(from);
            const p1 = at(to);
            return horizontal
                ? { x: Math.min(p0, p1), y: a, width: Math.abs(p1 - p0), height: t }
                : { x: a, y: Math.min(p0, p1), width: t, height: Math.abs(p1 - p0) };
        };
        const bands = row.ranges.map((to, k) => ({ ...span(k ? row.ranges[k - 1] : 0, to, bandFrom, bandT), from: k ? row.ranges[k - 1] : 0, to }));
        const lineFrom = (horizontal ? slot.y : slot.x) + (across - bandT * 0.8) / 2;
        const lineTo = lineFrom + bandT * 0.8;
        const target = row.target === null ? null
            : horizontal
                ? { x0: at(row.target), y0: lineFrom, x1: at(row.target), y1: lineTo }
                : { x0: lineFrom, y0: at(row.target), x1: lineTo, y1: at(row.target) };
        const label = horizontal
            ? { x: start - 8, y: slot.y + slot.height / 2, align: 'right' as const, baseline: 'middle' as const }
            : { x: slot.x + slot.width / 2, y: start + 6, align: 'center' as const, baseline: 'top' as const };
        return { row, slot, start, end, bands, bar: span(0, row.measure, barFrom, barT), target, label };
    });
}

/** The bullet whose slot holds (mx, my), on its value axis (not its label); null when none. */
export function bulletAt(layout: readonly BulletMark[], mx: number, my: number): BulletMark | null {
    for (const m of layout) {
        const s = m.slot;
        if (mx < s.x || mx > s.x + s.width || my < s.y || my > s.y + s.height) continue;
        const horizontal = m.end > m.start;
        const onAxis = horizontal ? mx >= m.start : my <= m.start;
        return onAxis ? m : null;
    }
    return null;
}

/**
 * The last layout drawn for each chart, by its config — the object its drawing and its pointer share,
 * one per chart. Not by its data: two charts can draw the same rows (#1675's showcase does, across
 * and up), and the second would take the first one's layout away from its pointer.
 */
const laidOut = new WeakMap<ChartConfig, { key: string; layout: BulletMark[] }>();

/**
 * `config`'s bullets laid out in `area`. With `labelSpace` (the drawing, which measures the labels)
 * they are laid out and kept; without (the pointer), the kept layout is returned while it is for the
 * same area, else null.
 */
export function bulletOf(config: ChartConfig, area: ChartArea, labelSpace?: number): BulletMark[] | null {
    const key = [area.x, area.y, area.width, area.height].join('|');
    if (labelSpace === undefined) {
        const known = laidOut.get(config);
        return known?.key === key ? known.layout : null;
    }
    const b = config.bullet;
    const layout = bulletLayout(bulletRows(config.data, bulletFieldsOf(config)), area, {
        orientation: b?.orientation === 'vertical' ? 'vertical' : 'horizontal',
        independent: !!b?.independentScales,
        labelSpace,
    });
    laidOut.set(config, { key, layout });
    return layout;
}
