import { describe, expect, it } from 'vitest';
import { insertStop, parseGradient, reverseStops, serializeGradient } from '../../src/color-gradient/gradient';

const sample = 'linear-gradient(91deg, #2299339c 6%, #113355 100%)';

describe('the linear gradient model', () => {
    it('round trips the angle, stop positions and alpha bytes without loss', () => {
        const state = parseGradient(sample)!;
        expect(state).toEqual({ angle: 91, stops: [{ at: 6, color: '#229933', alpha: 156 }, { at: 100, color: '#113355', alpha: 255 }] });
        expect(serializeGradient(state)).toBe(sample);
        for (let alpha = 0; alpha < 256; alpha++) {
            state.stops[0].alpha = alpha;
            expect(parseGradient(serializeGradient(state))).toEqual(state);
        }
    });

    it('expands shorthand, allows hard transitions and normalizes negative angles', () => {
        const input = 'linear-gradient(-45.5deg, #0000 0%, #A4F 37.25%, #abcD 37.25%, #000 100%)';
        expect(serializeGradient(parseGradient(input)!)).toBe(
            'linear-gradient(314.5deg, #00000000 0%, #aa44ff 37.25%, #aabbccdd 37.25%, #000000 100%)');
    });

    it.each([
        '', 'linear-gradient(45deg, #000 0%)', 'linear-gradient(45deg, #000 70%, #fff 60%)',
        'linear-gradient(45deg, #000 -1%, #fff 100%)', 'linear-gradient(45deg, #000 0%, #fff 101%)',
        'linear-gradient(0deg, #12345 0%, #000 99%)', 'linear-gradient(0deg, #fff 0%, url(x) 99%)',
        sample + ';background:red', 'linear-gradient(0deg, ' + '#fff 0%, '.repeat(16) + '#000 100%)',
    ])('rejects invalid or unsupported input %s', value => {
        expect(parseGradient(value)).toBeNull();
    });

    it('adds a midpoint without a dark fringe and preserves coincident stops', () => {
        const state = parseGradient('linear-gradient(45deg, #0000 0%, #fff 100%)')!;
        const inserted = insertStop(state, 50)!;
        expect(inserted.index).toBe(1);
        expect(inserted.stops[1]).toEqual({ at: 50, color: '#ffffff', alpha: 128 });
        expect(state.stops).toHaveLength(2);
        expect(insertStop(inserted, 50)!.index).toBe(2);
        expect(insertStop(state, Number.NaN)).toBeNull();
    });

    it('chooses the largest free interval including the ends and enforces a finite stop count', () => {
        const state = parseGradient('linear-gradient(0deg, #f00 80%, #000 85%)')!;
        const next = insertStop(state)!;
        expect(next.index).toBe(0);
        expect(next.stops[0]).toEqual({ at: 40, color: '#ff0000', alpha: 255 });
        for (let i = 0; i < 14; i++) state.stops = insertStop(state)!.stops;
        expect(insertStop(state)).toBeNull();
    });

    it('reverses the order including both sides of a hard edge and is reversible', () => {
        const state = parseGradient('linear-gradient(45deg, #f00 5.2%, #00f 5.2%, #fff 100%)')!;
        const reversed = reverseStops(state.stops);
        expect(reversed.map(stop => [stop.at, stop.color])).toEqual([[0, '#ffffff'], [94.8, '#0000ff'], [94.8, '#ff0000']]);
        expect(reverseStops(reversed)).toEqual(state.stops);
    });
});
