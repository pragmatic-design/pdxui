// The arithmetic of pdx-image-editor's crop (#1713): a crop held to a ratio, rounded, cut to what the
// image still covers. The box the crop is dragged with is image-editor-crop-box.ts.

import type { ImageEdits, ImageRect } from './image-editor-edits';
import type { CropBox, CropBoxOptions } from './image-editor-crop-box';
import { cropLimit, type Size } from './image-editor-geometry';

const turned = (rotation: ImageEdits['rotation']) => rotation === 90 || rotation === 270;

/**
 * The width-to-height ratio of the OUTPUT an aspect names: `'1:1'`, `'16:9'`, `'original'` (the
 * source's, as the quarter turn shows it); null for `'free'`, `''` or anything unreadable.
 */
export function parseAspect(aspect: string, source: Size, rotation: ImageEdits['rotation']): number | null {
    if (aspect === 'original') return turned(rotation) ? source.height / source.width : source.width / source.height;
    const m = /^\s*(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)\s*$/.exec(aspect);
    if (!m) return null;
    const ratio = Number(m[1]) / Number(m[2]);
    return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

/** An output ratio as the edit frame holds it: the quarter turn swaps the sides. */
export const frameRatio = (ratio: number, rotation: ImageEdits['rotation']): number => (turned(rotation) ? 1 / ratio : ratio);

/** The largest rect of `ratio` (width over height) centred in `within`. */
export function aspectRect(within: ImageRect, ratio: number): ImageRect {
    const width = Math.min(within.width, within.height * ratio);
    const height = width / ratio;
    return { x: within.x + (within.width - width) / 2, y: within.y + (within.height - height) / 2, width, height };
}

/** `rect` cut to what lies inside `limit`; null when nothing does. */
export function clipRect(rect: ImageRect, limit: ImageRect): ImageRect | null {
    const x = Math.max(rect.x, limit.x);
    const y = Math.max(rect.y, limit.y);
    const width = Math.min(rect.x + rect.width, limit.x + limit.width) - x;
    const height = Math.min(rect.y + rect.height, limit.y + limit.height) - y;
    return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/**
 * A crop in whole source pixels when the image is not straightened (its limit is then the source's
 * own grid), and as given when it is: rounding would push it past a limit that is not whole.
 */
export function roundCrop(rect: ImageRect, source: Size, straighten: number): ImageRect {
    if (straighten) return rect;
    const x = Math.max(0, Math.round(rect.x));
    const y = Math.max(0, Math.round(rect.y));
    return {
        x, y,
        width: Math.max(1, Math.min(source.width - x, Math.round(rect.width))),
        height: Math.max(1, Math.min(source.height - y, Math.round(rect.height))),
    };
}

/**
 * The crop the editor shows and exports: the edits' own; with a straighten and none, the limit (what
 * a photo app zooms in to); with a ratio locked (`aspect`, a round crop), fitted to it, centred in
 * what it was. Null is the whole image.
 */
export function effectiveCrop(source: Size, edits: ImageEdits, locked: number | null): ImageRect | null {
    const limit = cropLimit(source, edits.straighten);
    const crop = edits.crop ?? (edits.straighten ? limit : null);
    if (locked === null) return crop;
    const base = crop ?? limit;
    const want = frameRatio(locked, edits.rotation);
    if (Math.abs(base.width / base.height - want) <= want * 0.005) return crop;
    return roundCrop(aspectRect(base, want), source, edits.straighten);
}

/**
 * The crop box over the stage, loaded the first time the crop tool opens (image-editor-crop-box.ts and
 * core's transformable are a chunk of their own): `got` receives it, unless the returned close came
 * first. Close takes the box away.
 */
export function loadCropBox(options: CropBoxOptions, got: (box: CropBox) => void): () => void {
    let box: CropBox | null = null;
    let closed = false;
    void import('./image-editor-crop-box').then(({ createCropBox }) => {
        if (closed) return;
        box = createCropBox(options);
        got(box);
    });
    return () => {
        closed = true;
        box?.destroy();
    };
}
