import { describe, it, expect } from 'vitest';
import { numberInputFormat } from '../src/i18n';

describe('numberInputFormat', () => {
    it.each(['ar-EG', 'fa-IR', 'bn-BD', 'hi-IN', 'fr-FR', 'de-CH', 'it-IT', 'en-US', 'en-US-u-nu-mathbold'])(
        'preserves grouped numbers, currency and signs for %s', locale => {
            for (const currency of ['', 'EUR']) {
                const options = currency ? { style: 'currency', currency } as const : {};
                const field = numberInputFormat(locale, options);
                expect(numberInputFormat(locale, options)).toBe(field);
                for (const value of [-12345678.91, 0, 1, 25.25]) {
                    const display = new Intl.NumberFormat(locale, options).format(value);
                    expect(field.format(value)).toBe(display);
                    expect(field.parse(display), display).toBe(value);
                }
                expect(field.parse('28' + field.decimal + '5')).toBe(28.5);
            }
        });

    it('recognises only complete amounts, allowing a trailing decimal while typing', () => {
        const field = numberInputFormat('en-US');
        for (const text of ['-', '', ' ', '.', '1.2.3', '1e3', '--1', '1-2', '1x2', '1,23', '1234,567', '2.3,4', '9'.repeat(320)]) {
            expect(field.parse(text), text).toBeNull();
        }
        expect(field.parse('2.')).toBe(2);
        expect(field.parse('-.5')).toBe(-0.5);
        expect(field.parse('−1,234.50')).toBe(-1234.5);
        expect(numberInputFormat('fr-FR').parse('1 234,50')).toBe(1234.5);
        expect(numberInputFormat('en-IN').parse('1,23,456.78')).toBe(123456.78);
        expect(numberInputFormat('en-IN').parse('123,456.78')).toBeNull();
    });

    it('uses the configured currency and recognises accounting notation', () => {
        const field = numberInputFormat('en-US', { style: 'currency', currency: 'USD', currencySign: 'accounting' });
        expect(field.parse('($123.45)')).toBe(-123.45);
        expect(field.parse('-123.45')).toBe(-123.45);
        expect(field.parse('€123.45')).toBeNull();
    });

    it('reads percentages in display units, with or without the sign', () => {
        const field = numberInputFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 });
        expect(field.parse(field.format(-0.1234))).toBe(-0.1234);
        expect(field.parse('12,34')).toBe(0.1234);
    });

    it('learns grouping from the chosen style even when plain numbers group differently', () => {
        const accounting = numberInputFormat('en-IN', { style: 'currency', currency: 'USD', currencySign: 'accounting' });
        const percent = numberInputFormat('bn-BD', { style: 'percent', maximumFractionDigits: 2 });
        for (const field of [accounting, percent]) {
            expect(field.parse(field.format(-1234567.89))).toBe(-1234567.89);
        }
    });
});
