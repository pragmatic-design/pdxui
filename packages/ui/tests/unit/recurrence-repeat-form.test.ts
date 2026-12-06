// The fields of pdx-recurrence-editor (#1681), formerly pdx-scheduler's repetition editor (#1020, part
// 9b): a rule read into the fields — how often, every how many, which weekdays, which day of the month,
// until when — and written back from them. A rule the fields cannot say is «custom», kept as written.
// `start` anchors what a rule leaves to it: the day of the month, the nth weekday.
import { describe, it, expect } from 'vitest';
import { repeatOf, ruleOf, type RepeatForm } from '../../src/recurrence-editor/repeat-form';

const form = (over: Partial<RepeatForm>): RepeatForm => ({
    freq: 'none', interval: 1, days: '', monthBy: 'start', monthDay: 1, nth: 1, nthDay: 'MO',
    ends: 'never', count: 1, until: '', raw: '', ...over,
});

describe('repeatOf', () => {
    it('no rule repeats never', () => {
        expect(repeatOf(undefined)).toEqual(form({}));
    });

    it('reads how often, every how many, the weekdays and the end', () => {
        expect(repeatOf('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')).toEqual(form({ freq: 'WEEKLY', interval: 2, days: 'MO,WE', raw: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE' }));
        expect(repeatOf('FREQ=DAILY;COUNT=5')).toEqual(form({ freq: 'DAILY', ends: 'count', count: 5, raw: 'FREQ=DAILY;COUNT=5' }));
        expect(repeatOf('RRULE:FREQ=MONTHLY;UNTIL=20261231')).toEqual(form({ freq: 'MONTHLY', ends: 'until', until: '2026-12-31', raw: 'RRULE:FREQ=MONTHLY;UNTIL=20261231' }));
    });

    it('a monthly rule on a day of the month, or on the nth weekday (#1681)', () => {
        expect(repeatOf('FREQ=MONTHLY;BYMONTHDAY=15')).toEqual(form({ freq: 'MONTHLY', monthBy: 'day', monthDay: 15, raw: 'FREQ=MONTHLY;BYMONTHDAY=15' }));
        expect(repeatOf('FREQ=MONTHLY;BYMONTHDAY=-1')).toEqual(form({ freq: 'MONTHLY', monthBy: 'day', monthDay: -1, raw: 'FREQ=MONTHLY;BYMONTHDAY=-1' }));
        expect(repeatOf('FREQ=MONTHLY;BYDAY=2TU')).toEqual(form({ freq: 'MONTHLY', monthBy: 'weekday', nth: 2, nthDay: 'TU', raw: 'FREQ=MONTHLY;BYDAY=2TU' }));
        expect(repeatOf('FREQ=MONTHLY;BYDAY=-1FR')).toEqual(form({ freq: 'MONTHLY', monthBy: 'weekday', nth: -1, nthDay: 'FR', raw: 'FREQ=MONTHLY;BYDAY=-1FR' }));
    });

    it('the start anchors the day of the month and the nth weekday a rule leaves to it', () => {
        // 2026-03-17 is the third Tuesday of March.
        expect(repeatOf('FREQ=MONTHLY', '2026-03-17')).toEqual(form({ freq: 'MONTHLY', monthDay: 17, nth: 3, nthDay: 'TU', raw: 'FREQ=MONTHLY' }));
        // 2026-03-31 is a Tuesday too, the last one: its fifth, said "last".
        expect(repeatOf(undefined, '2026-03-31')).toEqual(form({ monthDay: 31, nth: -1, nthDay: 'TU' }));
    });

    it('a rule the fields cannot say is custom: several month days, months, weekdays on a daily rule, an UNTIL with a time', () => {
        for (const raw of ['FREQ=MONTHLY;BYMONTHDAY=1,15', 'FREQ=MONTHLY;BYDAY=MO,TU', 'FREQ=MONTHLY;BYDAY=1MO,3MO', 'FREQ=YEARLY;BYMONTH=6,7', 'FREQ=DAILY;BYDAY=MO,TU', 'FREQ=DAILY;UNTIL=20261231T000000Z', 'FREQ=WEEKLY;WKST=SU', 'FREQ=HOURLY']) {
            expect(repeatOf(raw)).toEqual(expect.objectContaining({ freq: 'custom', raw }));
        }
    });
});

describe('ruleOf', () => {
    it('writes only what differs from the default: no INTERVAL=1, no BYDAY on another frequency', () => {
        expect(ruleOf(form({ freq: 'none' }))).toBeUndefined();
        expect(ruleOf(form({ freq: 'DAILY' }))).toBe('FREQ=DAILY');
        expect(ruleOf(form({ freq: 'WEEKLY', interval: 2, days: 'MO,WE' }))).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE');
        expect(ruleOf(form({ freq: 'MONTHLY', days: 'MO' }))).toBe('FREQ=MONTHLY');
    });

    it('writes a monthly rule on a day, or on the nth weekday (#1681)', () => {
        expect(ruleOf(form({ freq: 'MONTHLY', monthBy: 'day', monthDay: 15 }))).toBe('FREQ=MONTHLY;BYMONTHDAY=15');
        expect(ruleOf(form({ freq: 'MONTHLY', monthBy: 'weekday', nth: -1, nthDay: 'FR' }))).toBe('FREQ=MONTHLY;BYDAY=-1FR');
        expect(ruleOf(form({ freq: 'YEARLY', monthBy: 'day', monthDay: 15 })), 'only a monthly rule').toBe('FREQ=YEARLY');
    });

    it('writes the end: after a count, or on a date (inclusive)', () => {
        expect(ruleOf(form({ freq: 'DAILY', ends: 'count', count: 3 }))).toBe('FREQ=DAILY;COUNT=3');
        expect(ruleOf(form({ freq: 'YEARLY', ends: 'until', until: '2030-01-31' }))).toBe('FREQ=YEARLY;UNTIL=20300131');
    });

    it('a custom rule is written back as it was', () => {
        expect(ruleOf(form({ freq: 'custom', raw: 'FREQ=MONTHLY;BYDAY=1MO,3MO' }))).toBe('FREQ=MONTHLY;BYDAY=1MO,3MO');
    });

    it('reads back what it writes, every combination of the fields', () => {
        const cases = [
            form({ freq: 'WEEKLY', interval: 3, days: 'TU,TH', ends: 'count', count: 10 }),
            form({ freq: 'DAILY', ends: 'until', until: '2026-12-01' }),
            form({ freq: 'MONTHLY', interval: 2, monthBy: 'day', monthDay: 28 }),
            form({ freq: 'MONTHLY', monthBy: 'weekday', nth: 4, nthDay: 'SA', ends: 'count', count: 6 }),
            form({ freq: 'YEARLY', interval: 5 }),
        ];
        for (const f of cases) {
            const rule = ruleOf(f)!;
            expect(repeatOf(rule)).toEqual({ ...f, raw: rule });
        }
    });
});
