// Where a query occurs in a text (#1680): the matcher pdx-highlight and pdx-autocomplete share.
// Pure, and case- and accent-insensitive by the locale's collation — Intl.Collator with sensitivity
// `base` — so "cafe" finds "Café"; `toLowerCase` left them apart.

/** How a text is searched. */
export interface MatchOptions {
    /** Every occurrence (the default), or only the first. */
    matchAll?: boolean;
    /** Ignore case (the default); accents are ignored either way. */
    ignoreCase?: boolean;
    /** The locale whose collation folds the letters; empty, the runtime's. */
    locale?: string;
}

/** A matched range of the text: [start, end), in UTF-16 units of the text as given. */
export type MatchRange = [number, number];

/** A piece of the text, matched or not; the pieces join back to the text. */
export interface TextPart {
    text: string;
    match: boolean;
}

const collators = new Map<string, Intl.Collator>();

/** One collator per locale and sensitivity, kept: a list highlights every row on each keystroke. */
function collatorFor(locale: string | undefined, ignoreCase: boolean): Intl.Collator {
    const sensitivity = ignoreCase ? 'base' : 'case';
    const key = `${locale ?? ''}|${sensitivity}`;
    let c = collators.get(key);
    if (!c) {
        c = new Intl.Collator(locale || undefined, { sensitivity, usage: 'search' });
        collators.set(key, c);
    }
    return c;
}

/**
 * The ranges of `text` that `query` occupies — one term or several — sorted, with overlapping and
 * touching ranges merged into one. A blank term matches nothing. The text and the terms are compared
 * in NFC, a window of the term's length at each position, so a range is in the text's own units.
 */
export function matchRanges(text: string, query: string | readonly string[], options: MatchOptions = {}): MatchRange[] {
    const { matchAll = true, ignoreCase = true, locale } = options;
    const source = text.normalize('NFC');
    const terms = (typeof query === 'string' ? [query] : query)
        .map((t) => t.trim().normalize('NFC'))
        .filter((t) => t.length > 0);
    if (terms.length === 0 || source.length === 0) return [];
    const collator = collatorFor(locale, ignoreCase);
    const found: MatchRange[] = [];
    for (const term of terms) {
        const n = term.length;
        for (let i = 0; i + n <= source.length; i++) {
            if (collator.compare(source.slice(i, i + n), term) !== 0) continue;
            found.push([i, i + n]);
            if (!matchAll) break;
            i += n - 1;
        }
    }
    found.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged: MatchRange[] = [];
    for (const r of found) {
        const last = merged[merged.length - 1];
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else merged.push([r[0], r[1]]);
    }
    return matchAll ? merged : merged.slice(0, 1);
}

/** `text` split into plain and matched parts, for a template to wrap the matched ones in `<mark>`. */
export function highlightParts(text: string, query: string | readonly string[], options: MatchOptions = {}): TextPart[] {
    const source = text.normalize('NFC');
    const ranges = matchRanges(source, query, options);
    const parts: TextPart[] = [];
    let at = 0;
    for (const [start, end] of ranges) {
        if (start > at) parts.push({ text: source.slice(at, start), match: false });
        parts.push({ text: source.slice(start, end), match: true });
        at = end;
    }
    if (at < source.length || parts.length === 0) parts.push({ text: source.slice(at), match: false });
    return parts;
}

/** Whether `query` occurs in `text` at all: a filter's test, with the same folding as the highlight. */
export function textMatches(text: string, query: string | readonly string[], options: MatchOptions = {}): boolean {
    return matchRanges(text, query, { ...options, matchAll: false }).length > 0;
}

/** Prepare one search term per query. Only displayed labels need full highlight ranges. */
export function prepareTextMatch(query: string, locale?: string): (label: string) => boolean {
    const term = query.trim().normalize('NFC');
    const n = term.length;
    const compare = collatorFor(locale, true).compare;
    return label => {
        if (!n) return false;
        const text = label.normalize('NFC');
        if (text.includes(term)) return true;
        for (let i = 0; i + n <= text.length; i++) {
            if (compare(text.slice(i, i + n), term) === 0) return true;
        }
        return false;
    };
}
