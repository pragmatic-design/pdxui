// The edits of pdx-image-editor: a public, serializable model (#1852).
//
// An edit is saved beside the file and reopened, so the shape is versioned from the start: a reader
// that meets a version it does not know refuses it rather than guessing. Everything in it is JSON —
// numbers, strings, booleans, arrays — and an image annotation carries its picture as a URL or a
// data URL for the same reason.
//
// Coordinates. Every rect and point is in the EDIT FRAME: the source's pixels as decoded upright,
// turned by `straighten` about the source's centre, in a frame of the source's own width × height.
// With `straighten: 0` it is the source's pixel grid. The quarter-turn rotation, the flips and the
// resize come after, so they never move a rect off the content it covers; a change of `straighten`
// leaves rects where they are in the frame.

export type ImageEditorTool = 'crop' | 'rotate' | 'flip' | 'resize' | 'adjust' | 'filter' | 'annotate' | 'redact';

export type ImageAdjustment = 'brightness' | 'contrast' | 'saturation' | 'exposure' | 'hue'
    | 'temperature' | 'gamma' | 'sharpen' | 'blur' | 'vignette';

export interface ImageRect { x: number; y: number; width: number; height: number }

interface AnnotationBase {
    id: string;
    hidden?: boolean;
    locked?: boolean;
    opacity?: number;
}

export interface ImageShapeAnnotation extends AnnotationBase, ImageRect {
    kind: 'rect' | 'ellipse';
    /** Degrees, about the shape's centre. */
    rotation: number;
    stroke: string;
    strokeWidth: number;
    fill: string | null;
}

export interface ImageLineAnnotation extends AnnotationBase {
    kind: 'line' | 'arrow';
    x1: number; y1: number; x2: number; y2: number;
    stroke: string;
    strokeWidth: number;
}

export interface ImagePenAnnotation extends AnnotationBase {
    kind: 'pen';
    /** x, y pairs. */
    points: number[];
    stroke: string;
    strokeWidth: number;
}

export interface ImageTextAnnotation extends AnnotationBase, ImageRect {
    kind: 'text';
    rotation: number;
    text: string;
    color: string;
    fontSize: number;
    fontFamily: string;
    bold: boolean;
}

export interface ImageImageAnnotation extends AnnotationBase, ImageRect {
    kind: 'image';
    rotation: number;
    /** A URL or a data URL, so the edits stay serializable. */
    src: string;
    /** 0..1. */
    opacity: number;
}

export type ImageAnnotation = ImageShapeAnnotation | ImageLineAnnotation | ImagePenAnnotation
    | ImageTextAnnotation | ImageImageAnnotation;

export interface ImageRedaction extends ImageRect {
    id: string;
    mode: 'fill' | 'pixelate';
}

/** A colour filter: a 4×5 colour matrix, 20 numbers, row by row (see `image-editor-pixels.ts`). */
export interface ImageFilterPreset {
    id: string;
    /** A component string key of `image-editor`, translated where the component shows it. */
    label: string;
    matrix: number[];
}

export interface ImageEdits {
    version: 1;
    crop: ImageRect | null;
    /** Degrees, −45..45, clockwise on screen. */
    straighten: number;
    rotation: 0 | 90 | 180 | 270;
    flipX: boolean;
    flipY: boolean;
    resize: { width: number; height: number } | null;
    /** A missing key is 0, and 0 is no change. */
    adjust: Partial<Record<ImageAdjustment, number>>;
    /** The id of a preset. */
    filter: string | null;
    annotations: ImageAnnotation[];
    redactions: ImageRedaction[];
}

/** The range of each adjustment. */
export const ADJUSTMENT_RANGE: Readonly<Record<ImageAdjustment, readonly [number, number]>> = {
    brightness: [-100, 100],
    contrast: [-100, 100],
    saturation: [-100, 100],
    exposure: [-100, 100],
    temperature: [-100, 100],
    gamma: [-100, 100],
    hue: [-180, 180],
    sharpen: [0, 100],
    blur: [0, 100],
    vignette: [0, 100],
};

/** The angle of an annotation, in degrees 0..359; a pen has none, and says 0. */
export function annotationAngle(a: ImageAnnotation): number {
    switch (a.kind) {
        case 'pen':
            return 0;
        case 'line':
        case 'arrow': {
            const deg = (Math.atan2(a.y2 - a.y1, a.x2 - a.x1) * 180) / Math.PI;
            return Math.round(((deg % 360) + 360) % 360 * 100) / 100;
        }
        default:
            return a.rotation;
    }
}

/** An edit that changes nothing: a new object every call. */
export function emptyEdits(): ImageEdits {
    return {
        version: 1,
        crop: null,
        straighten: 0,
        rotation: 0,
        flipX: false,
        flipY: false,
        resize: null,
        adjust: {},
        filter: null,
        annotations: [],
        redactions: [],
    };
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === 'string';
const inRange = (v: unknown, lo: number, hi: number): boolean => num(v) && v >= lo && v <= hi;

function isRect(v: unknown): v is ImageRect {
    return isObj(v) && num(v.x) && num(v.y) && num(v.width) && num(v.height) && v.width >= 0 && v.height >= 0;
}

function isAnnotation(v: unknown): boolean {
    if (!isObj(v) || !str(v.id)) return false;
    if (v.hidden !== undefined && typeof v.hidden !== 'boolean') return false;
    if (v.locked !== undefined && typeof v.locked !== 'boolean') return false;
    if (v.opacity !== undefined && !inRange(v.opacity, 0, 1)) return false;
    switch (v.kind) {
        case 'rect':
        case 'ellipse':
            return isRect(v) && num(v.rotation) && str(v.stroke) && num(v.strokeWidth) && v.strokeWidth >= 0
                && (v.fill === null || str(v.fill));
        case 'line':
        case 'arrow':
            return num(v.x1) && num(v.y1) && num(v.x2) && num(v.y2) && str(v.stroke) && num(v.strokeWidth) && v.strokeWidth >= 0;
        case 'pen':
            return Array.isArray(v.points) && v.points.length % 2 === 0 && v.points.every(num)
                && str(v.stroke) && num(v.strokeWidth) && v.strokeWidth >= 0;
        case 'text':
            return isRect(v) && num(v.rotation) && str(v.text) && str(v.color) && num(v.fontSize) && v.fontSize > 0
                && str(v.fontFamily) && typeof v.bold === 'boolean';
        case 'image':
            return isRect(v) && num(v.rotation) && str(v.src) && inRange(v.opacity, 0, 1);
        default:
            return false;
    }
}

function isRedaction(v: unknown): boolean {
    return isObj(v) && isRect(v) && str(v.id) && (v.mode === 'fill' || v.mode === 'pixelate');
}

function isAdjust(v: unknown): boolean {
    if (!isObj(v)) return false;
    return Object.entries(v).every(([key, value]) => {
        const range = (ADJUSTMENT_RANGE as Record<string, readonly [number, number]>)[key];
        return range !== undefined && inRange(value, range[0], range[1]);
    });
}

/**
 * Whether `value` is an edit this version reads: `version` 1, every kind known, every number finite
 * and in its range. It guards an `edits` set from outside — a file reopened, a value from a server.
 */
export function isImageEdits(value: unknown): value is ImageEdits {
    if (!isObj(value) || value.version !== 1) return false;
    const v = value;
    return (v.crop === null || isRect(v.crop))
        && inRange(v.straighten, -45, 45)
        && (v.rotation === 0 || v.rotation === 90 || v.rotation === 180 || v.rotation === 270)
        && typeof v.flipX === 'boolean' && typeof v.flipY === 'boolean'
        && (v.resize === null || (isObj(v.resize) && num(v.resize.width) && num(v.resize.height)
            && v.resize.width > 0 && v.resize.height > 0))
        && isAdjust(v.adjust)
        && (v.filter === null || str(v.filter))
        && Array.isArray(v.annotations) && v.annotations.every(isAnnotation)
        && Array.isArray(v.redactions) && v.redactions.every(isRedaction);
}
