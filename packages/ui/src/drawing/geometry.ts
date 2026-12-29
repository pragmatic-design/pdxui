/** Canvas/SVG affine matrix. Coordinates in the view are CSS pixels, independent of DPR. */
export type Transform = [number, number, number, number, number, number];
export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }
export interface View extends Point { scale: number }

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
    if (!det || !Number.isFinite(det)) throw new RangeError('PDX_DRAWING_TRANSFORM');
    const inverse: Transform = [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
    if (!inverse.every(Number.isFinite)) throw new RangeError('PDX_DRAWING_TRANSFORM');
    return inverse;
}

export function applyTransform(t: Transform, x: number, y: number): [number, number] {
    return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]];
}

/** A transformed rectangle: the bounding box of its four corners. */
export function mapRect(rect: Rect, t: Transform): Rect {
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

/** Convert a client point to a local view point. Read the bounds once per batch of samples. */
export function viewPoint(event: Pick<MouseEvent, 'clientX' | 'clientY'>, bounds: Pick<DOMRect, 'left' | 'top'>): Point {
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

/** A local view point in the document under a pan and zoom. */
export function documentPoint(view: View, at: Point): Point {
    if (!(view.scale > 0 && Number.isFinite(view.scale))) throw new RangeError('PDX_DRAWING_SCALE');
    return { x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale };
}

/** Change the absolute scale while keeping the document point under the pointer fixed. */
export function zoomAt(view: View, at: Point, scale: number): View {
    if (!(scale > 0 && Number.isFinite(scale))) throw new RangeError('PDX_DRAWING_SCALE');
    const p = documentPoint(view, at);
    return { x: at.x - p.x * scale, y: at.y - p.y * scale, scale };
}
