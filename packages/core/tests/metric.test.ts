import { describe, expect, it } from 'vitest';
import { compareMetric } from '../src/data/metric';

describe('compareMetric', () => {
    it('compares periods and measures the outstanding amount, without rounding', () => {
        expect(compareMetric({ value: 82500, previous: 75000, target: 90000 })).toEqual({
            value: 82500, previous: 75000, target: 90000, change: 7500, relative: 0.1,
            trend: 'up', improvement: true, reached: false, remaining: 7500,
        });
    });

    it('reports a measured zero separately from a missing report', () => {
        expect(compareMetric({ value: 0, previous: 12, target: 1 })).toMatchObject({
            value: 0, trend: 'down', relative: -1, improvement: false, reached: false,
        });
        for (const value of [null, undefined, NaN, Infinity, -Infinity]) {
            expect(compareMetric({ value, previous: 12, target: 1 })).toMatchObject({
                value: null, change: null, relative: null, trend: '', improvement: null, reached: null, remaining: null,
            });
        }
    });

    it('never invents a percentage from a zero baseline', () => {
        expect(compareMetric({ value: 1, previous: 0 })).toMatchObject({
            change: 1, relative: null, trend: 'up', target: null, reached: null,
        });
        expect(compareMetric({ value: 0, previous: 0, target: 0 })).toMatchObject({
            change: 0, relative: null, trend: 'flat', improvement: null, reached: true, remaining: 0,
        });
    });

    it('treats a drop in latency as an improvement and zero as a valid ceiling', () => {
        expect(compareMetric({ value: 120, previous: 160, target: 125, better: 'lower' })).toMatchObject({
            trend: 'down', relative: -0.25, reached: true, remaining: 0, improvement: true,
        });
        expect(compareMetric({ value: 3, previous: 2, target: 0, better: 'lower' })).toMatchObject({
            trend: 'up', reached: false, remaining: 3, improvement: false,
        });
    });

    it('uses the magnitude of negative baselines and supports crossing zero', () => {
        expect(compareMetric({ value: 10, previous: -20, target: -10 })).toMatchObject({
            trend: 'up', change: 30, relative: 1.5, reached: true, remaining: 0,
        });
    });

    it('leaves unavailable comparisons unset and excludes non-finite arithmetic', () => {
        expect(compareMetric({ value: 4, previous: NaN, target: Infinity })).toMatchObject({
            change: null, relative: null, previous: null, target: null, remaining: null, trend: '',
        });
        expect(compareMetric({ value: 1, previous: Number.MIN_VALUE }).relative).toBeNull();
        expect(compareMetric({ value: Number.MAX_VALUE, previous: -Number.MAX_VALUE })).toMatchObject({
            trend: 'up', change: null, relative: null,
        });
    });
});
