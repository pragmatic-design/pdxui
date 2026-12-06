// The fields of pdx-recurrence-editor (#1681), formerly pdx-scheduler's repetition editor (#1020, part
// 9b), without the DOM: a rule read into the fields, and written back from them. The fields say how
// often (never, every day, week, month or year), every how many, on which weekdays for a weekly rule,
// on which day for a monthly one — the start's own, a day of the month, or the nth weekday — and until
// when (never, after a number of times, on a date). That is what the editor writes; a rule it reads
// that says more — several month days or ordinals, months, weekdays on another frequency, an UNTIL with
// a time, another week start — is «custom», shown as such and written back exactly as it was.

import { parseRRule, RRULE_WEEKDAYS } from '../shared/rrule';

export interface RepeatForm {
    freq: 'none' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'custom';
    /** Every how many days, weeks, months or years. */
    interval: number;
    /** A weekly rule's weekdays, `MO,WE`: the toggle group's own value. */
    days: string;
    /** A monthly rule's day: the start's own (nothing written), a day of the month, or the nth weekday. */
    monthBy: 'start' | 'day' | 'weekday';
    /** The day of the month, 1–31, or -1 for the last. */
    monthDay: number;
    /** Which weekday of the month: 1–4, or -1 for the last. */
    nth: number;
    /** The weekday of `nth`, `MO`…`SU`. */
    nthDay: string;
    ends: 'never' | 'count' | 'until';
    count: number;
    /** The last day, `YYYY-MM-DD`, inclusive. */
    until: string;
    /** The rule as it was read: a custom one is written back as this. */
    raw: string;
}

const BLANK: RepeatForm = {
    freq: 'none', interval: 1, days: '', monthBy: 'start', monthDay: 1, nth: 1, nthDay: 'MO',
    ends: 'never', count: 1, until: '', raw: '',
};
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * What `start`, `YYYY-MM-DD`, says of a monthly rule: its day of the month, and which weekday of the
 * month it is — the fifth said «last», as a calendar says it. No start: the blank fields.
 */
export function anchorOf(start: string | undefined): Pick<RepeatForm, 'monthDay' | 'nth' | 'nthDay'> {
    const m = start ? DATE_ONLY.exec(start) : null;
    if (!m) return { monthDay: BLANK.monthDay, nth: BLANK.nth, nthDay: BLANK.nthDay };
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const n = Math.ceil(d / 7);
    return {
        monthDay: d,
        nth: n >= 5 || d + 7 > last ? -1 : n,
        nthDay: RRULE_WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()],
    };
}

/** The fields of rule `rrule`, anchored at `start`; no rule repeats never. */
export function repeatOf(rrule: string | undefined, start?: string): RepeatForm {
    const blank: RepeatForm = { ...BLANK, ...anchorOf(start) };
    if (!rrule) return blank;
    const { rule, unsupported } = parseRRule(rrule);
    const custom = { ...blank, freq: 'custom' as const, raw: rrule };
    if (!rule || unsupported.length) return custom;
    const ordinals = rule.byDay.filter((d) => d.n !== null);
    const monthly = rule.freq === 'MONTHLY';
    // A monthly rule says one day of the month, or one nth weekday (1–4 or the last), or neither.
    const monthDay = monthly && rule.byMonthDay.length === 1 && rule.byDay.length === 0;
    const nthWeekday = monthly && rule.byMonthDay.length === 0 && rule.byDay.length === 1 && ordinals.length === 1
        && ((ordinals[0].n! >= 1 && ordinals[0].n! <= 4) || ordinals[0].n === -1);
    const sayable = rule.byMonth.length === 0 && rule.wkst === 1
        && (rule.byMonthDay.length === 0 || monthDay)
        && (rule.freq === 'WEEKLY' ? ordinals.length === 0 : rule.byDay.length === 0 || nthWeekday)
        && (rule.until === null || !rule.until.includes('T'));
    if (!sayable) return custom;
    const until = rule.until ? `${rule.until.slice(0, 4)}-${rule.until.slice(4, 6)}-${rule.until.slice(6, 8)}` : '';
    return {
        ...blank,
        freq: rule.freq,
        interval: rule.interval,
        days: rule.freq === 'WEEKLY' ? rule.byDay.map((d) => RRULE_WEEKDAYS[d.day]).join(',') : '',
        monthBy: monthDay ? 'day' : nthWeekday ? 'weekday' : 'start',
        ...(monthDay ? { monthDay: rule.byMonthDay[0] } : {}),
        ...(nthWeekday ? { nth: ordinals[0].n!, nthDay: RRULE_WEEKDAYS[ordinals[0].day] } : {}),
        ends: rule.count !== null ? 'count' : rule.until ? 'until' : 'never',
        count: rule.count ?? 1,
        until,
        raw: rrule,
    };
}

/** The rule the fields make; undefined for one that repeats never. */
export function ruleOf(f: RepeatForm): string | undefined {
    if (f.freq === 'none') return undefined;
    if (f.freq === 'custom') return f.raw;
    const parts = [`FREQ=${f.freq}`];
    if (f.interval > 1) parts.push(`INTERVAL=${Math.floor(f.interval)}`);
    if (f.freq === 'WEEKLY' && f.days) parts.push(`BYDAY=${f.days}`);
    if (f.freq === 'MONTHLY' && f.monthBy === 'day') parts.push(`BYMONTHDAY=${f.monthDay}`);
    if (f.freq === 'MONTHLY' && f.monthBy === 'weekday') parts.push(`BYDAY=${f.nth}${f.nthDay}`);
    if (f.ends === 'count') parts.push(`COUNT=${Math.max(1, Math.floor(f.count))}`);
    else if (f.ends === 'until' && f.until) parts.push(`UNTIL=${f.until.replace(/-/g, '')}`);
    return parts.join(';');
}
