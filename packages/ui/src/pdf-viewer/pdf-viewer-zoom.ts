// pdx-pdf-viewer's arithmetic: the scale a zoom asks for, the zoom steps, a page's box at a rotation,
// and which page is current at a scroll position. Data in, numbers out: tested without a document.
import type { PdfPageSize, PdfRotation } from '../shared/pdf-engine';

/** A zoom: fit the page's width, fit the whole page, or a factor (1 = 100%: a point is a CSS pixel). */
export type PdfZoom = 'fit-width' | 'fit-page' | number;

/** The factors the zoom buttons step through, and the select offers beside the two fits. */
export const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;
export const MIN_ZOOM = ZOOM_STEPS[0];
export const MAX_ZOOM = ZOOM_STEPS[ZOOM_STEPS.length - 1];

/** A page's size at a rotation: a quarter turn swaps its sides. */
export function rotatedSize(size: PdfPageSize, rotation: PdfRotation): PdfPageSize {
    return rotation % 180 === 0 ? size : { width: size.height, height: size.width };
}

/**
 * The scale `zoom` draws a page of `size` (already rotated) at, in a viewport of `box` CSS pixels,
 * less `inset` on each side. A factor is kept within the steps' range.
 */
export function scaleFor(zoom: PdfZoom, size: PdfPageSize, box: PdfPageSize, inset: number): number {
    if (typeof zoom === 'number') return clampZoom(zoom);
    const across = Math.max(1, box.width - 2 * inset) / size.width;
    if (zoom === 'fit-width') return clampZoom(across);
    return clampZoom(Math.min(across, Math.max(1, box.height - 2 * inset) / size.height));
}

export function clampZoom(scale: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(scale) ? scale : 1));
}

/** The next step above `scale` (`+1`) or below it (`-1`); the end of the range stays where it is. */
export function stepZoom(scale: number, direction: 1 | -1): number {
    // A hair of tolerance: a fit's scale of 0.99999 is "at 1", and zooming in goes to 1.25.
    const e = 1e-3;
    if (direction > 0) return ZOOM_STEPS.find((s) => s > scale + e) ?? MAX_ZOOM;
    return [...ZOOM_STEPS].reverse().find((s) => s < scale - e) ?? MIN_ZOOM;
}

/** A zoom as the select's value: the fit's name, or the factor's digits. */
export function zoomKey(zoom: PdfZoom): string {
    return typeof zoom === 'number' ? String(zoom) : zoom;
}

/** The select's value as a zoom; anything it does not know is fit-width. */
export function zoomFromKey(key: unknown): PdfZoom {
    if (key === 'fit-width' || key === 'fit-page') return key;
    const n = Number(key);
    return Number.isFinite(n) && n > 0 ? clampZoom(n) : 'fit-width';
}

/** The next quarter turn: clockwise (`+1`) or counter-clockwise (`-1`). */
export function turn(rotation: PdfRotation, direction: 1 | -1): PdfRotation {
    return (((rotation + 90 * direction) % 360) + 360) % 360 as PdfRotation;
}

/** A rotation from anything given: a multiple of 90 in 0…270, else 0. */
export function toRotation(value: unknown): PdfRotation {
    const n = Number(value);
    if (!Number.isInteger(n) || n % 90 !== 0) return 0;
    return (((n % 360) + 360) % 360) as PdfRotation;
}

/**
 * The current page: the one under a line a third of the way down the viewport, or the last whose top
 * is above it. `tops` are the pages' offsets from the top of the scroll area, in order.
 */
export function pageAt(tops: readonly number[], scrollTop: number, viewport: number): number {
    const line = scrollTop + viewport / 3;
    let page = 1;
    for (let i = 0; i < tops.length; i++) {
        if (tops[i] <= line) page = i + 1;
        else break;
    }
    return page;
}
