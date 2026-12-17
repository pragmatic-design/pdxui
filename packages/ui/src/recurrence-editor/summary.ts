// The line under pdx-recurrence-editor's fields (#1681): a rule said in words. The phrasing is the
// string registry's, so a translation reorders it; the weekdays are named and joined, and the end date
// written, by Intl in the locale.

import { format, uiString } from '../shared/i18n';
import './recurrence-editor-strings';
import { anchorOf, type RepeatForm } from './repeat-form';

const NS = 'recurrence-editor';
/** A Monday, a Tuesday … a Sunday to name the weekdays by: 2024-01-01 was a Monday. */
const MONDAY_FIRST = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** A weekday's name, `MO`, in the locale. */
export function weekdayName(code: string, locale: string | undefined, width: 'long' | 'short' = 'long'): string {
    const day = new Date(Date.UTC(2024, 0, 1 + MONDAY_FIRST.indexOf(code)));
    return new Intl.DateTimeFormat(locale || undefined, { weekday: width, timeZone: 'UTC' }).format(day);
}

/** The ordinal word of the nth weekday of a month: first … fourth, or last. */
export function nthWord(nth: number): string {
    return uiString(NS, nth === -1 ? 'nthLast' : `nth${nth}`);
}

/**
 * The rule the fields say, in words, in `locale`. `start`, `YYYY-MM-DD`, says what the rule leaves to
 * it: a weekly rule's weekday, a monthly rule's day.
 */
export function summaryOf(f: RepeatForm, locale: string | undefined, start?: string): string {
    if (f.freq === 'none') return uiString(NS, 'summaryNone');
    if (f.freq === 'custom') return uiString(NS, 'summaryCustom');
    const n = Math.max(1, Math.floor(f.interval));
    const key = f.freq === 'DAILY' ? 'summaryDaily' : f.freq === 'WEEKLY' ? 'summaryWeekly' : f.freq === 'MONTHLY' ? 'summaryMonthly' : 'summaryYearly';
    let rule = format(uiString(NS, key), { n });
    const anchor = start ? anchorOf(start) : null;
    if (f.freq === 'WEEKLY') {
        const codes = f.days ? f.days.split(',') : anchor ? [anchor.nthDay] : [];
        if (codes.length) {
            const names = MONDAY_FIRST.filter((c) => codes.includes(c)).map((c) => weekdayName(c, locale));
            const days = new Intl.ListFormat(locale || undefined, { type: 'conjunction' }).format(names);
            rule = format(uiString(NS, 'summaryOnDays'), { rule, days });
        }
    } else if (f.freq === 'MONTHLY') {
        const day = f.monthBy === 'day' ? f.monthDay : f.monthBy === 'start' && anchor ? anchor.monthDay : null;
        if (f.monthBy === 'weekday') {
            rule = format(uiString(NS, 'summaryOnNthWeekday'), { rule, nth: nthWord(f.nth), weekday: weekdayName(f.nthDay, locale) });
        } else if (day === -1) {
            rule = format(uiString(NS, 'summaryOnLastMonthDay'), { rule });
        } else if (day !== null) {
            rule = format(uiString(NS, 'summaryOnMonthDay'), { rule, day });
        }
    }
    if (f.ends === 'count') return format(uiString(NS, 'summaryCount'), { rule, n: Math.max(1, Math.floor(f.count)) });
    if (f.ends === 'until' && f.until) {
        const [y, m, d] = f.until.split('-').map(Number);
        const date = new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
        return format(uiString(NS, 'summaryUntil'), { rule, date });
    }
    return rule;
}
