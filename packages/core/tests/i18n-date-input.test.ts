import { describe, expect, it } from 'vitest';
import { dateInputFormat } from '../src/i18n';

describe('dateInputFormat for a Gregorian civil date', () => {
    it.each(['en-US', 'it-IT', 'ja-JP', 'ar-EG', 'de-DE', 'fa-IR', 'th-TH', 'nl-NL', 'fr-CA', 'ko-KR'])(
        'round trips dates without applying the host time zone in %s', locale => {
            const field = dateInputFormat(locale);
            expect(dateInputFormat(locale)).toBe(field);
            const reference = new Intl.DateTimeFormat(locale, {
                calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC',
                day: '2-digit', month: '2-digit', year: 'numeric',
            });
            for (const iso of ['2024-02-29', '2011-12-30', '1994-12-31', '1900-03-01', '0001-01-01', '0099-11-03', '9999-12-31']) {
                const text = field.format(iso);
                if (iso[0] !== '0') expect(text).toBe(reference.format(new Date(iso)).replace(/[\u200e\u200f\u061c]/g, ''));
                expect(field.parse(text)).toBe(iso);
            }
        });

    it('validates input without Date rollover and pads short months and days', () => {
        const field = dateInputFormat('en-US');
        expect(field.parse(' 2/9/2026 ')).toBe('2026-02-09');
        expect(field.parse('2026-2-9')).toBe('2026-02-09');
        expect(field.format('0099-11-03')).toBe('11/03/0099');
        for (const invalid of ['1900-02-29', '0000-01-01', '2020-04-31', '2020-01-00', '2025-01-01T04:00Z', '']) {
            expect(field.format(invalid)).toBe('');
            expect(field.parse(invalid)).toBeNull();
        }
    });
});
