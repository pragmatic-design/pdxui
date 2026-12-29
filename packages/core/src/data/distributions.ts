/** A half-open interval. A null endpoint means that side is open-ended. */
export type HistogramBin = {
    from: number | null;
    to: number | null;
    count: number;
};

/**
 * Count finite observations in ascending intervals without sorting or copying the input.
 * A value on a boundary goes to the interval on its right. Keep empty intervals
 * so several distributions with the same boundaries align on one axis.
 * Pass a third argument to read a number from each record without first mapping the collection.
 */
export function histogram(
    values: Iterable<number | null | undefined>, boundaries: readonly number[],
): HistogramBin[];
export function histogram<T>(
    values: Iterable<T>, boundaries: readonly number[], measure: (row: T) => number | null | undefined,
): HistogramBin[];
export function histogram<T>(
    values: Iterable<T>, boundaries: readonly number[], measure?: (row: T) => number | null | undefined,
): HistogramBin[] {
    const bins: HistogramBin[] = [];
    let from: number | null = null;
    for (const to of boundaries) {
        if (!Number.isFinite(to) || (from !== null && to <= from)) {
            throw new RangeError('Histogram boundaries must be finite and strictly increasing');
        }
        bins.push({ from, to, count: 0 });
        from = to;
    }
    bins.push({ from, to: null, count: 0 });
    for (const row of values) {
        const value = measure ? measure(row) : row;
        if (typeof value !== 'number' || !Number.isFinite(value)) continue;
        let lo = 0, hi = boundaries.length;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (value < boundaries[mid]) hi = mid;
            else lo = mid + 1;
        }
        bins[lo].count++;
    }
    return bins;
}

export type ParetoRow<K> = {
    key: K;
    value: number;
    /** Running share in percent (0–100), or zero for an all-zero series. */
    cumulative: number;
};

/**
 * Rank categories by total weight, breaking ties in first-seen order.
 * Omit weight to count records. Plot value as bars and cumulative as a
 * line on a second axis. Negative or nonfinite weights have no defined share.
 */
export function pareto<T, K extends string | number>(
    rows: Iterable<T>, category: (row: T) => K, weight?: (row: T) => number,
): ParetoRow<K>[] {
    const totals = new Map<K, number>();
    for (const row of rows) {
        const value = weight ? weight(row) : 1;
        if (value < 0 || !Number.isFinite(value)) throw new RangeError('Expected a finite nonnegative weight');
        const key = category(row);
        totals.set(key, (totals.get(key) ?? 0) + value);
    }
    const result = Array.from(totals, ([key, value]) => ({ key, value, cumulative: 0 }));
    result.sort((a, b) => b.value - a.value);
    const total = result.reduce((sum, item) => sum + item.value, 0);
    if (!Number.isFinite(total)) throw new RangeError('Pareto total exceeds the numeric range');
    let running = 0;
    for (const item of result) {
        running += item.value;
        item.cumulative = total ? (running / total) * 100 : 0;
    }
    return result;
}
