// Gesture recognition — swipe, longpress, pinch via PointerEvents.
// Works on touch + mouse + pen. SSR-safe (no-op without DOM).

import type { Dispose } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────────

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

export interface SwipeConfig {
    /** Minimum distance in px to trigger swipe. Default: 50 */
    threshold?: number;
    /** Maximum time in ms for the swipe gesture. Default: 300 */
    timeout?: number;
    /** Only these pointer types take part (e.g. `['touch', 'pen']`). Default: all. */
    pointerTypes?: string[];
    /** Limit a swipe to a handle or edge before taking pointer capture. */
    canStart?: (event: PointerEvent) => boolean;
    /**
     * Called on every move while the pointer is down, with the offset from where it went down. With
     * it set, the pointer is captured, so a finger that leaves the element keeps reporting.
     */
    onMove?: (dx: number, dy: number) => void;
    /**
     * Called when the pointer is released, before the callback: the final offset, and whether this
     * release is a swipe in `direction` (a fast flick past `threshold`). Lets a component that follows
     * the finger decide to snap back or leave — a slow drag far enough can count as a dismiss too.
     */
    onRelease?: (dx: number, dy: number, swiped: boolean) => void;
    /** Called when the browser cancels the gesture (a scroll took over, the pointer was lost). */
    onCancel?: () => void;
}

export interface LongpressConfig {
    /** Hold duration in ms before triggering. Default: 500 */
    duration?: number;
    /** Max movement in px before cancelling. Default: 10 */
    tolerance?: number;
}

export interface PinchEvent {
    /** Scale factor relative to start (1.0 = no change, 2.0 = doubled). */
    scale: number;
    /** Center point between the two touches. */
    center: { x: number; y: number };
}

// ─── Swipe ──────────────────────────────────────────────────────────

/**
 * Listen for swipe gestures on an element.
 * Uses PointerEvents for unified touch/mouse/pen support.
 *
 * @returns Dispose function to remove listeners.
 */
export function onSwipe(
    el: HTMLElement,
    direction: SwipeDirection,
    callback: () => void,
    config?: SwipeConfig,
): Dispose {
    if (typeof window === 'undefined') return () => {};

    const threshold = config?.threshold ?? 50;
    const timeout = config?.timeout ?? 300;

    const types = config?.pointerTypes;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let pointer: number | null = null;

    const accepts = (e: PointerEvent) => !types || types.includes(e.pointerType);

    // Do not capture a plain press. It may belong to a nested control.
    // Watch outside releases only for the lifetime of an active pointer.
    const doc = el.ownerDocument;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const outside = (e: PointerEvent) => {
        if (e.pointerId !== pointer) return;
        if (e.type !== 'pointerup' || !e.composedPath().includes(el)) return onCancelled(e);
        // Give the nearest surface the first chance to claim the swipe in
        // bubble phase. A child can stop propagation before onUp runs.
        fallback = setTimeout(blurred, 0);
    };
    const blurred = () => onCancelled();
    const clear = () => {
        pointer = null;
        if (fallback !== undefined) clearTimeout(fallback);
        fallback = undefined;
        doc.removeEventListener('lostpointercapture', outside, true);
        doc.removeEventListener('pointerup', outside, true);
        doc.removeEventListener('pointercancel', outside, true);
        doc.defaultView?.removeEventListener('blur', blurred);
    };
    const onDown = (e: PointerEvent) => {
        if (fallback !== undefined) onCancelled();
        if (pointer !== null || e.defaultPrevented || !accepts(e) || config?.canStart?.(e) === false) return;
        pointer = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        startTime = Date.now();
        if (config?.onMove && e.isTrusted) el.setPointerCapture?.(e.pointerId);
        doc.addEventListener('lostpointercapture', outside, true);
        doc.addEventListener('pointerup', outside, true);
        doc.addEventListener('pointercancel', outside, true);
        doc.defaultView?.addEventListener('blur', blurred);
    };

    const onMove = (e: PointerEvent) => {
        if (pointer !== e.pointerId) return;
        config!.onMove!(e.clientX - startX, e.clientY - startY);
    };

    /** Whether a release at this offset, this long after the press, is a swipe in `direction`. */
    function isSwipe(dx: number, dy: number): boolean {
        if (Date.now() - startTime > timeout) return false;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        // Determine dominant axis
        if (absDx > absDy) return absDx >= threshold && (dx < 0 ? 'left' : 'right') === direction;
        return absDy >= threshold && (dy < 0 ? 'up' : 'down') === direction;
    }

    const onUp = (e: PointerEvent) => {
        if (pointer !== e.pointerId) return;
        if (e.defaultPrevented) { onCancelled(e); return; }
        clear();
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const swiped = isSwipe(dx, dy);
        // A matched gesture belongs to the nearest surface, including inside a router outlet.
        if (swiped) e.preventDefault();
        config?.onRelease?.(dx, dy, swiped);
        if (swiped) callback();
    };

    const onCancelled = (e?: PointerEvent) => {
        if (pointer === null || (e && pointer !== e.pointerId)) return;
        const id = pointer;
        clear();
        if (!e && config?.onMove && el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
        config?.onCancel?.();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancelled);
    el.addEventListener('lostpointercapture', onCancelled);
    if (config?.onMove) el.addEventListener('pointermove', onMove);

    return () => {
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onCancelled);
        el.removeEventListener('lostpointercapture', onCancelled);
        onCancelled();
        el.removeEventListener('pointermove', onMove);
    };
}

// ─── Longpress ──────────────────────────────────────────────────────

/**
 * Listen for longpress (hold) gestures on an element.
 *
 * @returns Dispose function to remove listeners.
 */
export function onLongpress(
    el: HTMLElement,
    callback: (e: PointerEvent) => void,
    config?: LongpressConfig,
): Dispose {
    if (typeof window === 'undefined') return () => {};

    const duration = config?.duration ?? 500;
    const tolerance = config?.tolerance ?? 10;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let startX = 0;
    let startY = 0;
    let startEvent: PointerEvent | null = null;

    // As in onSwipe: a press can end outside `el` or behind a child that stops
    // propagation. Watch releases of the active pointer on the document, so a
    // later press is never mistaken for a second finger.
    const doc = el.ownerDocument;
    const blurred = () => onUp();
    const unwatch = () => {
        doc.removeEventListener('pointerup', onUp, true);
        doc.removeEventListener('pointercancel', onUp, true);
        doc.removeEventListener('lostpointercapture', onUp, true);
        doc.defaultView?.removeEventListener('blur', blurred);
    };

    const onDown = (e: PointerEvent) => {
        if (startEvent) { onUp(); return; }
        startX = e.clientX;
        startY = e.clientY;
        startEvent = e;
        doc.addEventListener('pointerup', onUp, true);
        doc.addEventListener('pointercancel', onUp, true);
        doc.addEventListener('lostpointercapture', onUp, true);
        doc.defaultView?.addEventListener('blur', blurred);
        timer = setTimeout(() => {
            if (startEvent) callback(startEvent);
            timer = null;
        }, duration);
    };

    const onMove = (e: PointerEvent) => {
        if (!timer || startEvent?.pointerId !== e.pointerId) return;
        const dx = Math.abs(e.clientX - startX);
        const dy = Math.abs(e.clientY - startY);
        if (dx > tolerance || dy > tolerance) {
            clearTimeout(timer);
            timer = null;
        }
    };

    const onUp = (e?: PointerEvent) => {
        if (e && e.pointerId !== startEvent?.pointerId) return;
        if (timer) { clearTimeout(timer); timer = null; }
        startEvent = null;
        unwatch();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);

    return () => {
        if (timer) clearTimeout(timer);
        unwatch();
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        el.removeEventListener('lostpointercapture', onUp);
    };
}

// ─── Pinch ──────────────────────────────────────────────────────────

/**
 * Listen for pinch (two-finger scale) gestures on an element.
 * Only fires on touch devices with multi-touch support.
 *
 * @returns Dispose function to remove listeners.
 */
export function onPinch(
    el: HTMLElement,
    callback: (event: PinchEvent) => void,
): Dispose {
    if (typeof window === 'undefined') return () => {};

    const pointers = new Map<number, PointerEvent>();
    let startDistance = 0;
    // touch-action must be disabled only DURING the pinch (2 active pointers), not
    // at registration time: setting it forever kills native pan/scroll.
    let prevTouchAction: string | undefined;

    const getDistance = (): number => {
        const pts = [...pointers.values()];
        if (pts.length < 2) return 0;
        const dx = pts[1].clientX - pts[0].clientX;
        const dy = pts[1].clientY - pts[0].clientY;
        return Math.hypot(dx, dy);
    };

    const getCenter = (): { x: number; y: number } => {
        const pts = [...pointers.values()];
        if (pts.length < 2) return { x: 0, y: 0 };
        return {
            x: (pts[0].clientX + pts[1].clientX) / 2,
            y: (pts[0].clientY + pts[1].clientY) / 2,
        };
    };

    const onDown = (e: PointerEvent) => {
        if (pointers.size >= 2) return;
        pointers.set(e.pointerId, e);
        if (pointers.size === 2) {
            startDistance = getDistance();
            prevTouchAction = el.style.touchAction;
            if (e.isTrusted) el.setPointerCapture?.(e.pointerId);
            el.style.touchAction = 'none';
        }
    };

    const onMove = (e: PointerEvent) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, e);
        if (pointers.size === 2 && startDistance > 0) {
            const currentDistance = getDistance();
            callback({
                scale: currentDistance / startDistance,
                center: getCenter(),
            });
        }
    };

    const onUp = (e: PointerEvent) => {
        if (!pointers.delete(e.pointerId)) return;
        startDistance = 0;
        if (prevTouchAction !== undefined) el.style.touchAction = prevTouchAction;
        prevTouchAction = undefined;
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);

    return () => {
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        el.removeEventListener('lostpointercapture', onUp);
        if (prevTouchAction !== undefined) el.style.touchAction = prevTouchAction;
        for (const id of pointers.keys()) if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
        pointers.clear();
    };
}
