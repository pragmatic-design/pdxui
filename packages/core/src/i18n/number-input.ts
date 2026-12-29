import { locale } from './locale';

/** A numeric text field using the locale's digits and grouping pattern. */
export interface NumberInputFormat {
    readonly decimal: string;
    readonly group: string;
    isDigit(key: string): boolean;
    format(value: number): string;
    /** Return null for an empty, malformed or non-finite value. A percent is read in display units. */
    parse(text: string): number | null;
}

const cache = new Map<string, NumberInputFormat>();
const stripMarks = (s: string) => s.replace(/[\u061c\u200e\u200f]/g, '').replace(/[\u00a0\u202f]/g, ' ');

function affixes(parts: Intl.NumberFormatPart[]) {
    const first = parts.findIndex(p => p.type === 'integer');
    let last = parts.length - 1;
    while (last > first && parts[last].type !== 'fraction' && parts[last].type !== 'integer') last--;
    const join = (list: Intl.NumberFormatPart[]) => stripMarks(list.map(p => p.value).join(''));
    return [join(parts.slice(0, first)), join(parts.slice(last + 1))];
}

/**
 * Read and write decimal, currency or percent input in a particular locale.
 * Accepts plain numbers or the configured display affixes. The parser accepts
 * ASCII digits as well as native digits, but never guesses a separator from
 * another locale. Compact and exponential notations are for display only.
 */
export function numberInputFormat(language = locale(), options?: Intl.NumberFormatOptions): NumberInputFormat {
    const key = options ? language + ':' + JSON.stringify(options) : language;
    const cached = cache.get(key);
    if (cached) return cached;
    const display = new Intl.NumberFormat(language, options);
    const percent = options?.style === 'percent';
    // Accounting and percent patterns can group differently from plain decimals.
    // Keep the ten integer digits in descending order even after percent scaling.
    const probe = new Intl.NumberFormat(language, {
        numberingSystem: options?.numberingSystem,
        style: options?.style, currency: options?.currency, currencySign: options?.currencySign,
        currencyDisplay: options?.currencyDisplay, unit: options?.unit, unitDisplay: options?.unitDisplay,
        minimumFractionDigits: 1, maximumFractionDigits: 1,
    }).formatToParts(percent ? 98765432.105 : 9876543210.5);
    const decimal = probe.find(p => p.type === 'decimal')!.value;
    const group = probe.find(p => p.type === 'group')?.value ?? '';
    const separator = stripMarks(group);
    const chunks = probe.filter(p => p.type === 'integer').map(p => Array.from(p.value));
    const digits = new Map(chunks.flat().map((d, i) => [d, String(9 - i)]));
    const last = chunks[chunks.length - 1].length;
    const middle = chunks[chunks.length - 2]?.length ?? last;
    const positive = affixes(display.formatToParts(1234.5));
    const negative = affixes(display.formatToParts(-1234.5));
    const field: NumberInputFormat = Object.freeze({
        decimal, group,
        format: display.format,
        isDigit: (key: string) => /^[0-9]$/.test(key) || digits.has(key),
        parse(text: string) {
            let value = stripMarks(text).trim();
            let sign = 1;
            for (const [prefix, suffix] of [negative, positive]) {
                if ((!prefix && !suffix) || !value.startsWith(prefix) || !value.endsWith(suffix)) continue;
                if (prefix !== positive[0] || suffix !== positive[1]) sign = -1;
                value = value.slice(prefix.length, value.length - suffix.length).trim();
                break;
            }
            if (/^[+\-\u2212]/.test(value)) {
                if (sign < 0) return null;
                sign = value[0] === '+' ? 1 : -1;
                value = value.slice(1);
            }
            let raw = '', fraction = false, size = 0, grouped = false;
            for (const c of value) {
                if (c === decimal && !fraction) {
                    if (grouped && size !== last) return null;
                    fraction = true;
                    raw += '.';
                } else if (c === separator && !fraction) {
                    if (!size || (grouped ? size !== middle : size > middle)) return null;
                    grouped = true;
                    size = 0;
                } else {
                    const d = c >= '0' && c <= '9' ? c : digits.get(c);
                    if (d === undefined) return null;
                    raw += d;
                    size++;
                }
            }
            if (!raw || (grouped && !fraction && size !== last)) return null;
            const n = Number(percent ? raw + 'e-2' : raw);
            return Number.isFinite(n) ? sign * n : null;
        },
    });
    if (cache.size >= 32) cache.delete(cache.keys().next().value!);
    cache.set(key, field);
    return field;
}
