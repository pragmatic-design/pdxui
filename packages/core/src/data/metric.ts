/** Comparable readings in the same unit and time interval. Missing readings stay missing. */
export interface MetricInput {
    value: number | null | undefined;
    previous?: number | null;
    target?: number | null;
    /** Lower values are desirable for measures such as latency and errors. */
    better?: 'higher' | 'lower';
}

/** Changes are unrounded. A null result means the comparison is unavailable. */
export interface MetricComparison {
    value: number | null;
    previous: number | null;
    target: number | null;
    change: number | null;
    /** Signed fraction of the absolute previous value. Null when the baseline is zero. */
    relative: number | null;
    trend: 'up' | 'down' | 'flat' | '';
    /** Null for unchanged readings or missing comparisons. */
    improvement: boolean | null;
    reached: boolean | null;
    /** Distance to the target, zero when met. */
    remaining: number | null;
}

function reading(n: number | null | undefined) {
    return n != null && Number.isFinite(n) ? n : null;
}

/**
 * Compare a KPI with its previous reading and an independent goal. Returns a
 * fractional change for Intl percent formatting. Keeps direction separate from
 * whether a change is desirable. A missing reading never becomes zero.
 */
export function compareMetric(input: MetricInput): MetricComparison {
    const value = reading(input.value);
    const previous = reading(input.previous);
    const target = reading(input.target);
    const lower = input.better === 'lower';
    const change = value === null || previous === null ? null : reading(value - previous);
    const relative = change === null || !previous ? null : reading(change / Math.abs(previous));
    const trend = value === null || previous === null ? ''
        : value === previous ? 'flat' : value > previous ? 'up' : 'down';
    const improvement = !trend || trend === 'flat' ? null : (trend === 'down') === lower;
    const reached = value === null || target === null ? null : lower ? value <= target : value >= target;
    const remaining = value === null || target === null ? null : reached ? 0 : reading(Math.abs(value - target));
    return { value, previous, target, change, relative, trend, improvement, reached, remaining };
}
