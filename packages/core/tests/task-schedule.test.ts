import { describe, expect, it } from 'vitest';
import { addDays } from '../src/calendar/calendar-engine';
import { scheduleTasks } from '../src/data/task-schedule';

const days = ['2026-03-26', '2026-03-27', '2026-03-31', '2026-04-01', '2026-04-02'];
const tasks = [
    { id: 'release', duration: 1, after: ['review', 'docs'] },
    { id: 'review', duration: 1, after: ['build'] },
    { id: 'docs', duration: 2, earliest: '2026-03-28' },
    { id: 'build', duration: 2 },
];

describe('scheduleTasks', () => {
    it('reports exact move limits including successor deadlines independently of float', () => {
        const plan = scheduleTasks([
            { id: 'release', duration: 0, milestone: true, after: ['review'], latestFinish: days[3] },
            { id: 'review', duration: 1, after: ['build'] },
            { id: 'build', duration: 1, earliest: days[1] },
            { id: 'docs', duration: 1, earliest: days[3] },
        ], days);
        expect(plan.map(row => [row.minStartOffset, row.maxStartOffset])).toEqual([[3, 3], [2, 2], [0, 1], [0, 4]]);
        expect(plan[3].float).toBe(0);
    });

    it('matches exact rescheduling for each working day, link type, lag and milestone', () => {
        for (const type of ['SS', 'FS', 'SF', 'FF'] as const) {
            for (const lag of [-1, 0, 1]) {
                const items = [
                    { id: 'c', duration: 0, milestone: true, after: ['b'] },
                    { id: 'a', duration: 1, earliest: days[1] },
                    { id: 'b', duration: 1, links: [{ from: 'a', type, lag }] },
                ];
                for (const row of scheduleTasks(items, days)) {
                    const valid = days.map((earliest, i) => {
                        try {
                            const result = scheduleTasks(items.map(t => t.id === row.id ? { ...t, earliest } : t), days);
                            return result.find(r => r.id === row.id)!.offset === i;
                        } catch (error) {
                            if (!(error instanceof RangeError)) throw error;
                            return false;
                        }
                    });
                    expect(days.map((_, i) => i >= row.minStartOffset && i <= row.maxStartOffset)).toEqual(valid);
                }
            }
        }
    });

    it('calculates total float along both sides of a dependency fork', () => {
        expect(scheduleTasks(tasks, days).map(t => [t.id, t.float, t.critical])).toEqual([
            ['release', 0, true], ['review', 1, false], ['docs', 0, true], ['build', 1, false],
        ]);
    });
    it('applies signed workday lags to each pair of start and finish boundaries', () => {
        const plan = scheduleTasks([
            { id: 'a', duration: 2, earliest: days[1] },
            { id: 'fs', duration: 1, links: [{ from: 'a', type: 'FS', lag: -1 }] },
            { id: 'ss', duration: 1, links: [{ from: 'a', type: 'SS', lag: 1 }] },
            { id: 'ff', duration: 2, links: [{ from: 'a', type: 'FF', lag: 1 }] },
            { id: 'sf', duration: 1, links: [{ from: 'a', type: 'SF' }] },
            { id: 'ready', duration: 0, milestone: true, after: ['ff'] },
            { id: 'publish', duration: 1, after: ['ready'] },
        ], days);
        expect(plan.map(t => t.offset)).toEqual([1, 2, 2, 2, 0, 4, 4]);
        expect(plan[5].finish).toBe(days[4]);
        expect(plan.map(t => t.float)).toEqual([0, 2, 2, 0, 4, 0, 0]);
    });
    it('propagates deadlines and rejects impossible constraints before committing an edit', () => {
        const constrained = [...tasks, { id: 'extra', duration: 1, latestFinish: '2026-03-30', after: ['early'] },
            { id: 'early', duration: 1 }];
        expect(scheduleTasks(constrained, days).slice(-2).map(t => t.float)).toEqual([0, 0]);
        expect(() => scheduleTasks([{ ...tasks[3], latestFinish: days[0] }], days)).toThrow(/build/);
        expect(() => scheduleTasks([{ ...tasks[3], milestone: true }], days)).toThrow(/duration/i);
        expect(() => scheduleTasks([{ ...tasks[3], links: [{ from: 'missing' }] }], days)).toThrow(/missing/);
        expect(() => scheduleTasks([{ ...tasks[3], links: [{ from: 'build', lag: 0.5 }] }], days)).toThrow(/lag/i);
        expect(() => scheduleTasks([{ ...tasks[3], links: [{ from: 'build' }] }], days)).toThrow(/cycle/i);
    });

    it('preserves task order, snaps to available days and waits for every predecessor', () => {
        const plan = scheduleTasks(tasks, days);
        expect(plan.map(row => [row.id, row.start, row.finish, row.offset])).toEqual([
            ['release', days[4], days[4], 4], ['review', days[2], days[2], 2],
            ['docs', days[2], days[3], 2], ['build', days[0], days[1], 0],
        ]);
        expect(tasks[0]).not.toHaveProperty('start');
    });
    it('moves successors when a prerequisite changes, leaving unrelated work alone', () => {
        const plan = scheduleTasks(tasks.map(t => t.id === 'build' ? { ...t, earliest: days[1] } : t), days);
        expect(plan[1].start).toBe(days[3]);
        expect(plan[2].start).toBe(days[2]);
    });
    it('rejects duplicate IDs, missing dependencies and cycles even in disconnected groups', () => {
        expect(() => scheduleTasks([...tasks, tasks[0]], days)).toThrow(/duplicate/i);
        expect(() => scheduleTasks(tasks.slice(0, 3), days)).toThrow(/build/);
        expect(() => scheduleTasks([...tasks, { id: 'a', after: ['b'], duration: 1 },
            { id: 'b', after: ['a'], duration: 1 }], days)).toThrow(/cycle/i);
    });
    it('fails atomically on invalid dates, workdays, durations and a short horizon', () => {
        expect(() => scheduleTasks(tasks, days.slice(0, -1))).toThrow(/release/);
        for (const invalid of ['2026-02-29', '2026-03-32', 'not a day', '2026-1-2']) {
            expect(() => scheduleTasks([], [invalid])).toThrow(RangeError);
            expect(() => scheduleTasks([{ ...tasks[3], earliest: invalid }], days)).toThrow(RangeError);
        }
        for (const calendar of [[days[1], days[0]], [days[0], days[0]]]) {
            expect(() => scheduleTasks([], calendar)).toThrow(RangeError);
        }
        for (const duration of [0, -1, 0.1, Infinity]) {
            expect(() => scheduleTasks([{ ...tasks[3], duration }], days)).toThrow(RangeError);
        }
    });
    it('plans a chain of 10,000 tasks without recursion', () => {
        const workdays = Array.from({ length: 10000 }, (_, i) => addDays('2026-03-01', i));
        const chain = workdays.map((_, i) => ({ id: String(i), duration: 1, after: i ? [String(i - 1)] : [] }));
        const plan = scheduleTasks(chain.reverse(), workdays);
        expect(plan[0].finish).toBe(workdays.at(-1));
        expect(plan.at(-1)?.start).toBe(workdays[0]);
        expect(plan.every(row => row.critical && row.float === 0)).toBe(true);
    });

    it('matches exhaustive start choices for every link type, lead and lag', () => {
        for (const type of ['SS', 'FS', 'SF', 'FF'] as const) {
            for (const lag of [-2, -1, 0, 1, 2]) {
                const candidates: number[][] = [];
                for (let a = 0; a + 2 <= days.length; a++) {
                    for (let b = 0; b + 1 <= days.length; b++) {
                        const predecessor = type[0] === 'S' ? a : a + 2;
                        const successor = type[1] === 'S' ? b : b + 1;
                        if (successor >= predecessor + lag) candidates.push([a, b]);
                    }
                }
                const end = ([a, b]: number[]) => Math.max(a + 2, b + 1);
                const best = Math.min(...candidates.map(end));
                const optimal = candidates.filter(pair => end(pair) === best);
                const plan = scheduleTasks([
                    { id: 'a', duration: 2 },
                    { id: 'b', duration: 1, links: [{ from: 'a', type, lag }] },
                ], days);
                plan.forEach((row, i) => {
                    const starts = optimal.map(pair => pair[i]);
                    expect(row.offset).toBe(Math.min(...starts));
                    expect(row.offset + row.float).toBe(Math.max(...starts));
                });
            }
        }
    });
});
