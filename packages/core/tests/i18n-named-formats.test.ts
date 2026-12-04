// Named number and date formats (#1619): an app names its formats once — in initI18n, or with
// defineFormats when it formats without translating — and $n / $d take the name where they took
// Intl options. An unknown name is said once in development (PDX_UNKNOWN_FORMAT) and formats with
// the defaults.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { computed } from '../src/reactivity/signal';
import { initI18n, setLocale, resetI18n } from '../src/i18n/locale';
import { $n, $d, clearFormatCache } from '../src/i18n/format';
import { defineFormats, numberFormatOptions, dateFormatOptions } from '../src/i18n/named-formats';

// Intl separates a currency from its amount with a no-break space: compare the visible text.
const plain = (s: string): string => s.replace(/[  ]/g, ' ');

beforeEach(() => {
    resetI18n();
    clearFormatCache();
    localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

describe('named formats from initI18n', () => {
    it('$n formats with a named number format, in the active locale', () => {
        initI18n({ locales: ['en', 'it'], default: 'it', detect: false,
            numberFormats: { money: { style: 'currency', currency: 'EUR' } } });
        expect(plain($n(1234.5, 'money'))).toBe('1234,50 €');
        setLocale('en');
        expect(plain($n(1234.5, 'money'))).toBe('€1,234.50');
    });

    it('a locale switch formats a named format again', () => {
        initI18n({ locales: ['en', 'it'], default: 'en', detect: false,
            numberFormats: { money: { style: 'currency', currency: 'EUR' } } });
        const shown = computed(() => plain($n(1234.5, 'money')));
        expect(shown()).toBe('€1,234.50');
        setLocale('it');
        expect(shown()).toBe('1234,50 €');
    });

    it('$d formats with a named date format', () => {
        initI18n({ locales: ['en'], default: 'en', detect: false,
            dateFormats: { day: { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' } } });
        expect($d('2026-03-29T12:00:00Z', 'day')).toBe('March 29, 2026');
    });

    it('options still work as before', () => {
        initI18n({ locales: ['en'], default: 'en', detect: false });
        expect($n(0.75, { style: 'percent' })).toBe('75%');
    });
});

describe('an unknown name', () => {
    it('is said once in development, and formats with the defaults', () => {
        initI18n({ locales: ['en'], default: 'en', detect: false, numberFormats: {} });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect($n(1234.5, 'mony')).toBe('1,234.5');
        expect($n(1234.5, 'mony')).toBe('1,234.5');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0][0])).toMatch(/PDX_UNKNOWN_FORMAT/);
        expect(String(warn.mock.calls[0][0])).toMatch(/'mony'/);
    });

    it('a date name unknown as a date is said, even when a number format has it', () => {
        defineFormats({ numberFormats: { money: { style: 'currency', currency: 'EUR' } } });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(dateFormatOptions('money')).toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(1);
    });
});

describe('defineFormats, for an app that formats without translating', () => {
    it('registers formats without choosing a locale', () => {
        defineFormats({ numberFormats: { money: { style: 'currency', currency: 'USD' } } });
        expect(numberFormatOptions('money')).toEqual({ style: 'currency', currency: 'USD' });
    });

    it('adds to what is registered; a name given again is replaced', () => {
        defineFormats({ numberFormats: { a: { style: 'percent' } } });
        defineFormats({ numberFormats: { b: { maximumFractionDigits: 0 } } });
        defineFormats({ numberFormats: { a: { minimumFractionDigits: 1 } } });
        expect(numberFormatOptions('a')).toEqual({ minimumFractionDigits: 1 });
        expect(numberFormatOptions('b')).toEqual({ maximumFractionDigits: 0 });
    });

    it('resetI18n forgets them', () => {
        defineFormats({ numberFormats: { money: { style: 'currency', currency: 'USD' } } });
        resetI18n();
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(numberFormatOptions('money')).toBeUndefined();
    });
});
