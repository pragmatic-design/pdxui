// A date typed into pdx-date-picker's editable trigger: read in the locale's numeric
// pattern — its day/month/year order and separators, taken from Intl — or as ISO `YYYY-MM-DD`, and
// written back in the same pattern, so what the input shows is what it accepts.

import { dateInputFormat } from '@pdxui/core';

const BIDI = /[\u200e\u200f\u061c]/g;

export function parseTypedDate(text: string, locale: string): string | null {
    return dateInputFormat(locale).parse(text);
}

/** A time of day on the 24-hour clock. */
export interface TypedTime { hours: number; minutes: number; seconds: number }

// Match: a time at the end of the text, after a space (optionally a comma before it) or ISO's `T`:
// `14:30`, `14:30:15`, `2:30 PM`, `2:30 p.m.`. Groups: [1]=hours [2]=minutes [3]=seconds [4]=a|p
const TIME_TAIL = /(?:,?\s+|T)(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AaPp])\.?\s*[Mm]\.?)?$/;

/**
 * A datetime picker's text: the date, as `parseTypedDate` reads it, and the time after it if there
 * is one — 24-hour, or 12-hour with AM/PM, the forms `pdx-time-picker` shows. Null when
 * the date is not a date, or the time is not a time: a time is never dropped for being unreadable.
 */
export function parseTypedDateTime(text: string, locale: string): { date: string; time: TypedTime | null } | null {
    const t = text.replace(BIDI, '').trim();
    const tail = TIME_TAIL.exec(t);
    const date = parseTypedDate(tail ? t.slice(0, tail.index) : t, locale);
    if (!date) return null;
    if (!tail) return { date, time: null };
    let hours = Number(tail[1]);
    const minutes = Number(tail[2]);
    const seconds = tail[3] === undefined ? 0 : Number(tail[3]);
    if (minutes > 59 || seconds > 59) return null;
    if (tail[4]) {
        if (hours < 1 || hours > 12) return null;
        const pm = tail[4].toLowerCase() === 'p';
        hours = hours === 12 ? (pm ? 12 : 0) : (pm ? hours + 12 : hours);
    } else if (hours > 23) {
        return null;
    }
    return { date, time: { hours, minutes, seconds } };
}

/** `iso` in the locale's numeric pattern: what the editable input shows, and reads back. */
export function formatTypedDate(iso: string, locale: string): string {
    return dateInputFormat(locale).format(iso);
}

/** Whether `iso` can be picked: within min/max (ISO, inclusive), and not a disabled date. */
export function dateAllowed(iso: string, rules: { min?: string; max?: string; disabledDates?: ((iso: string) => boolean) | null }): boolean {
    if (rules.min && iso < rules.min) return false;
    if (rules.max && iso > rules.max) return false;
    return !(rules.disabledDates && rules.disabledDates(iso));
}
