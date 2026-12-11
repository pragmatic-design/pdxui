// The geometry of createTransformable (#1708), without the DOM: moving a rect, resizing it from a handle
// (rotated or not), holding it in bounds, and snapping it to a grid and to the edges of other rects.
// Everything here is in surface coordinates: px from the surface's top-left corner, y down.

/** An item's box in surface coordinates. `rotation` is in degrees, clockwise, about the box's centre. */
export interface TransformRect {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
}

/** A resize handle, by the compass point it sits on. */
export type TransformHandle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

/** The handles, in the order they are drawn. */
export const RESIZE_HANDLES: readonly TransformHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export interface Size {
    width: number;
    height: number;
}

/** The box items are held inside, in surface coordinates: it may start anywhere, as a letterboxed image does. */
export interface TransformBounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * What `createTransformable`'s `bounds` option may be: the surface's client box, none, a box, or a
 * function read at every step (each key, each pointer frame), for a box that follows zoom and pan.
 */
export type BoundsOption = 'surface' | 'none' | TransformBounds | (() => TransformBounds);

/** The box an option names now; `surface` gives the surface's client size, read only when needed. */
export function resolveBounds(option: BoundsOption | undefined, surface: () => Size): TransformBounds | null {
    if (option === 'none') return null;
    if (option === undefined || option === 'surface') return { x: 0, y: 0, ...surface() };
    return typeof option === 'function' ? option() : option;
}

export interface ResizeLimits {
    minSize?: Size;
    maxSize?: Size;
    /** Keep the width-to-height ratio the rect had when the resize began. */
    keepAspect?: boolean;
}

export interface SnapOptions {
    /** Snap to a grid of this step, in px. */
    grid?: number;
    /** Snap to the edges and centres of the other items, and of the surface. */
    edges?: boolean;
    /** How near, in px, an edge must come to snap. Default 6. */
    threshold?: number;
}

/** A line an edge snapped to: `axis: 'x'` is a vertical line at x = `at`. */
export interface SnapGuide {
    axis: 'x' | 'y';
    at: number;
}

/** Which way a handle moves each axis: -1 its low edge, 1 its high edge, 0 neither. */
function handleSigns(h: TransformHandle): { sx: number; sy: number } {
    return {
        sx: h.includes('e') ? 1 : h.includes('w') ? -1 : 0,
        sy: h.includes('s') ? 1 : h.includes('n') ? -1 : 0,
    };
}

function rotate(x: number, y: number, deg: number): { x: number; y: number } {
    if (!deg) return { x, y };
    const a = (deg * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: x * c - y * s, y: x * s + y * c };
}

function clampTo(v: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, v));
}

/** The rect moved by (dx, dy). */
export function moveRect(r: TransformRect, dx: number, dy: number): TransformRect {
    return { ...r, x: r.x + dx, y: r.y + dy };
}

/**
 * The rect resized from handle `h` by a pointer that moved (dx, dy) in surface coordinates since the
 * resize began on `r`. The edge or corner opposite the handle stays where it was, also on a rotated
 * rect: the delta is read along the rect's own axes, and the centre moves to keep the anchor still.
 */
export function resizeRect(r: TransformRect, h: TransformHandle, dx: number, dy: number, limits: ResizeLimits): TransformRect {
    const { sx, sy } = handleSigns(h);
    const rot = r.rotation ?? 0;
    const local = rotate(dx, dy, -rot);
    let width = r.width + sx * local.x;
    let height = r.height + sy * local.y;
    if (limits.keepAspect && r.height > 0) {
        const ratio = r.width / r.height;
        // A corner follows the axis that moved more; an edge drives the other axis.
        if (sx !== 0 && (sy === 0 || Math.abs(width / r.width) >= Math.abs(height / r.height))) height = width / ratio;
        else width = height * ratio;
    }
    const min = limits.minSize ?? { width: 1, height: 1 };
    const max = limits.maxSize ?? { width: Infinity, height: Infinity };
    width = clampTo(width, min.width, max.width);
    height = clampTo(height, min.height, max.height);
    if (limits.keepAspect && r.height > 0) {
        // The limits may have broken the ratio: take the smaller of the two scales back to it.
        const ratio = r.width / r.height;
        if (width / height > ratio) width = height * ratio;
        else height = width / ratio;
    }
    // The anchor: the point opposite the handle, in the rect's frame, then in the surface's.
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const a = rotate(-sx * r.width / 2, -sy * r.height / 2, rot);
    const ax = cx + a.x;
    const ay = cy + a.y;
    const b = rotate(-sx * width / 2, -sy * height / 2, rot);
    const ncx = ax - b.x;
    const ncy = ay - b.y;
    return { ...r, x: ncx - width / 2, y: ncy - height / 2, width, height };
}

/**
 * The rotation, 0..359, that points a rect's rotation handle at `p`: the handle sits above the item,
 * so pointing straight up is 0°. `snap15` rounds it to the nearest multiple of 15°.
 */
export function pointerAngle(r: TransformRect, p: { x: number; y: number }, snap15: boolean): number {
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
    if (snap15) deg = Math.round(deg / 15) * 15;
    return ((deg % 360) + 360) % 360;
}

/** The axis-aligned box a rect covers once rotated. */
export function boundingBox(r: TransformRect): { left: number; top: number; right: number; bottom: number } {
    const rot = r.rotation ?? 0;
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    if (!rot) return { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([kx, ky]) => rotate(kx * r.width / 2, ky * r.height / 2, rot));
    const xs = corners.map((p) => cx + p.x);
    const ys = corners.map((p) => cy + p.y);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

/** Whether a rect, rotated, lies inside the bounds. */
export function insideBounds(r: TransformRect, bounds: TransformBounds): boolean {
    const b = boundingBox(r);
    const eps = 1e-6;
    return b.left >= bounds.x - eps && b.top >= bounds.y - eps
        && b.right <= bounds.x + bounds.width + eps && b.bottom <= bounds.y + bounds.height + eps;
}

/** The rect shifted, not resized, to lie inside the bounds as far as it fits. */
export function clampRect(r: TransformRect, bounds: TransformBounds): TransformRect {
    const b = boundingBox(r);
    const right = bounds.x + bounds.width;
    const bottom = bounds.y + bounds.height;
    let dx = 0;
    let dy = 0;
    if (b.left < bounds.x) dx = bounds.x - b.left;
    else if (b.right > right) dx = Math.max(right - b.right, bounds.x - b.left);
    if (b.top < bounds.y) dy = bounds.y - b.top;
    else if (b.bottom > bottom) dy = Math.max(bottom - b.bottom, bounds.y - b.top);
    return dx || dy ? moveRect(r, dx, dy) : r;
}

/**
 * A resized, unrotated rect with its moving edges held inside the bounds: the edges the handle does not
 * move stay where they are. A rotated rect is not clamped here; the caller keeps its last rect inside.
 */
export function clampResize(r: TransformRect, h: TransformHandle, bounds: TransformBounds): TransformRect {
    if (r.rotation) return r;
    const { sx, sy } = handleSigns(h);
    let { x, y, width, height } = r;
    if (sx < 0 && x < bounds.x) { width -= bounds.x - x; x = bounds.x; }
    if (sx > 0 && x + width > bounds.x + bounds.width) width = bounds.x + bounds.width - x;
    if (sy < 0 && y < bounds.y) { height -= bounds.y - y; y = bounds.y; }
    if (sy > 0 && y + height > bounds.y + bounds.height) height = bounds.y + bounds.height - y;
    return { ...r, x, y, width, height };
}

/** The x and y lines of a rect an edge can snap to: its two edges and its centre. */
function lines(r: TransformRect): { x: number[]; y: number[] } {
    const b = boundingBox(r);
    return { x: [b.left, (b.left + b.right) / 2, b.right], y: [b.top, (b.top + b.bottom) / 2, b.bottom] };
}

/**
 * The rect snapped, and the guides to draw for the edges that snapped. `mode` is `'move'`, where the
 * whole rect shifts, or the resize handle, where only the edges it moves snap. `others` are the rects
 * of the items that are not moving; `bounds`, when given, adds the bounds' own edges and centre.
 */
export function snapRect(
    r: TransformRect,
    snap: SnapOptions,
    others: readonly TransformRect[],
    bounds: TransformBounds | null,
    mode: 'move' | TransformHandle,
): { rect: TransformRect; guides: SnapGuide[] } {
    let out = { ...r };
    const guides: SnapGuide[] = [];
    const signs = mode === 'move' ? null : handleSigns(mode);
    if (snap.grid && snap.grid > 0) {
        const g = snap.grid;
        const round = (v: number) => Math.round(v / g) * g;
        if (!signs) out = { ...out, x: round(out.x), y: round(out.y) };
        else if (!out.rotation) {
            if (signs.sx < 0) { const nx = round(out.x); out.width += out.x - nx; out.x = nx; }
            if (signs.sx > 0) out.width = round(out.x + out.width) - out.x;
            if (signs.sy < 0) { const ny = round(out.y); out.height += out.y - ny; out.y = ny; }
            if (signs.sy > 0) out.height = round(out.y + out.height) - out.y;
        }
    }
    // Edge snapping reads straight edges: a rotated rect has none to align.
    if (!snap.edges || out.rotation) return { rect: out, guides };
    const threshold = snap.threshold ?? 6;
    const targets = { x: [] as number[], y: [] as number[] };
    for (const o of others) {
        const l = lines(o);
        targets.x.push(...l.x);
        targets.y.push(...l.y);
    }
    if (bounds) {
        targets.x.push(bounds.x, bounds.x + bounds.width / 2, bounds.x + bounds.width);
        targets.y.push(bounds.y, bounds.y + bounds.height / 2, bounds.y + bounds.height);
    }
    for (const axis of ['x', 'y'] as const) {
        const own = lines(out)[axis];
        const sign = signs ? (axis === 'x' ? signs.sx : signs.sy) : 0;
        // Moving: the low edge, centre and high edge may all snap. Resizing: only the edge that moves.
        const candidates = !signs ? [0, 1, 2] : sign < 0 ? [0] : sign > 0 ? [2] : [];
        let best: { delta: number; at: number } | null = null;
        for (const i of candidates) {
            for (const t of targets[axis]) {
                const delta = t - own[i];
                if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at: t };
            }
        }
        if (!best) continue;
        const pos = axis === 'x' ? 'x' : 'y';
        const size = axis === 'x' ? 'width' : 'height';
        if (!signs) out[pos] += best.delta;
        else if (sign < 0) { out[pos] += best.delta; out[size] -= best.delta; }
        else out[size] += best.delta;
        guides.push({ axis, at: best.at });
    }
    return { rect: out, guides };
}
