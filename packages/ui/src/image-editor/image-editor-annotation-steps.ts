// pdx-image-editor's annotations as steps (#1858): a new annotation, and what the panel and the keys do
// to the list — set a property, turn, delete, duplicate, reorder. Pure functions of the edits: each
// returns the next `ImageEdits`, or null when nothing would change, which the editor's history ignores.
// The list's order is the drawing order: the last is on top.

import type { ImageAnnotation, ImageEdits, ImageRect } from './image-editor-edits';

export type AnnotationKind = ImageAnnotation['kind'];
/** What the panel offers to draw: `select` picks, the others draw by a drag on the image. */
export type AnnotateMode = 'select' | Exclude<AnnotationKind, 'image'>;

export interface Point { x: number; y: number }

/** What a new annotation takes from the editor when it is made: the theme's colour and font then. */
export interface AnnotationStyle {
    stroke: string;
    fontFamily: string;
    fontSize: number;
}

/** The default stroke width, in the edit frame's pixels; an arrow's head is three times it. */
export const STROKE_WIDTH = 4;
/** How far a duplicate lands from its original, down and right, in the edit frame. */
export const DUPLICATE_OFFSET = 10;

let made = 0;
/** An id no other annotation of this page has. */
export function annotationId(): string {
    made += 1;
    return `a-${Date.now().toString(36)}-${made.toString(36)}`;
}

/** The rect two corners span. */
export function spanned(a: Point, b: Point): ImageRect {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

/** A new annotation of `kind`, drawn from `a` to `b` of the edit frame: a box for a shape or text, a segment for a line. */
export function createAnnotation(kind: Exclude<AnnotationKind, 'image'>, a: Point, b: Point, style: AnnotationStyle): ImageAnnotation {
    const id = annotationId();
    const stroke = { stroke: style.stroke, strokeWidth: STROKE_WIDTH };
    switch (kind) {
        case 'line':
        case 'arrow':
            return { id, kind, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...stroke };
        case 'pen':
            return { id, kind, points: [a.x, a.y, b.x, b.y], ...stroke };
        case 'text':
            return { id, kind, ...spanned(a, b), rotation: 0, text: '', color: style.stroke, fontSize: style.fontSize, fontFamily: style.fontFamily, bold: false };
        default:
            return { id, kind, ...spanned(a, b), rotation: 0, ...stroke, fill: null };
    }
}

/** An image laid over `rect`. */
export function createImageAnnotation(src: string, rect: ImageRect): ImageAnnotation {
    return { id: annotationId(), kind: 'image', ...rect, rotation: 0, src, opacity: 1 };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `a` added on top. */
export function withAnnotation(e: ImageEdits, a: ImageAnnotation): ImageEdits {
    return { ...e, annotations: [...e.annotations, a] };
}

/** The annotations of `next` that have an id of the list put in their place; null when none changes. */
export function replacedAnnotations(e: ImageEdits, next: readonly ImageAnnotation[]): ImageEdits | null {
    const byId = new Map(next.map((a) => [a.id, a]));
    let changed = false;
    const annotations = e.annotations.map((a) => {
        const b = byId.get(a.id);
        if (!b || same(a, b)) return a;
        changed = true;
        return b;
    });
    return changed ? { ...e, annotations } : null;
}

export function removedAnnotations(e: ImageEdits, ids: readonly string[]): ImageEdits | null {
    const annotations = e.annotations.filter((a) => !ids.includes(a.id));
    return annotations.length === e.annotations.length ? null : { ...e, annotations };
}

/** `a` moved by (dx, dy) of the edit frame. */
export function movedAnnotation(a: ImageAnnotation, dx: number, dy: number): ImageAnnotation {
    switch (a.kind) {
        case 'line':
        case 'arrow':
            return { ...a, x1: a.x1 + dx, y1: a.y1 + dy, x2: a.x2 + dx, y2: a.y2 + dy };
        case 'pen':
            return { ...a, points: a.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) };
        default:
            return { ...a, x: a.x + dx, y: a.y + dy };
    }
}

/** A copy of annotation `id` with an id of its own, a little down and right, on top of it. */
export function duplicatedAnnotation(e: ImageEdits, id: string): { edits: ImageEdits; id: string } | null {
    const i = e.annotations.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const copy = { ...movedAnnotation(e.annotations[i], DUPLICATE_OFFSET, DUPLICATE_OFFSET), id: annotationId() };
    const annotations = [...e.annotations];
    annotations.splice(i + 1, 0, copy);
    return { edits: { ...e, annotations }, id: copy.id };
}

/** Annotation `id` one place later in the drawing order (`by` 1, forward) or earlier (-1); null at the end. */
export function reorderedAnnotation(e: ImageEdits, id: string, by: 1 | -1): ImageEdits | null {
    const i = e.annotations.findIndex((a) => a.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= e.annotations.length) return null;
    const annotations = [...e.annotations];
    [annotations[i], annotations[j]] = [annotations[j], annotations[i]];
    return { ...e, annotations };
}

/** `a` turned to `degrees`: a box about its centre, a segment about its middle. A pen is not turned here. */
export function withAngle(a: ImageAnnotation, degrees: number): ImageAnnotation {
    const deg = ((degrees % 360) + 360) % 360;
    switch (a.kind) {
        case 'pen':
            return a;
        case 'line':
        case 'arrow': {
            const mx = (a.x1 + a.x2) / 2, my = (a.y1 + a.y2) / 2;
            const half = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) / 2;
            const rad = (deg * Math.PI) / 180;
            const dx = half * Math.cos(rad), dy = half * Math.sin(rad);
            return { ...a, x1: mx - dx, y1: my - dy, x2: mx + dx, y2: my + dy };
        }
        default:
            return { ...a, rotation: deg };
    }
}
