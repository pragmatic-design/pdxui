// The pixel pipeline of pdx-image-editor (#1852): pure loops over RGBA buffers, no canvas.
//
// happy-dom draws nothing (its canvas has no context), so the arithmetic lives here, on
// `Uint8ClampedArray`, where vitest reads it; the renderer only moves pixels in and out.
//
// The render order these serve:
//   1. geometry    — the source drawn through `sourceTransform` (image-editor-geometry.ts);
//   2. colour      — the preset's matrix, then the adjustments', as ONE matrix, and the gamma
//                    table, in one pass: `applyColour`;
//   3. convolution — `sharpen`, then `boxBlur`, each skipped at 0;
//   4. vignette    — a radial gradient the renderer composites: no pixel loop;
//   5. annotations — drawn through `editTransform`;
//   6. redactions  — last, on output pixels (`pixelate`, or a fill), so nothing drawn after them can
//                    uncover what they hide.
//
// A colour matrix is 4×5, 20 numbers, row by row:
//   R' = m0·R + m1·G + m2·B + m3·A + m4
//   G' = m5·R + …                   + m9
//   B' = m10·R + …                  + m14
//   A' = m15·R + …                  + m19
// on channels in 0..255, the offsets (m4, m9, m14, m19) in the same units. `applyColour` never
// writes alpha: the fourth row is carried for composing, and a preset keeps it the identity's.

import type { ImageAdjustment, ImageRect } from './image-editor-edits';

export const IDENTITY_MATRIX: readonly number[] = Object.freeze([
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 1, 0,
]);

/**
 * `b` after `a`: the matrix that applies `a` first, then `b` — so applying A then B equals applying
 * `multiplyMatrix(B, A)` once. Each 4×5 is read as a 5×5 affine with a last row of `0 0 0 0 1`.
 */
export function multiplyMatrix(b: readonly number[], a: readonly number[]): number[] {
    const out = new Array<number>(20);
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
            let v = col === 4 ? b[row * 5 + 4] : 0;
            for (let k = 0; k < 4; k++) v += b[row * 5 + k] * a[k * 5 + col];
            out[row * 5 + col] = v;
        }
    }
    return out;
}

/** Rec. 709 luminance weights. */
const LR = 0.2126, LG = 0.7152, LB = 0.0722;

function scaleMatrix(r: number, g: number, b: number, offset = 0): number[] {
    return [r, 0, 0, 0, offset, 0, g, 0, 0, offset, 0, 0, b, 0, offset, 0, 0, 0, 1, 0];
}

function saturationMatrix(s: number): number[] {
    const r = LR * (1 - s), g = LG * (1 - s), b = LB * (1 - s);
    return [r + s, g, b, 0, 0, r, g + s, b, 0, 0, r, g, b + s, 0, 0, 0, 0, 0, 1, 0];
}

/** The hue rotation of the SVG `feColorMatrix type="hueRotate"`. */
function hueMatrix(degrees: number): number[] {
    const rad = (degrees * Math.PI) / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    return [
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283, 0, 0,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
        0, 0, 0, 1, 0,
    ];
}

/**
 * The colour adjustments as one matrix, in this order: exposure (±1 stop), brightness (±127.5),
 * contrast (about mid-grey; −100 is flat grey, +100 doubles), saturation (−100 is grey, +100
 * doubles), hue (degrees), temperature (red up and blue down by up to 20 %, or the reverse). A
 * missing key, or 0, adds nothing. Gamma, sharpen, blur and vignette are not linear, and are not here.
 */
export function adjustMatrix(adjust: Partial<Record<ImageAdjustment, number>>): number[] {
    let m: number[] = [...IDENTITY_MATRIX];
    const step = (next: number[]) => { m = multiplyMatrix(next, m); };
    const exposure = adjust.exposure ?? 0;
    if (exposure) { const f = 2 ** (exposure / 100); step(scaleMatrix(f, f, f)); }
    const brightness = adjust.brightness ?? 0;
    if (brightness) step(scaleMatrix(1, 1, 1, brightness * 1.275));
    const contrast = adjust.contrast ?? 0;
    if (contrast) { const f = 1 + contrast / 100; step(scaleMatrix(f, f, f, 128 * (1 - f))); }
    const saturation = adjust.saturation ?? 0;
    if (saturation) step(saturationMatrix(1 + saturation / 100));
    const hue = adjust.hue ?? 0;
    if (hue) step(hueMatrix(hue));
    const temperature = adjust.temperature ?? 0;
    if (temperature) { const t = (temperature / 100) * 0.2; step(scaleMatrix(1 + t, 1, 1 - t)); }
    return m;
}

/**
 * The gamma lookup, 256 entries, applied to each of R, G and B: out = 255·(in/255)^γ with
 * γ = 2^(−gamma/100). +100 lifts the mid-tones (γ = 0.5), −100 darkens them (γ = 2), 0 is the
 * identity. Gamma is not linear, so it is a table and not part of the matrix.
 */
export function gammaTable(gamma: number): Uint8ClampedArray {
    const table = new Uint8ClampedArray(256);
    const exponent = 2 ** (-gamma / 100);
    for (let i = 0; i < 256; i++) table[i] = gamma ? Math.round(255 * (i / 255) ** exponent) : i;
    return table;
}

/** The matrix and the table in one pass over the pixels, in place. Alpha is never written. */
export function applyColour(data: Uint8ClampedArray, matrix: readonly number[], table: Uint8ClampedArray): void {
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, m14] = matrix;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        // The clamped array rounds and clamps on write; the table index must be in range first.
        data[i] = table[clampByte(m0 * r + m1 * g + m2 * b + m3 * a + m4)];
        data[i + 1] = table[clampByte(m5 * r + m6 * g + m7 * b + m8 * a + m9)];
        data[i + 2] = table[clampByte(m10 * r + m11 * g + m12 * b + m13 * a + m14)];
    }
}

function clampByte(v: number): number {
    return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

/**
 * Sharpen with a 3×3 kernel: the centre 1 + 4k, the four neighbours −k, k = amount / 100. Edges
 * repeat their pixel. Alpha untouched; 0 changes nothing.
 */
export function sharpen(data: Uint8ClampedArray, w: number, h: number, amount: number): void {
    if (amount <= 0) return;
    const k = amount / 100;
    const src = data.slice();
    for (let y = 0; y < h; y++) {
        const up = (y > 0 ? y - 1 : 0) * w, here = y * w, down = (y < h - 1 ? y + 1 : y) * w;
        for (let x = 0; x < w; x++) {
            const left = x > 0 ? x - 1 : 0, right = x < w - 1 ? x + 1 : x;
            const i = (here + x) * 4;
            for (let ch = 0; ch < 3; ch++) {
                const ring = src[(up + x) * 4 + ch] + src[(down + x) * 4 + ch] + src[(here + left) * 4 + ch] + src[(here + right) * 4 + ch];
                data[i + ch] = src[i + ch] * (1 + 4 * k) - ring * k;
            }
        }
    }
}

/**
 * A box blur of `radius` pixels, separable: a horizontal pass, then a vertical one. Edges repeat
 * their pixel. The first pass is kept in floats, and the second carries each column's rounding to
 * the next pixel, so the picture keeps its brightness instead of losing a little at every pixel.
 * Alpha untouched; 0 changes nothing.
 */
export function boxBlur(data: Uint8ClampedArray, w: number, h: number, radius: number): void {
    const r = Math.round(radius);
    if (r <= 0) return;
    const size = 2 * r + 1;
    const rows = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) {
        for (let ch = 0; ch < 3; ch++) {
            const at = (x: number) => data[(y * w + Math.min(w - 1, Math.max(0, x))) * 4 + ch];
            let sum = 0;
            for (let x = -r; x <= r; x++) sum += at(x);
            for (let x = 0; x < w; x++) {
                rows[(y * w + x) * 3 + ch] = sum / size;
                sum += at(x + r + 1) - at(x - r);
            }
        }
    }
    for (let x = 0; x < w; x++) {
        for (let ch = 0; ch < 3; ch++) {
            const at = (y: number) => rows[(Math.min(h - 1, Math.max(0, y)) * w + x) * 3 + ch];
            let sum = 0;
            for (let y = -r; y <= r; y++) sum += at(y);
            let carry = 0;
            for (let y = 0; y < h; y++) {
                const exact = sum / size + carry;
                const written = Math.min(255, Math.max(0, Math.round(exact)));
                data[(y * w + x) * 4 + ch] = written;
                carry = exact - written;
                sum += at(y + r + 1) - at(y - r);
            }
        }
    }
}

/**
 * Pixelate `region` (output pixels, clipped to the image): each `block` × `block` square filled with
 * its average colour, alpha included. The pixels outside the region are not touched.
 */
export function pixelate(data: Uint8ClampedArray, w: number, h: number, region: ImageRect, block: number): void {
    const size = Math.max(1, Math.round(block));
    const x0 = Math.max(0, Math.floor(region.x)), y0 = Math.max(0, Math.floor(region.y));
    const x1 = Math.min(w, Math.ceil(region.x + region.width)), y1 = Math.min(h, Math.ceil(region.y + region.height));
    for (let by = y0; by < y1; by += size) {
        const ey = Math.min(y1, by + size);
        for (let bx = x0; bx < x1; bx += size) {
            const ex = Math.min(x1, bx + size);
            const sum = [0, 0, 0, 0];
            for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
                const i = (y * w + x) * 4;
                sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; sum[3] += data[i + 3];
            }
            const n = (ey - by) * (ex - bx);
            const avg = sum.map(v => Math.round(v / n));
            for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
                const i = (y * w + x) * 4;
                data[i] = avg[0]; data[i + 1] = avg[1]; data[i + 2] = avg[2]; data[i + 3] = avg[3];
            }
        }
    }
}
