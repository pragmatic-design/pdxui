import { describe, expect, it } from 'vitest';
import { barcode } from '../../src/barcode/encode';

describe('linear labels', () => {
    it.each([
        ['ean13', '400638133393', '4006381333931', 113, 11],
        ['ean8', '9638507', '96385074', 81, 7],
        ['upca', '03600029145', '036000291452', 113, 9],
        ['ean13', '000000000000', '0000000000000', 113, 11],
    ] as const)('checks %s and keeps the quiet zones for %s', (format, body, value, width, left) => {
        const label = barcode(body, format)!;
        expect(label.value).toBe(value);
        expect(label.width).toBe(width);
        expect(label.path.startsWith('M' + left + ' ')).toBe(true);
        expect(barcode(value, format)).toEqual(label);
        expect(barcode(body + (+value.at(-1)! + 1) % 10, format)).toBeNull();
        expect(barcode(body + '00', format)).toBeNull();
        expect(barcode(' ' + body.slice(1), format)).toBeNull();
        expect(barcode(body.slice(1), format)).toBeNull();
    });

    it('produces the canonical start, symbol, checksum and stop for Code 128 B', () => {
        const label = barcode('A', 'code128')!;
        // Start B (104), A (33), (104 + 33) mod 103 = 34, Stop (106).
        const widths = [...label.path.matchAll(/M(\d+) \d+h(\d+)/g)];
        expect(widths.map(([, x, w]) => [Number(x), Number(w)])).toEqual([
            [10, 2], [13, 1], [16, 1], [21, 1], [23, 1], [27, 2],
            [32, 1], [36, 1], [38, 2], [43, 2], [48, 3], [52, 1], [54, 2],
        ]);
        expect(label.width).toBe(66);
    });

    it.each([['123456', 3], ['12345', 4], ['SKU-123456-A', 11], ['X1234', 4], ['0', 1]])(
        'packs digit pairs without altering %s', (text, words) => {
            const label = barcode(text, 'code128')!;
            expect(label.value).toBe(text);
            expect(label.width).toBe(20 + (words + 2) * 11 + 13);
        },
    );

    it('rejects invalid values and unsupported formats without truncating or silently reinterpreting them', () => {
        for (const value of ['', 'a\n', 'x\x7f', 'élève', '🚚', 'A'.repeat(129)]) expect(barcode(value, 'code128')).toBeNull();
        expect(barcode('A'.repeat(128), 'code128')).not.toBeNull();
        expect(barcode('1234', 'other')).toBeNull();
        expect(barcode(null, 'code128')).toBeNull();
        expect(barcode(123, 'code128')).toBeNull();
    });
});
