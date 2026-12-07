// The line under pdx-recurrence-editor's fields (#1681): a rule said in words, from the string
// registry and Intl — the weekdays named and joined by the locale, the end date in its long form.
import { describe, it, expect, afterAll } from 'vitest';
import { initI18n, setLocale, setLibraryLocale } from '@pdxui/core';
import { resetI18n } from '@pdxui/core/i18n';
import { LANGUAGE_MODULES } from './locales-modules';
import { repeatOf } from '../../src/recurrence-editor/repeat-form';
import { summaryOf, weekdayName } from '../../src/recurrence-editor/summary';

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

// A weekday's name comes from Intl, whole: «วันจันทร์» already carries Thai's «วัน» (day), «月曜日» its
// «曜日». A translation that writes that word before the placeholder says it twice (#1688).
describe('every shipped language names a weekday once', () => {
    afterAll(() => { setLibraryLocale(null); resetI18n(); });

    /** The weekday's name preceded by its own first characters: «วันวันจันทร์». */
    function doubled(text: string, name: string): string | null {
        for (let k = 2; k < Math.min(5, name.length); k++) {
            if (text.includes(name.slice(0, k) + name)) return name.slice(0, k);
        }
        return null;
    }

    it('the check sees a doubled prefix, and not a plain one', () => {
        expect(doubled('ทุกสัปดาห์ ในวันวันจันทร์', 'วันจันทร์')).toBe('วัน');
        expect(doubled('ทุกสัปดาห์ ในวันจันทร์', 'วันจันทร์')).toBeNull();
        expect(doubled('Every week on Monday', 'Monday')).toBeNull();
    });

    for (const [tag, load] of Object.entries(LANGUAGE_MODULES)) {
        it(`${tag}: a weekly and a monthly summary`, async () => {
            const { default: language } = await load();
            initI18n({ locales: ['en', tag], default: 'en' });
            setLocale(tag);
            setLibraryLocale(language.strings);
            const monday = weekdayName('MO', tag);
            const friday = weekdayName('FR', tag);
            const weekly = summaryOf(repeatOf('FREQ=WEEKLY;BYDAY=MO'), tag);
            const monthly = summaryOf(repeatOf('FREQ=MONTHLY;BYDAY=-1FR'), tag);
            expect(weekly, weekly).toContain(monday);
            expect(monthly, monthly).toContain(friday);
            expect(doubled(weekly, monday), weekly).toBeNull();
            expect(doubled(monthly, friday), monthly).toBeNull();
        });
    }
});
