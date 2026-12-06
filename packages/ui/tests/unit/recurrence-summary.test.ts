// The line under pdx-recurrence-editor's fields (#1681): a rule said in words, from the string
// registry and Intl — the weekdays named and joined by the locale, the end date in its long form.
import { describe, it, expect } from 'vitest';
import { repeatOf } from '../../src/recurrence-editor/repeat-form';
import { summaryOf } from '../../src/recurrence-editor/summary';

const say = (rule: string | undefined, start?: string) => summaryOf(repeatOf(rule, start), 'en-US', start);

describe('summaryOf', () => {
    it('three known rules', () => {
        expect(say('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270331')).toBe('Every 2 weeks on Monday and Wednesday, until March 31, 2027');
        expect(say('FREQ=MONTHLY;BYDAY=-1FR;COUNT=6')).toBe('Every month on the last Friday, 6 times');
        expect(say('FREQ=DAILY')).toBe('Every day');
    });

    it('none, and a rule the fields cannot say', () => {
        expect(say(undefined)).toBe('Does not repeat');
        expect(say('FREQ=YEARLY;BYMONTH=6,7')).toBe('Custom rule');
    });

    it('a monthly rule on a day of the month, or the last; once', () => {
        expect(say('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=15')).toBe('Every 3 months on day 15');
        expect(say('FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=1')).toBe('Every month on the last day, once');
    });

    it('the start says what the rule leaves to it: the weekday, the day of the month', () => {
        // 2026-03-17 is a Tuesday.
        expect(say('FREQ=WEEKLY', '2026-03-17')).toBe('Every week on Tuesday');
        expect(say('FREQ=MONTHLY', '2026-03-17')).toBe('Every month on day 17');
        expect(say('FREQ=MONTHLY')).toBe('Every month');
    });

    it('the locale joins the weekdays and writes the date', () => {
        expect(summaryOf(repeatOf('FREQ=WEEKLY;BYDAY=MO,WE,FR'), 'en-GB')).toBe('Every week on Monday, Wednesday and Friday');
    });
});
