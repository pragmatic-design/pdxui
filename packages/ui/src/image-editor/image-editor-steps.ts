// The steps of pdx-image-editor's geometry tools (#1713), as pure functions: each takes the edits and
// gives the next ones, which the component writes as one history entry. No DOM.

import { emptyEdits, type ImageAdjustment, type ImageEdits } from './image-editor-edits';
import { cropLimit, outputSize, type Size } from './image-editor-geometry';
import { aspectRect, clipRect, effectiveCrop, frameRatio, parseAspect, roundCrop } from './image-editor-crop';

/** The ratio the `aspect` prop or a round crop locks the output to; null for none. */
export function lockedRatio(aspect: string, shape: 'rect' | 'circle', source: Size, e: ImageEdits): number | null {
    if (shape === 'circle') return 1;
    return aspect ? parseAspect(aspect, source, e.rotation) : null;
}

/**
 * The edits as the editor shows and exports them: the straighten a slider is moving (`live`), and the
 * crop held inside its limit and to the locked ratio.
 */
export function currentEdits(e: ImageEdits, source: Size, live: number | null, locked: (e: ImageEdits) => number | null): ImageEdits {
    const base = live === null ? e : { ...e, straighten: live, crop: e.crop && clipRect(e.crop, cropLimit(source, live)) };
    return { ...base, crop: effectiveCrop(source, base, locked(base)) };
}

/** A quarter turn, left (-90) or right; a resize turns with the image. */
export function turned(e: ImageEdits, by: 90 | -90): ImageEdits {
    const rotation = ((e.rotation + by + 360) % 360) as ImageEdits['rotation'];
    return { ...e, rotation, resize: e.resize && { width: e.resize.height, height: e.resize.width } };
}

export function flipped(e: ImageEdits, axis: 'flipX' | 'flipY'): ImageEdits {
    return { ...e, [axis]: !e[axis] };
}

/** A straighten of `degrees`; the crop is cut to what the turned image still covers. */
export function straightened(e: ImageEdits, source: Size, degrees: number): ImageEdits {
    return { ...e, straighten: degrees, crop: e.crop && clipRect(e.crop, cropLimit(source, degrees)) };
}

/** A crop set from the box: a new crop drops the resize, which was for the old one. */
export function cropped(e: ImageEdits, source: Size, crop: ImageEdits['crop']): ImageEdits {
    return { ...e, crop: crop && roundCrop(crop, source, e.straighten), resize: null };
}

/** A preset chosen: the largest crop of its ratio, centred; null for a preset that sets none (`free`). */
export function aspected(e: ImageEdits, source: Size, aspect: string): ImageEdits | null {
    const ratio = parseAspect(aspect, source, e.rotation);
    if (ratio === null) return null;
    return cropped(e, source, aspectRect(cropLimit(source, e.straighten), frameRatio(ratio, e.rotation)));
}

/**
 * One side of the output typed in: the other follows the ratio when `keep` is on. A size equal to
 * the crop's own is no resize.
 */
export function resized(e: ImageEdits, now: ImageEdits, source: Size, side: 'width' | 'height', value: number, keep: boolean): ImageEdits | null {
    if (!Number.isFinite(value) || value < 1) return null;
    const natural = outputSize(source, { ...now, resize: null });
    const shown = outputSize(source, now);
    let width = side === 'width' ? Math.round(value) : shown.width;
    let height = side === 'height' ? Math.round(value) : shown.height;
    if (keep) {
        if (side === 'width') height = Math.max(1, Math.round((width * natural.height) / natural.width));
        else width = Math.max(1, Math.round((height * natural.width) / natural.height));
    }
    const resize = width === natural.width && height === natural.height ? null : { width, height };
    return { ...e, resize };
}

/** One adjustment set; 0 drops its key, as a missing key is 0. Null when it changes nothing. */
export function adjusted(e: ImageEdits, key: ImageAdjustment, value: number): ImageEdits | null {
    if ((e.adjust[key] ?? 0) === value) return null;
    const { [key]: _old, ...rest } = e.adjust;
    return { ...e, adjust: value === 0 ? rest : { ...rest, [key]: value } };
}

/** Back to 0: one adjustment, or every one (`null`). Null when it changes nothing. */
export function adjustCleared(e: ImageEdits, key: ImageAdjustment | null): ImageEdits | null {
    if (key !== null) return adjusted(e, key, 0);
    return Object.keys(e.adjust).length ? { ...e, adjust: {} } : null;
}

export const isEmptyEdit =(e: ImageEdits): boolean => JSON.stringify(e) === JSON.stringify(emptyEdits());

export const sameCrop = (a: ImageEdits['crop'], b: ImageEdits['crop']): boolean => JSON.stringify(a) === JSON.stringify(b);
