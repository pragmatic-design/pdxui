import { batch, onDispose, signal } from '../reactivity/signal';
import type { ReadonlySignal, Signal } from '../utils/types';

/** A tour waits for application events. Its steps contain no DOM references. */
export interface Tour<Step extends string> {
    readonly step: ReadonlySignal<Step | null>;
    /** Start at the most recent valid checkpoint or the first step. */
    start(): void;
    /** Return false for a paused tour or an event the current step does not accept. */
    advance(event: string): boolean;
    /** Hide the guide and retain the current checkpoint. */
    pause(): void;
    /** Close the guide and forget its checkpoint. */
    reset(): void;
}

/**
 * Map the events accepted at each step to their destination. A null destination finishes
 * the tour and clears the checkpoint. Calling start() again repeats the tour from the first step.
 * Persist a separate completion flag for a one-time tour. Call advance only
 * after the application has completed the action the guide describes.
 */
export function createTour<Step extends string>(
    steps: Record<Step, Readonly<Record<string, Step | null>>>,
    first: Step,
    checkpoint: Signal<string | null> = signal<string | null>(null),
): Tour<Step> {
    const step = signal<Step | null>(null);
    const valid = (value: string | null): value is Step =>
        typeof value === 'string' && Object.hasOwn(steps, value);
    function show(next: Step | null): void {
        batch(() => {
            checkpoint.setRaw(next);
            step.setRaw(next);
        });
    }
    function pause(): void { step.setRaw(null); }
    onDispose(pause);
    return {
        step, pause,
        start() {
            const saved = checkpoint.peek();
            show(valid(saved) ? saved : first);
        },
        advance(event) {
            const current = step.peek();
            if (current === null) return false;
            const actions = steps[current];
            if (!Object.hasOwn(actions, event)) return false;
            const next = actions[event];
            if (next !== null && !valid(next)) return false;
            show(next);
            return true;
        },
        reset: () => show(null),
    };
}
