// An RFC 5545 recurrence rule, read (#1681): the parser pdx-scheduler's expander and
// pdx-recurrence-editor share, with no dependency. FREQ (DAILY, WEEKLY, MONTHLY, YEARLY), INTERVAL,
// COUNT, UNTIL, BYDAY (with ordinals, `1MO`, `-1FR`), BYMONTHDAY, BYMONTH and WKST. BYSETPOS,
// BYWEEKNO, BYYEARDAY and BYHOUR and smaller are named as unsupported. Moved here from
// scheduler/recurrence.ts, which keeps the expansion.

export type Freq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

/** A rule as read: weekdays are 0 = Sunday … 6 = Saturday; an ordinal is null for every such day. */
export interface RRule {
    freq: Freq;
    interval: number;
    count: number | null;
    /** As written: `YYYYMMDD`, or with `THHMMSS`, local, or UTC with `Z`. */
    until: string | null;
    byDay: { day: number; n: number | null }[];
    byMonthDay: number[];
    byMonth: number[];
    wkst: number;
}

/** The weekdays as RFC 5545 names them, Sunday first: a rule's day numbers index this list. */
export const RRULE_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const FREQS: readonly string[] = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];
/** The parts of RFC 5545 the expander does not do: a rule with one is not expanded. */
const UNSUPPORTED = new Set(['BYSETPOS', 'BYWEEKNO', 'BYYEARDAY', 'BYHOUR', 'BYMINUTE', 'BYSECOND']);
// Match: a weekday with an optional signed ordinal: `MO`, `1FR`, `-1SU`. Groups: [1]=ordinal [2]=weekday
const BYDAY = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/;
// Match: UNTIL as a date or a date-time, local or in UTC. Groups: [1]=y [2]=m [3]=d [4]=h [5]=min [6]=s [7]=Z
export const RRULE_UNTIL = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/;

/**
 * A rule's text, with or without `RRULE:`: the rule, or null when it is not one that can be read
 * (no FREQ, a value it cannot parse); and the parts the expander does not support, by name.
 */
export function parseRRule(text: string): { rule: RRule | null; unsupported: string[] } {
    const unsupported: string[] = [];
    const rule: RRule = { freq: 'DAILY', interval: 1, count: null, until: null, byDay: [], byMonthDay: [], byMonth: [], wkst: 1 };
    let freq: string | null = null;
    let valid = true;
    const ints = (value: string, min: number, max: number) => value.split(',').map((v) => {
        const n = Number(v);
        if (!Number.isInteger(n) || n === 0 || Math.abs(n) > max || n < min) valid = false;
        return n;
    });
    for (const part of text.trim().replace(/^RRULE:/i, '').split(';').filter(Boolean)) {
        const [name, value = ''] = part.split('=');
        const k = name.toUpperCase();
        const v = value.toUpperCase();
        if (k === 'FREQ') {
            freq = v;
            if (!FREQS.includes(v)) unsupported.push(`FREQ=${v}`);
        } else if (k === 'INTERVAL') rule.interval = ints(v, 1, Number.MAX_SAFE_INTEGER)[0];
        else if (k === 'COUNT') rule.count = ints(v, 1, Number.MAX_SAFE_INTEGER)[0];
        else if (k === 'UNTIL') { if (RRULE_UNTIL.test(v)) rule.until = v; else valid = false; }
        else if (k === 'BYDAY') {
            for (const d of v.split(',')) {
                const m = BYDAY.exec(d);
                const n = m?.[1] ? Number(m[1]) : null;
                if (!m || n === 0 || (n !== null && Math.abs(n) > 53)) { valid = false; continue; }
                rule.byDay.push({ day: RRULE_WEEKDAYS.indexOf(m[2]), n });
            }
        } else if (k === 'BYMONTHDAY') rule.byMonthDay = ints(v, -31, 31);
        else if (k === 'BYMONTH') rule.byMonth = ints(v, 1, 12);
        else if (k === 'WKST') { const i = RRULE_WEEKDAYS.indexOf(v); if (i >= 0) rule.wkst = i; else valid = false; }
        else if (UNSUPPORTED.has(k)) unsupported.push(k);
        else valid = false;
    }
    if (freq === null || !valid || !FREQS.includes(freq)) return { rule: null, unsupported };
    rule.freq = freq as Freq;
    return { rule, unsupported };
}
