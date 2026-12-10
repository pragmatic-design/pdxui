// pdx-pdf-viewer's signature fields (#1714): what a field is, where it lies on the screen, and the
// order a signer is taken through them. A field's rect is in PDF points, in the page as a reader sees
// it (its own rotation applied, origin at the top left), as the text runs are: the same at every zoom
// and turn of the view. On the screen it is a box inside the page's box, turned with the page, so a
// field is moved and resized where it is seen.
import type { PdfPageSize, PdfRotation } from '../shared/pdf-engine';

/** What a field asks for: a drawn signature, drawn initials, the date of signing, or a line of text. */
export type PdfFieldKind = 'signature' | 'initials' | 'date' | 'text';

/** A rectangle in PDF points, in the page as a reader sees it, origin at the top left. */
export interface PdfFieldRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A field placed on a page: what the author designs and the signer fills in. */
export interface PdfField {
    id: string;
    /** The page it is on, from 1. */
    page: number;
    rect: PdfFieldRect;
    kind: PdfFieldKind;
    /** A signer cannot finish while it is empty. */
    required: boolean;
    /** Who signs it: the app's own name for a signer, kept as it is given. */
    assignee?: string;
}

/** What the signer put in one field: a signature or initials as a PNG data URL, a date or text as text. */
export interface PdfFieldValue {
    fieldId: string;
    image?: string;
    text?: string;
}

/** A rect on the screen, in CSS pixels inside the page's box. */
export interface ScreenRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Each kind's size when it is placed, in points: a signature line, a box for initials, a date, a text line. */
export const FIELD_SIZES: Record<PdfFieldKind, { width: number; height: number }> = {
    signature: { width: 180, height: 48 },
    initials: { width: 72, height: 40 },
    date: { width: 120, height: 24 },
    text: { width: 180, height: 24 },
};

/** A point of the page, in points, where it lies in the page's box turned by `rotation`, unscaled. */
function turnPoint(x: number, y: number, page: PdfPageSize, rotation: PdfRotation): [number, number] {
    switch (rotation) {
        case 90: return [page.height - y, x];
        case 180: return [page.width - x, page.height - y];
        case 270: return [y, page.width - x];
        default: return [x, y];
    }
}

/** The inverse of `turnPoint`: a point of the turned box, unscaled, back in the page. */
function unturnPoint(x: number, y: number, page: PdfPageSize, rotation: PdfRotation): [number, number] {
    switch (rotation) {
        case 90: return [y, page.height - x];
        case 180: return [page.width - x, page.height - y];
        case 270: return [page.width - y, x];
        default: return [x, y];
    }
}

/** The rect spanned by two opposite corners. */
function span([ax, ay]: [number, number], [bx, by]: [number, number]): ScreenRect {
    return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
}

/** Where a field's rect lies in its page's box, at `scale` and turned by `rotation`. */
export function fieldToScreen(rect: PdfFieldRect, page: PdfPageSize, scale: number, rotation: PdfRotation): ScreenRect {
    const r = span(turnPoint(rect.x, rect.y, page, rotation), turnPoint(rect.x + rect.width, rect.y + rect.height, page, rotation));
    return { x: r.x * scale, y: r.y * scale, width: r.width * scale, height: r.height * scale };
}

/** The field's rect, in points, of a box on the screen: the inverse of `fieldToScreen`. */
export function screenToField(rect: ScreenRect, page: PdfPageSize, scale: number, rotation: PdfRotation): PdfFieldRect {
    const x = rect.x / scale, y = rect.y / scale;
    return span(unturnPoint(x, y, page, rotation), unturnPoint(x + rect.width / scale, y + rect.height / scale, page, rotation));
}

/** A new field of `kind`'s size, in the middle of a page of `page`'s size, and never larger than it. */
export function newFieldRect(kind: PdfFieldKind, page: PdfPageSize): PdfFieldRect {
    const width = Math.min(FIELD_SIZES[kind].width, page.width);
    const height = Math.min(FIELD_SIZES[kind].height, page.height);
    return { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height };
}

/**
 * The order a signer is taken through the fields: the required ones first, then the others, each
 * group in reading order (by page, then from the top, then from the left).
 */
export function signingOrder(fields: readonly PdfField[]): PdfField[] {
    const reading = (a: PdfField, b: PdfField) => a.page - b.page || a.rect.y - b.rect.y || a.rect.x - b.rect.x;
    return [...fields].sort((a, b) => Number(b.required) - Number(a.required) || reading(a, b));
}

/** Whether a field holds what it asks for. */
export function isFilled(value: PdfFieldValue | undefined): boolean {
    return !!value && (!!value.image || !!value.text);
}
