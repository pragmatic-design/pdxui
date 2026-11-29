// The mask engine of pdx-masked-input: the presets, formatting and stripping, and the checks of the
// presets whose format defines one (a date, a time, an IBAN, a codice fiscale, a partita IVA). Pure
// functions of the mask, the text and the locale, beside the component so that they are made once
// per page, not at every mount.

/**
 * Country calling codes of one and two digits (ITU-T E.164); every other code has three. The codes
 * are prefix-free, so the first digits typed say how long the code is: the mask engine has no
 * optional slot, and does not need one for this.
 */
const CC_ONE = new Set(['1', '7']);
const CC_TWO = new Set([
    '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49',
    '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66',
    '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
]);

/** How many digits of `digits` are the country code: 1 to 3, read from the prefix. */
function countryCodeLength(digits: string): number {
    if (CC_ONE.has(digits.slice(0, 1))) return 1;
    if (digits.length < 2 || CC_TWO.has(digits.slice(0, 2))) return 2;
    return 3;
}

/**
 * The length of an IBAN by its country, where it is known (the SWIFT IBAN registry); any other
 * country takes the standard's maximum, 34.
 */
const IBAN_LENGTHS: Record<string, number> = {
    AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18,
    FR: 27, GB: 22, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21,
    MC: 27, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, SM: 27,
};

/** An IBAN's pattern for `text`: two letters, two check digits, then its BBAN in groups of four. */
function ibanPattern(text: string): string {
    const length = IBAN_LENGTHS[text.slice(0, 2)] ?? 34;
    let pattern = 'AA##';
    for (let i = 4; i < length; i++) pattern += (i % 4 === 0 ? ' ' : '') + '*';
    return pattern;
}

/** The order of day, month and year in `locale`, and the separator between them. */
export function dateOrder(locale: string): { order: ('day' | 'month' | 'year')[]; sep: string } {
    const parts = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
        .formatToParts(new Date(2026, 10, 5));
    const order = parts.filter((p) => p.type === 'day' || p.type === 'month' || p.type === 'year')
        .map((p) => p.type as 'day' | 'month' | 'year');
    const literal = parts.find((p) => p.type === 'literal')?.value.trim();
    return { order: order.length === 3 ? order : ['month', 'day', 'year'], sep: literal || '/' };
}

/** The `date` pattern of `locale`: two digits for the day and the month, four for the year. */
function datePattern(locale: string): string {
    const { order, sep } = dateOrder(locale);
    return order.map((p) => (p === 'year' ? '####' : '##')).join(sep);
}

interface Preset {
    /** The pattern, or the pattern chosen from the text typed so far and the locale. */
    pattern: string | ((text: string, locale: string) => string);
    /** Letters are upper-cased, and only letters and digits are kept: what an IBAN or a tax code holds. */
    code?: boolean;
}

/**
 * Built-in masks. `phone-intl` is not a fixed `+## (###) ###-####`: that makes every country code
 * two digits, and a +1 number typed as 15551234567 would become "+15 (551) 234-567". `date` follows
 * the locale (#1512); `date-us` is the month-first pattern it had.
 */
const PRESETS: Record<string, Preset> = {
    phone: { pattern: '(###) ###-####' },
    'phone-intl': { pattern: (text) => '+' + '#'.repeat(countryCodeLength(text.replace(/\D/g, ''))) + ' (###) ###-####' },
    'phone-e164': { pattern: '+###############' },
    card: { pattern: '#### #### #### ####' },
    date: { pattern: (_text, locale) => datePattern(locale) },
    'date-us': { pattern: '##/##/####' },
    time: { pattern: '##:##' },
    ssn: { pattern: '###-##-####' },
    zip: { pattern: '#####' },
    'zip-ext': { pattern: '#####-####' },
    iban: { pattern: (text) => ibanPattern(text), code: true },
    'it-cf': { pattern: '****************', code: true },
    'it-vat': { pattern: '###########' },
    'eu-vat': { pattern: 'AA************', code: true },
};

/** Whether `mask` names a preset. */
export function isPreset(mask: string): boolean {
    return Object.prototype.hasOwnProperty.call(PRESETS, mask);
}

/** `text` as a preset reads it: a code's letters and digits only, upper-cased. */
function normalise(mask: string, text: string): string {
    return isPreset(mask) && PRESETS[mask].code ? text.replace(/[^A-Za-z0-9]/g, '').toUpperCase() : text;
}

/** The pattern for `text`: a preset chosen from it and the locale, or the mask as written. */
export function patternFor(mask: string, text = '', locale = 'en-US'): string {
    if (!isPreset(mask)) return mask;
    const { pattern } = PRESETS[mask];
    return typeof pattern === 'function' ? pattern(normalise(mask, text), locale) : pattern;
}

/** `raw` formatted to the pattern: # = digit, A = letter, * = any, every other character a literal. */
export function applyMask(mask: string, raw: string, locale = 'en-US'): string {
    raw = normalise(mask, raw);
    const pattern = patternFor(mask, raw, locale);
    if (!pattern) return raw;
    let result = '';
    let rawIdx = 0;
    for (let i = 0; i < pattern.length && rawIdx < raw.length; i++) {
        const mc = pattern[i];
        if (mc === '#') {
            // Digit
            while (rawIdx < raw.length && !/\d/.test(raw[rawIdx])) rawIdx++;
            if (rawIdx < raw.length) result += raw[rawIdx++];
            else break;
        } else if (mc === 'A') {
            // Letter
            while (rawIdx < raw.length && !/[a-zA-Z]/.test(raw[rawIdx])) rawIdx++;
            if (rawIdx < raw.length) result += raw[rawIdx++];
            else break;
        } else if (mc === '*') {
            // Any
            result += raw[rawIdx++];
        } else {
            // Literal mask char — insert it
            result += mc;
        }
    }
    return result;
}

/** The characters of `formatted` that fill a slot of the pattern: the value without the literals. */
export function stripMask(mask: string, formatted: string, locale = 'en-US'): string {
    const pattern = patternFor(mask, formatted, locale);
    if (!pattern) return formatted;
    let raw = '';
    for (let i = 0; i < formatted.length; i++) {
        const mc = i < pattern.length ? pattern[i] : null;
        if (mc === '#' || mc === 'A' || mc === '*') {
            raw += formatted[i];
        }
    }
    return raw;
}

/** The slots of `mask`'s pattern for `raw`: how many characters make it complete. */
function slots(mask: string, raw: string, locale: string): number {
    return (patternFor(mask, raw, locale).match(/[#A*]/g) ?? []).length;
}

/** A complete date's day, month and year, read in the locale's order (`date-us`: month first). */
function dateParts(mask: string, digits: string, locale: string): { day: number; month: number; year: number } | null {
    if (digits.length !== 8) return null;
    const order = mask === 'date-us' ? ['month', 'day', 'year'] : dateOrder(locale).order;
    const out: Record<string, number> = {};
    let at = 0;
    for (const p of order) {
        const len = p === 'year' ? 4 : 2;
        out[p] = Number(digits.slice(at, at + len));
        at += len;
    }
    return { day: out.day, month: out.month, year: out.year };
}

/**
 * The value the `date` preset gives a form: ISO `YYYY-MM-DD` once the date is complete, whatever the
 * display's order (#1512); '' before, and '' for a date that does not exist, as a native date
 * input's value is. Other masks give their unmasked characters.
 */
export function maskValue(mask: string, raw: string, locale: string): string {
    if (mask !== 'date') return raw;
    const d = dateParts(mask, raw, locale);
    if (!d || outOfRange(mask, raw, locale)) return '';
    const two = (n: number) => String(n).padStart(2, '0');
    return `${String(d.year).padStart(4, '0')}-${two(d.month)}-${two(d.day)}`;
}

/** The characters the `date` preset shows for an ISO `value`, in the locale's order; any other value as given. */
export function maskInput(mask: string, value: string, locale: string): string {
    const iso = mask === 'date' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
    if (!iso) return value;
    const [, year, month, day] = iso;
    return dateOrder(locale).order.map((p) => (p === 'year' ? year : p === 'month' ? month : day)).join('');
}

/** The ISO 7064 mod-97 check of an IBAN: its first four characters moved to the end, letters as numbers. */
function ibanValid(iban: string): boolean {
    const moved = iban.slice(4) + iban.slice(0, 4);
    let rest = 0;
    for (const c of moved) {
        const n = /\d/.test(c) ? c : String(c.charCodeAt(0) - 55);
        for (const d of n) rest = (rest * 10 + Number(d)) % 97;
    }
    return rest === 1;
}

/** The odd-position values of the codice fiscale's check character (DM 23/12/1976). */
const CF_ODD: Record<string, number> = {
    0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21,
    A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18,
    N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

/** The codice fiscale's check character: the sum of its first fifteen, odd and even positions apart. */
function cfValid(cf: string): boolean {
    if (!/^[A-Z0-9]{16}$/.test(cf)) return false;
    let sum = 0;
    for (let i = 0; i < 15; i++) {
        const c = cf[i];
        sum += i % 2 === 0 ? CF_ODD[c] : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65;
    }
    return cf[15] === String.fromCharCode(65 + (sum % 26));
}

/** The partita IVA's check digit (Luhn): the eleventh digit closes the sum of the first ten. */
function itVatValid(vat: string): boolean {
    if (!/^\d{11}$/.test(vat)) return false;
    let sum = 0;
    for (let i = 0; i < 10; i++) {
        let d = Number(vat[i]);
        if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
    }
    return (10 - (sum % 10)) % 10 === Number(vat[10]);
}

/**
 * A complete value the format says is wrong: a date or a time out of range (month 13, 30 February,
 * hour 24), an IBAN whose check digits fail, a codice fiscale or a partita IVA whose check character
 * fails. A mask formats and does not judge, so the characters are kept as typed; the field says it
 * is invalid instead. An incomplete value, or any other mask, is not judged.
 */
export function outOfRange(mask: string, raw: string, locale = 'en-US'): boolean {
    if (mask === 'date' || mask === 'date-us') {
        const d = dateParts(mask, raw, locale);
        if (!d) return false;
        if (d.month < 1 || d.month > 12 || d.day < 1) return true;
        // Day 0 of the next month is the last day of this one.
        return d.day > new Date(Date.UTC(d.year, d.month, 0)).getUTCDate();
    }
    if (mask === 'time' && raw.length === 4) {
        return Number(raw.slice(0, 2)) > 23 || Number(raw.slice(2)) > 59;
    }
    if (mask === 'iban') return raw.length === slots(mask, raw, locale) && !ibanValid(raw);
    if (mask === 'it-cf') return raw.length === 16 && !cfValid(raw);
    if (mask === 'it-vat') return raw.length === 11 && !itVatValid(raw);
    return false;
}
