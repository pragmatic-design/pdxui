// The numbers pdx-meter draws from (#1679): the region a value is in, as the HTML <meter> decides
// it. The fill's geometry is progress-math's `percentIn`, shared with pdx-progress.

/** How the value reads: good, fair, poor — or no judgement when the meter was given no thresholds. */
export type MeterRegion = 'success' | 'warning' | 'danger' | 'default';

/**
 * The region of `value`, by the HTML <meter> algorithm: `low` and `high` split the range in three, and
 * `optimum` says which third is good. The third holding the optimum is good, the one next to it fair,
 * and the far one poor; with the optimum in the middle, either side is fair. `low`, `high` and
 * `optimum` all null is no judgement: the fill keeps the default colour, a plain level such as a disk
 * in use.
 */
export function meterRegion(
    value: number, min: number, max: number,
    low: number | null, high: number | null, optimum: number | null,
): MeterRegion {
    if (low === null && high === null && optimum === null) return 'default';
    const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
    const lo = clamp(low ?? min, min, max);
    const hi = clamp(high ?? max, lo, max);
    const opt = clamp(optimum ?? (min + max) / 2, min, max);
    const v = clamp(value, min, max);
    if (opt < lo) return v < lo ? 'success' : v <= hi ? 'warning' : 'danger';
    if (opt > hi) return v > hi ? 'success' : v >= lo ? 'warning' : 'danger';
    return v >= lo && v <= hi ? 'success' : 'warning';
}

/** A part of the whole in a meter group. */
export interface MeterSegment {
    value: number;
    label: string;
    /** Any CSS colour; empty, the part takes the next colour of the group's palette. */
    color?: string;
}
