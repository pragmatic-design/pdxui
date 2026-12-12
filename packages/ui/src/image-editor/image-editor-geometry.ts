// The geometry of pdx-image-editor (#1852): pure arithmetic, no DOM.
//
// A transform is `[a, b, c, d, e, f]`, as the canvas takes it:
//   x' = a·x + c·y + e
//   y' = b·x + d·y + f
//
// Two frames and one output:
// - the SOURCE: the image as decoded upright;
// - the EDIT FRAME: the source turned by `straighten` about its centre, the same width × height.
//   Every rect and point of an `ImageEdits` lives here (see `image-editor-edits.ts`);
// - the OUTPUT: the crop of the edit frame, turned by `rotation`, flipped, scaled to `outputSize`.
//
// `editTransform` maps the edit frame to the output: the annotations and the redactions are drawn
// through it. `sourceTransform` is the same with the straighten put in front: the source is drawn
// through it. With `straighten: 0` the two are one.

import type { ImageEdits, ImageRect } from './image-editor-edits';

export type Transform = [number, number, number, number, number, number];

export interface Size { width: number; height: number }

export interface OutputLimits {
    /** 0 = no limit. */
    maxWidth?: number;
    /** 0 = no limit. */
    maxHeight?: number;
}

const IDENTITY: Transform = [1, 0, 0, 1, 0, 0];

/** `m` after `n`: the transform that applies `n` first, then `m`. */
export function multiplyTransform(m: Transform, n: Transform): Transform {
    return [
        m[0] * n[0] + m[2] * n[1],
        m[1] * n[0] + m[3] * n[1],
        m[0] * n[2] + m[2] * n[3],
        m[1] * n[2] + m[3] * n[3],
        m[0] * n[4] + m[2] * n[5] + m[4],
        m[1] * n[4] + m[3] * n[5] + m[5],
    ];
}

/** The transform that undoes `t`: a point of the output back to the frame it came from. */
export function invertTransform(t: Transform): Transform {
    const [a, b, c, d, e, f] = t;
    const det = a * d - b * c;
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export function applyTransform(t: Transform, x: number, y: number): [number, number] {
    return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]];
}

/** The region of the edit frame the output shows: the crop, or the whole frame. */
function region(source: Size, edits: ImageEdits): ImageRect {
    return edits.crop ?? { x: 0, y: 0, width: source.width, height: source.height };
}

/** The crop's size after the quarter turn. */
function turnedSize(r: ImageRect, rotation: ImageEdits['rotation']): Size {
    return rotation === 90 || rotation === 270 ? { width: r.height, height: r.width } : { width: r.width, height: r.height };
}

/**
 * The output's size in whole pixels: the crop (or the whole frame), turned by `rotation`, then
 * `resize` if set, then scaled down to fit `maxWidth` × `maxHeight` keeping its ratio. Never below 1.
 */
export function outputSize(source: Size, edits: ImageEdits, limits: OutputLimits = {}): Size {
    const turned = turnedSize(region(source, edits), edits.rotation);
    const sized = edits.resize ?? turned;
    const maxW = limits.maxWidth ?? 0;
    const maxH = limits.maxHeight ?? 0;
    const scale = Math.min(1, maxW > 0 ? maxW / sized.width : 1, maxH > 0 ? maxH / sized.height : 1);
    return {
        width: Math.max(1, Math.round(sized.width * scale)),
        height: Math.max(1, Math.round(sized.height * scale)),
    };
}

/** The quarter turn, clockwise, of a w × h box onto its turned box. */
function quarterTurn(rotation: ImageEdits['rotation'], w: number, h: number): Transform {
    switch (rotation) {
        case 90: return [0, 1, -1, 0, h, 0];
        case 180: return [-1, 0, 0, -1, w, h];
        case 270: return [0, -1, 1, 0, 0, w];
        default: return IDENTITY;
    }
}

/**
 * The transform from the edit frame to the output: crop, quarter turn, flip (in the output's own
 * axes, after the turn), scale onto `out`.
 */
export function editTransform(source: Size, edits: ImageEdits, out: Size): Transform {
    const r = region(source, edits);
    const turned = turnedSize(r, edits.rotation);
    let t: Transform = [1, 0, 0, 1, -r.x, -r.y];
    t = multiplyTransform(quarterTurn(edits.rotation, r.width, r.height), t);
    if (edits.flipX) t = multiplyTransform([-1, 0, 0, 1, turned.width, 0], t);
    if (edits.flipY) t = multiplyTransform([1, 0, 0, -1, 0, turned.height], t);
    return multiplyTransform([out.width / turned.width, 0, 0, out.height / turned.height, 0, 0], t);
}

/** The straighten: the source turned by `degrees` about its centre, clockwise on screen. */
export function straightenTransform(source: Size, degrees: number): Transform {
    if (!degrees) return IDENTITY;
    const rad = (degrees * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const cx = source.width / 2, cy = source.height / 2;
    return [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
}

/** The transform the source is drawn through: the straighten, then `editTransform`. */
export function sourceTransform(source: Size, edits: ImageEdits, out: Size): Transform {
    return multiplyTransform(editTransform(source, edits, out), straightenTransform(source, edits.straighten));
}

/** A rect of the edit frame in output pixels: the bounding box of its four corners. */
export function mapRect(rect: ImageRect, t: Transform): ImageRect {
    const corners = [
        applyTransform(t, rect.x, rect.y),
        applyTransform(t, rect.x + rect.width, rect.y),
        applyTransform(t, rect.x, rect.y + rect.height),
        applyTransform(t, rect.x + rect.width, rect.y + rect.height),
    ];
    const xs = corners.map(c => c[0]);
    const ys = corners.map(c => c[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/**
 * The largest rect of the frame's own ratio, centred, that lies wholly inside the source turned by
 * `straighten`: what a photo app zooms in to when it straightens. The crop box is held inside it.
 *
 * For a w × h rect inside a W × H one turned by θ, each corner turned back must stay inside:
 * w·|cos θ| + h·|sin θ| ≤ W and w·|sin θ| + h·|cos θ| ≤ H. With w = kW and h = kH, k is the
 * smaller of the two bounds.
 */
export function cropLimit(source: Size, straighten: number): ImageRect {
    const W = source.width, H = source.height;
    const rad = (Math.abs(straighten) * Math.PI) / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const k = Math.min(1, W / (W * c + H * s), H / (W * s + H * c));
    const width = W * k, height = H * k;
    return { x: (W - width) / 2, y: (H - height) / 2, width, height };
}
