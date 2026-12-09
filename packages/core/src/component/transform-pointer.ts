// One pointer gesture of createTransformable (#1708): from a pointerdown to its pointerup, in surface
// coordinates. The pointer is captured, so a drag that leaves the surface keeps reporting; moves are
// read once a frame (requestAnimationFrame), whatever the pointer's rate; a gesture starts only past a
// few pixels, so a click stays a click; Escape or a pointercancel puts everything back.

/** Where the pointer is, in surface coordinates. */
export interface SurfacePoint {
    x: number;
    y: number;
}

/** What a frame knows besides the point: where the gesture began, the offset, and Shift. */
export interface GestureDelta {
    origin: SurfacePoint;
    dx: number;
    dy: number;
    shiftKey: boolean;
}

export interface PointerGestureHandlers {
    /** Once a frame while the pointer moves, after it went past the threshold. */
    onFrame(p: SurfacePoint, d: GestureDelta): void;
    /** The pointer went up; `moved` is whether it went past the threshold. */
    onEnd(p: SurfacePoint, d: GestureDelta, moved: boolean): void;
    /** Escape or a pointercancel: the caller puts back what the gesture changed. */
    onCancel(): void;
}

export interface PointerGesture {
    cancel(): void;
}

/** How far, in px, the pointer travels before a press becomes a drag. */
const THRESHOLD = 3;

/** A client point in the surface's coordinates: from its padding box's corner, scroll included. */
export function toSurface(surface: HTMLElement, clientX: number, clientY: number): SurfacePoint {
    const r = surface.getBoundingClientRect();
    return {
        x: clientX - r.left - surface.clientLeft + surface.scrollLeft,
        y: clientY - r.top - surface.clientTop + surface.scrollTop,
    };
}

/** Follow the pointer of `down` until it goes up or the gesture is cancelled. */
export function startPointerGesture(surface: HTMLElement, down: PointerEvent, h: PointerGestureHandlers): PointerGesture {
    const origin = toSurface(surface, down.clientX, down.clientY);
    let last = { p: origin, shiftKey: down.shiftKey };
    let moved = false;
    let frame = 0;
    let done = false;
    surface.setPointerCapture?.(down.pointerId);

    const delta = (): GestureDelta => ({ origin, dx: last.p.x - origin.x, dy: last.p.y - origin.y, shiftKey: last.shiftKey });

    const flush = () => {
        frame = 0;
        if (!done && moved) h.onFrame(last.p, delta());
    };

    const onMove = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        last = { p: toSurface(surface, e.clientX, e.clientY), shiftKey: e.shiftKey };
        if (!moved && Math.hypot(last.p.x - origin.x, last.p.y - origin.y) < THRESHOLD) return;
        moved = true;
        if (!frame) frame = requestAnimationFrame(flush);
    };

    const stop = () => {
        done = true;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        surface.removeEventListener('pointermove', onMove);
        surface.removeEventListener('pointerup', onUp);
        surface.removeEventListener('pointercancel', onCancel);
        document.removeEventListener('keydown', onKey, true);
        if (surface.hasPointerCapture?.(down.pointerId)) surface.releasePointerCapture(down.pointerId);
    };

    const onUp = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        last = { p: toSurface(surface, e.clientX, e.clientY), shiftKey: e.shiftKey };
        // The last move may not have had its frame yet: the end sees where the pointer really is.
        if (moved) h.onFrame(last.p, delta());
        stop();
        h.onEnd(last.p, delta(), moved);
    };

    const onCancel = () => {
        stop();
        h.onCancel();
    };

    const onKey = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        onCancel();
    };

    surface.addEventListener('pointermove', onMove);
    surface.addEventListener('pointerup', onUp);
    surface.addEventListener('pointercancel', onCancel);
    document.addEventListener('keydown', onKey, true);
    return { cancel: onCancel };
}
