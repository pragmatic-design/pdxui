import { describe, expect, it } from 'vitest';
import { encodeQr, qrPath } from '../../src/qr-code/encode';

describe('QR Model 2', () => {
    // Independent ZXing-C++ matrices, data_mask 0..7, no border. Compare all
    // modules, including format, version information and error correction.
    it.each([
        ['Q', 'HELLO WORLD', [1118257212, 3527170056, 3162640192, 3510696562, 754307664, 1204786272, 1029534556, 3590992066]],
        ['L', '0011234567899876543210', [1836250364, 981553554, 324282180, 926368880, 1586558656, 3550335466, 1072137912, 4008703944]],
        ['M', 'https://example.org/notes?id=25', [2798895764, 3647894972, 1526703529, 3645380966, 912790609, 2979461329, 3383270612, 4158943792]],
        ['H', 'x'.repeat(130), [1267629536, 2683887589, 3473371402, 1192499378, 3879083510, 492693159, 292316148, 4202627292]],
    ] as const)('matches a reference symbol at level %s', (level, text, stamps) => {
        const qr = encodeQr(text, level)!;
        expect(qr.modules.length).toBe(qr.width ** 2);
        expect(qr.modules.reduce((n, bit) => (n * 31 + bit) >>> 0, 0)).toBe(stamps[qr.mask]);
        const path = qrPath(qr);
        const raster = new Uint8Array(qr.modules.length);
        for (const [, x, y, length] of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
            const start = +x + +y * qr.width;
            raster.fill(1, start, start + +length);
        }
        expect(raster).toEqual(qr.modules);
    });

    it.each([
        ['L', '1', 41, 7089], ['L', 'A', 25, 4296], ['L', 'x', 17, 2953],
        ['M', 'x', 14, 2331], ['Q', 'x', 11, 1663], ['H', 'x', 7, 1273],
    ] as const)('respects %s capacity in the mode for %s', (level, c, small, large) => {
        expect(encodeQr(c.repeat(small), level)?.width).toBe(21);
        expect(encodeQr(c.repeat(small + 1), level)?.width).toBe(25);
        expect(encodeQr(c.repeat(large), level)?.width).toBe(177);
        expect(encodeQr(c.repeat(large + 1), level)).toBeNull();
    });

    it('counts UTF-8 bytes plus the ECI segment and never replaces an unpaired surrogate', () => {
        expect(encodeQr('🚀'.repeat(3) + 'x', 'M')?.width).toBe(21);
        expect(encodeQr('🚀'.repeat(3) + 'xx', 'M')?.width).toBe(25);
        expect(encodeQr('a\ud800b', 'L')).toBeNull();
    });

    it('rejects invalid input and unsupported correction levels', () => {
        for (const value of ['', undefined, 0, {}, 'Z'.repeat(50_000)]) expect(encodeQr(value, 'M')).toBeNull();
        for (const level of ['q', 'Z', '', 'LM']) expect(encodeQr('ok', level)).toBeNull();
    });
});
