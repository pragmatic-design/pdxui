import { getDaysInMonth, toISO } from '../calendar/calendar-engine';
import { locale } from './locale';

/** A civil date has no time or offset. Storage uses Gregorian YYYY-MM-DD. */
export interface DateInputFormat {
    /** Print an ISO date in the locale's numeric order, or an empty string for invalid input. */
    format(iso: string): string;
    /** Accept the displayed pattern or ISO, returning null for incomplete or impossible dates. */
    parse(text: string): string | null;
}

const cache = new Map<string, DateInputFormat>();
const bidi = /[\u200e\u200f\u061c]/g;
const iso = /^(?<year>\d{4})-(?<month>\d{1,2})-(?<day>\d{1,2})$/;

function valid(match: RegExpExecArray | null) {
    if (!match?.groups) return null;
    const { year, month, day } = match.groups;
    const y = Number(year), m = Number(month), d = Number(day);
    return y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= getDaysInMonth(y, m)
        ? { year: y, month: m, day: d } : null;
}

/**
 * Get a reusable numeric date parser and formatter for the given locale.
 * The editable pattern uses Latin digits and a four-digit Gregorian year even
 * where the display calendar differs. Use createFormatter for instants.
 */
export function dateInputFormat(language = locale()): DateInputFormat {
    const cached = cache.get(language);
    if (cached) return cached;
    // Learn the separators once. Rendering the fields directly also avoids Date's
    // implicit 1900 offset for years 1–99 and local time zone discontinuities.
    const parts = new Intl.DateTimeFormat(language || undefined, {
        calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC',
        year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(Date.UTC(2024, 11, 31));
    const tokens = parts.map(p => p.type === 'literal' ? p.value.replace(bidi, '') : p.type);
    const pattern = new RegExp('^' + tokens.map(token => {
        if (token === 'year') return '(?<year>\\d{4})';
        if (token === 'month' || token === 'day') return '(?<' + token + '>\\d{1,2})';
        const literal = token.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return literal ? '\\s*' + literal + '\\s*' : '\\s+';
    }).join('') + '$');
    const field: DateInputFormat = Object.freeze({
        format(value: string) {
            const date = valid(iso.exec(value));
            if (!date) return '';
            let result = '';
            for (const token of tokens) {
                result += token === 'year' || token === 'month' || token === 'day'
                    ? String(date[token]).padStart(token === 'year' ? 4 : 2, '0') : token;
            }
            return result;
        },
        parse(value: string) {
            const text = value.replace(bidi, '').trim();
            const date = valid(iso.exec(text) ?? pattern.exec(text));
            return date && toISO(date);
        },
    });
    if (cache.size >= 32) cache.delete(cache.keys().next().value!);
    cache.set(language, field);
    return field;
}
