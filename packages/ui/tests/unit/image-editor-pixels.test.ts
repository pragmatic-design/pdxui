// The pixel pipeline of pdx-image-editor (#1852), on plain buffers: happy-dom draws nothing, so the
// arithmetic lives outside the canvas, where vitest can read it.

import { describe, it, expect } from 'vitest';
import { adjustMatrix, multiplyMatrix, gammaTable, applyColour, sharpen, boxBlur, pixelate, IDENTITY_MATRIX } from '../../src/image-editor/image-editor-pixels';
import { imageFilterPresets } from '../../src/image-editor/image-editor-filters';

/** A w × h RGBA buffer filled by a seeded generator, so a failure reproduces. */
function noise(w: number, h: number, seed = 7, lo = 0, hi = 255): Uint8ClampedArray {
    const data = new Uint8ClampedArray(w * h * 4);
    let s = seed;
    for (let i = 0; i < data.length; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        data[i] = lo + (s % (hi - lo + 1));
    }
    return data;
}

function solid(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < data.length; i += 4) { data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a; }
    return data;
}

const colour = (adjust: Parameters<typeof adjustMatrix>[0], data: Uint8ClampedArray, gamma = 0) =>
    applyColour(data, adjustMatrix(adjust), gammaTable(gamma));

describe('colour', () => {
    it('leaves every pixel unchanged with no adjustment and no preset', () => {
        const data = noise(16, 16);
        const before = data.slice();
        applyColour(data, adjustMatrix({}), gammaTable(0));
        expect(data).toEqual(before);
    });

    it('gives r = g = b for every pixel at saturation -100', () => {
        const data = noise(16, 16);
        colour({ saturation: -100 }, data);
        for (let i = 0; i < data.length; i += 4) {
            expect(Math.abs(data[i] - data[i + 1])).toBeLessThanOrEqual(1);
            expect(Math.abs(data[i + 1] - data[i + 2])).toBeLessThanOrEqual(1);
        }
    });

    it('raises mid-grey at brightness +100 and lowers it at -100', () => {
        const up = solid(1, 1, 128, 128, 128);
        const down = solid(1, 1, 128, 128, 128);
        colour({ brightness: 100 }, up);
        colour({ brightness: -100 }, down);
        expect(up[0]).toBeGreaterThan(128);
        expect(down[0]).toBeLessThan(128);
    });

    it('composes: A then B equals the product of B and A', () => {
        // Values and matrices that never clip in between, so the only difference is rounding.
        const a = adjustMatrix({ contrast: -30 });
        const b = adjustMatrix({ saturation: -50 });
        const stepwise = noise(16, 16, 3, 32, 223);
        const once = stepwise.slice();
        applyColour(stepwise, a, gammaTable(0));
        applyColour(stepwise, b, gammaTable(0));
        applyColour(once, multiplyMatrix(b, a), gammaTable(0));
        for (let i = 0; i < once.length; i++) expect(Math.abs(once[i] - stepwise[i])).toBeLessThanOrEqual(1);
    });

    it('multiplies by the identity to the same matrix', () => {
        const m = adjustMatrix({ hue: 40, contrast: 20 });
        multiplyMatrix(m, IDENTITY_MATRIX).forEach((v, i) => expect(v).toBeCloseTo(m[i]));
        multiplyMatrix(IDENTITY_MATRIX, m).forEach((v, i) => expect(v).toBeCloseTo(m[i]));
    });

    it('raises red and lowers blue of mid-grey at temperature +100', () => {
        const data = solid(1, 1, 128, 128, 128);
        colour({ temperature: 100 }, data);
        expect(data[0]).toBeGreaterThan(128);
        expect(data[2]).toBeLessThan(128);
    });

    it('raises 128 at gamma +100, and gamma 0 is the identity table', () => {
        const identity = gammaTable(0);
        expect(identity).toHaveLength(256);
        for (let i = 0; i < 256; i++) expect(identity[i]).toBe(i);
        expect(gammaTable(100)[128]).toBeGreaterThan(128);
        expect(gammaTable(-100)[128]).toBeLessThan(128);
    });

    it('turns pure red towards cyan at hue 180', () => {
        const data = solid(1, 1, 255, 0, 0);
        colour({ hue: 180 }, data);
        expect(data[1]).toBeGreaterThan(data[0]);
        expect(data[2]).toBeGreaterThan(data[0]);
    });

    it('raises mid-grey at exposure +100 and flattens it to grey at contrast -100', () => {
        const bright = solid(1, 1, 100, 100, 100);
        colour({ exposure: 100 }, bright);
        expect(bright[0]).toBeGreaterThan(100);
        const flat = noise(4, 4);
        colour({ contrast: -100 }, flat);
        for (let i = 0; i < flat.length; i += 4) expect(Math.abs(flat[i] - 128)).toBeLessThanOrEqual(1);
    });

    it('never touches alpha', () => {
        const data = noise(8, 8);
        const alpha = data.filter((_, i) => i % 4 === 3);
        colour({ brightness: 80, saturation: -60, hue: 90, temperature: -40, exposure: 50 }, data, 70);
        expect(data.filter((_, i) => i % 4 === 3)).toEqual(alpha);
    });
});

describe('convolution', () => {
    it('leaves the buffer unchanged at sharpen 0 and blur 0, and a blur spreads a single white pixel', () => {
        const data = noise(16, 16);
        const before = data.slice();
        sharpen(data, 16, 16, 0);
        boxBlur(data, 16, 16, 0);
        expect(data).toEqual(before);

        const w = 9, h = 9;
        const dot = solid(w, h, 0, 0, 0);
        const centre = (4 * w + 4) * 4;
        dot[centre] = dot[centre + 1] = dot[centre + 2] = 255;
        const total = (d: Uint8ClampedArray) => d.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0);
        const before2 = total(dot);
        boxBlur(dot, w, h, 1);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) {
            expect(dot[((4 + dy) * w + (4 + dx)) * 4]).toBeGreaterThan(0);
        }
        expect(Math.abs(total(dot) - before2) / before2).toBeLessThanOrEqual(0.01);
    });

    it('sharpens an edge: the light side gets lighter, the dark side darker', () => {
        const w = 6, h = 3;
        const data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const v = x < 3 ? 80 : 160;
            const i = (y * w + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
        }
        sharpen(data, w, h, 100);
        expect(data[(1 * w + 2) * 4]).toBeLessThan(80);
        expect(data[(1 * w + 3) * 4]).toBeGreaterThan(160);
        // Flat areas stay flat.
        expect(data[(1 * w + 0) * 4]).toBe(80);
        expect(data[(1 * w + 5) * 4]).toBe(160);
    });
});

describe('pixelate', () => {
    it('pixelates a region into at most ceil(w / block) × ceil(h / block) colours and leaves the pixels outside it unchanged', () => {
        const w = 32, h = 32;
        const data = noise(w, h);
        const before = data.slice();
        const region = { x: 4, y: 6, width: 13, height: 10 };
        const block = 4;
        pixelate(data, w, h, region, block);
        const colours = new Set<string>();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const inside = x >= region.x && x < region.x + region.width && y >= region.y && y < region.y + region.height;
            if (inside) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
            else expect([data[i], data[i + 1], data[i + 2], data[i + 3]]).toEqual([before[i], before[i + 1], before[i + 2], before[i + 3]]);
        }
        expect(colours.size).toBeLessThanOrEqual(Math.ceil(region.width / block) * Math.ceil(region.height / block));
        expect(colours.size).toBeGreaterThan(1);
    });

    it('clips a region that runs off the image', () => {
        const data = noise(8, 8);
        expect(() => pixelate(data, 8, 8, { x: -4, y: 6, width: 20, height: 20 }, 3)).not.toThrow();
    });
});

describe('the filter presets', () => {
    it('has twelve presets with 20 finite numbers each, alpha untouched; mono gives r = g = b, invert maps black to white', () => {
        expect(imageFilterPresets.map(p => p.id)).toEqual(
            ['mono', 'noir', 'sepia', 'warm', 'cool', 'faded', 'vivid', 'pastel', 'matte', 'vintage', 'bright', 'invert']);
        for (const p of imageFilterPresets) {
            expect(p.matrix).toHaveLength(20);
            expect(p.matrix.every(Number.isFinite), p.id).toBe(true);
            const data = noise(4, 4);
            const alpha = data.filter((_, i) => i % 4 === 3);
            applyColour(data, p.matrix, gammaTable(0));
            expect(data.filter((_, i) => i % 4 === 3), p.id).toEqual(alpha);
        }
        const mono = noise(8, 8);
        applyColour(mono, imageFilterPresets.find(p => p.id === 'mono')!.matrix, gammaTable(0));
        for (let i = 0; i < mono.length; i += 4) {
            expect(Math.abs(mono[i] - mono[i + 1])).toBeLessThanOrEqual(1);
            expect(Math.abs(mono[i + 1] - mono[i + 2])).toBeLessThanOrEqual(1);
        }
        const black = solid(1, 1, 0, 0, 0);
        applyColour(black, imageFilterPresets.find(p => p.id === 'invert')!.matrix, gammaTable(0));
        expect([black[0], black[1], black[2]]).toEqual([255, 255, 255]);
    });

    it('labels each preset with a component string key, all different', () => {
        const labels = imageFilterPresets.map(p => p.label);
        expect(new Set(labels).size).toBe(12);
        for (const l of labels) expect(l).toMatch(/^filter[A-Z][a-zA-Z]+$/);
    });

    it('changes the picture: no preset is the identity', () => {
        for (const p of imageFilterPresets) expect(p.matrix, p.id).not.toEqual(IDENTITY_MATRIX);
    });
});
