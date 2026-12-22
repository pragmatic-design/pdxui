import { enterRow, exit } from './transitions';

// ─── FLIP Animations for List Reorder ──────────────────────────────

interface Rect { left: number; top: number; width: number; height: number; }

/**
 * Record positions of elements before a DOM mutation.
 * Returns a map of element → bounding rect.
 */
export function recordPositions(nodes: Node[]): Map<Element, Rect> {
    const positions = new Map<Element, Rect>();
    for (const n of nodes) {
        if (n instanceof HTMLElement) {
            const rect = n.getBoundingClientRect();
            positions.set(n, { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
        }
    }
    return positions;
}

/**
 * FLIP animate elements that changed position after a DOM mutation.
 * Compares old positions to new positions and animates the delta.
 *
 * @param oldPositions - Map from recordPositions() before mutation
 * @param nodes - Current nodes after mutation
 * @param duration - Animation duration in ms (default 300)
 */
export function flipAnimate(
    oldPositions: Map<Element, Rect>,
    nodes: Node[],
    duration = 300
): void {
    if (typeof window === 'undefined') return;

    // Phase 1: Batch-read ALL new positions (single layout flush)
    const deltas: { el: HTMLElement; dx: number; dy: number }[] = [];
    for (const n of nodes) {
        if (!(n instanceof HTMLElement)) continue;
        const oldRect = oldPositions.get(n);
        if (!oldRect) continue;

        const newRect = n.getBoundingClientRect();
        const dx = oldRect.left - newRect.left;
        const dy = oldRect.top - newRect.top;

        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        deltas.push({ el: n, dx, dy });
    }

    if (deltas.length === 0) return;

    // Phase 2: Batch-write transforms (no layout reads here — no thrashing)
    for (const { el, dx, dy } of deltas) {
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        el.style.transition = 'none';
    }

    // Phase 3: Animate back to real position (next frame)
    requestAnimationFrame(() => {
        for (const { el } of deltas) {
            el.style.transition = `transform ${duration}ms ease`;
            el.style.transform = '';

            const cleanup = () => {
                el.style.transition = '';
                el.style.transform = '';
                el.removeEventListener('transitionend', cleanup);
            };
            el.addEventListener('transitionend', cleanup);
            setTimeout(cleanup, duration + 50);
        }
    });
}

/**
 * What a keyed list runs its `@transition`, `@stagger`, `@mode` and `@move` with (#1246): given as its
 * transition options' `animate`, by the compiler for a `@for` that declares one and by the hand-written
 * `repeat()`, `repeatRows()` and `each()` themselves, so the reconciler in list.ts imports none of this
 * module and a list with no transition does not carry it.
 */
export interface ListAnimation {
    enterRow: typeof enterRow;
    exit: typeof exit;
    recordPositions: typeof recordPositions;
    flipAnimate: typeof flipAnimate;
}

/** The animation a list with transitions is given. */
export const listAnimation: ListAnimation = { enterRow, exit, recordPositions, flipAnimate };
