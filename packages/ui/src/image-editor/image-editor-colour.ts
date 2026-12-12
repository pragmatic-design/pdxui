// The colour of pdx-image-editor (#1857): the preset and the adjustments of an edit, on a canvas. The
// arithmetic is image-editor-pixels.ts (#1852); this moves pixels in and out of a canvas, in the
// order that file sets out — one colour pass (the preset's matrix and the adjustments' as ONE matrix,
// with the gamma table), then sharpen and blur only when they are not 0, then the vignette as a radial
// gradient composited on the canvas, with no pixel loop.
//
// The preview runs the same pass on a PROXY: the source scaled down to at most PROXY_SIDE pixels on
// its longer side, made again only when the colour changes, then drawn through the geometry like the
// source. The export runs it on the output, at full size. Blur is a share of the image's size, not a
// pixel count, so both look alike at their own scale.

import type { ImageEdits, ImageFilterPreset } from './image-editor-edits';
import { adjustMatrix, applyColour, boxBlur, gammaTable, IDENTITY_MATRIX, multiplyMatrix, sharpen } from './image-editor-pixels';

/** The longer side of the preview's proxy, in pixels. */
export const PROXY_SIDE = 1600;

/** The blur's radius at 100, as a share of the image's longer side. */
const BLUR_SHARE = 0.02;

/** The vignette's darkest corner at 100: black at this opacity. */
const VIGNETTE_OPACITY = 0.8;

/**
 * Whether the edit needs the pixel pass: a preset, or an adjustment that is not 0. The vignette is
 * not one: it is drawn over the canvas, so an edit with only a vignette draws the source itself.
 */
export function hasColour(e: ImageEdits): boolean {
    return e.filter !== null || Object.entries(e.adjust).some(([key, v]) => key !== 'vignette' && v !== 0);
}

/** The matrix of the edit's preset (the identity for none, or one this editor does not offer). */
function presetMatrix(e: ImageEdits, presets: readonly ImageFilterPreset[]): readonly number[] {
    return presets.find((p) => p.id === e.filter)?.matrix ?? IDENTITY_MATRIX;
}

/** The preset, then the adjustments: one matrix. */
export function colourMatrix(e: ImageEdits, presets: readonly ImageFilterPreset[]): number[] {
    return multiplyMatrix(adjustMatrix(e.adjust), presetMatrix(e, presets));
}

/**
 * The colour pass and the convolutions, in place, on a canvas whose longer side stands for `side`
 * pixels of the source (the blur's radius scales with it).
 */
export function colourCanvas(canvas: HTMLCanvasElement, e: ImageEdits, presets: readonly ImageFilterPreset[], side: number): void {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || canvas.width === 0 || canvas.height === 0) return;
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyColour(image.data, colourMatrix(e, presets), gammaTable(e.adjust.gamma ?? 0));
    const amount = e.adjust.sharpen ?? 0;
    if (amount) sharpen(image.data, canvas.width, canvas.height, amount);
    const blur = e.adjust.blur ?? 0;
    if (blur) boxBlur(image.data, canvas.width, canvas.height, (blur / 100) * BLUR_SHARE * side);
    ctx.putImageData(image, 0, 0);
}

/**
 * The vignette over `rect` of a context's current space: a radial gradient from clear at the centre
 * to black at the corners, painted only where the image already is (source-atop), so a transparent
 * pixel stays transparent.
 */
export function drawVignette(ctx: CanvasRenderingContext2D, rect: { x: number; y: number; width: number; height: number }, amount: number): void {
    if (amount <= 0) return;
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const corner = Math.hypot(rect.width, rect.height) / 2;
    const gradient = ctx.createRadialGradient(cx, cy, corner * 0.4, cx, cy, corner);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, `rgba(0, 0, 0, ${(amount / 100) * VIGNETTE_OPACITY})`);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = gradient;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
}

/** What the preview draws in place of the source: the source in colour, `scale` of its size. */
export interface Proxy {
    canvas: HTMLCanvasElement;
    scale: number;
}

/** The source scaled to fit `side`, on a canvas of its own. */
function scaled(bitmap: ImageBitmap, side: number): { canvas: HTMLCanvasElement; scale: number } {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    }
    return { canvas, scale };
}

/**
 * The preview's proxy for a bitmap: made again when the colour changes, the same object otherwise,
 * and none (null) for an edit without colour, which draws the source itself.
 */
export function createProxy(): (bitmap: ImageBitmap, e: ImageEdits, presets: readonly ImageFilterPreset[]) => Proxy | null {
    let made: { bitmap: ImageBitmap; key: string; proxy: Proxy } | null = null;
    return (bitmap, e, presets) => {
        if (!hasColour(e)) return null;
        const key = JSON.stringify([e.filter, { ...e.adjust, vignette: 0 }, e.filter && presetMatrix(e, presets)]);
        if (made && made.bitmap === bitmap && made.key === key) return made.proxy;
        const proxy = scaled(bitmap, PROXY_SIDE);
        colourCanvas(proxy.canvas, e, presets, Math.max(proxy.canvas.width, proxy.canvas.height));
        made = { bitmap, key, proxy };
        return proxy;
    };
}

/**
 * A preset's thumbnail: the source scaled to `side`, through the preset and the edit's other
 * adjustments' colour (no convolution, no vignette), as a data URL.
 */
export function presetThumbnail(bitmap: ImageBitmap, e: ImageEdits, preset: ImageFilterPreset | null, presets: readonly ImageFilterPreset[], side: number): string {
    const { canvas } = scaled(bitmap, side);
    const colourOnly: ImageEdits = { ...e, filter: preset?.id ?? null, adjust: { ...e.adjust, sharpen: 0, blur: 0, vignette: 0 } };
    const all = preset && !presets.includes(preset) ? [...presets, preset] : presets;
    if (hasColour(colourOnly)) colourCanvas(canvas, colourOnly, all, Math.max(canvas.width, canvas.height));
    return canvas.toDataURL();
}
