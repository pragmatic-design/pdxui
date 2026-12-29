import { reducedMotion } from '../browser/media-query';
import { enterRow, exit } from './transitions';

// ─── FLIP Animations for List Reorder ──────────────────────────────

// An interrupted move starts at its current visual position. Only cancel our
// own effect, leaving author styles and unrelated animations alone.
const moves = new WeakMap<HTMLElement, Animation>();

interface Rect { left: number; top: number; width: number; height: number; }

/**
 * Record positions of elements before a DOM mutation.
 * Returns a map of element → bounding rect.
 */
export function recordPositions(nodes: Node[]): Map<Element, Rect> {
    const positions = new Map<Element, Rect>();
    if (reducedMotion().peek()) return positions;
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
    for (const n of nodes) if (n instanceof HTMLElement) moves.get(n)?.cancel();
    if (duration <= 0 || reducedMotion().peek()) return;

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

    // Add translation to the element's own transform. No forced style flush,
    // transitionend listeners or fallback timers per row.
    for (const { el, dx, dy } of deltas) {
        if (!el.animate) continue;
        const motion = el.animate(
            [{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }],
            { duration, easing: 'ease', composite: 'add' },
        );
        moves.set(el, motion);
        motion.onfinish = motion.oncancel = () => {
            if (moves.get(el) === motion) moves.delete(el);
        };
    }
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
