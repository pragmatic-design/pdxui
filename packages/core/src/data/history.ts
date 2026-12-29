// An undo stack shared by whatever edits something: a data source, a grid, an editor (#1706).
//
// It does not snapshot. A caller pushes, with each change, the two operations that move it back and
// forth; the history only orders them. That is what lets one stack serve a data source and an image
// editor alike, and what keeps an entry as small as the change it undoes.

import { signal, computed, batchHandler } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

/** One step: the operation that takes it back, the one that applies it again, and an optional name. */
export interface HistoryEntry {
    undo(): void;
    redo(): void;
    /** What the step was, for a tooltip or a menu: «Edit Price», «Paste». */
    label?: string;
}

export interface HistoryOptions {
    /** The most steps kept; the oldest is dropped past it. Default 100. */
    limit?: number;
}

export interface History {
    /**
     * Record a change that has just been made. It drops whatever could have been redone, as a new
     * edit after an undo does in every editor. Inside `transact` it joins that transaction's entry;
     * while an entry is being undone or redone it is ignored, because an entry's operations usually
     * go through the same code that records.
     */
    push(entry: HistoryEntry): void;
    /** Take back the last step. False when there was none. */
    undo(): boolean;
    /** Apply again the last step taken back. False when there was none. */
    redo(): boolean;
    /**
     * Run `fn` and make every push inside it one step, undone in reverse order and redone in order:
     * a paste over twenty cells is one Ctrl+Z. A transaction inside another is part of the outer one;
     * one with no push records nothing. Returns what `fn` returns.
     */
    transact<R>(fn: () => R, label?: string): R;
    /** Forget every step, as a save does: what is saved is no longer an edit to take back. */
    clear(): void;
    canUndo: ReadonlySignal<boolean>;
    canRedo: ReadonlySignal<boolean>;
    /** The number of steps that can be undone. */
    size: ReadonlySignal<number>;
    /** The label of the step `undo()` would take back, if it has one. */
    undoLabel: ReadonlySignal<string | undefined>;
    /** The label of the step `redo()` would apply, if it has one. */
    redoLabel: ReadonlySignal<string | undefined>;
}

/** Create an undo stack. See {@link History}. */
export function createHistory(options: HistoryOptions = {}): History {
    const limit = Math.max(1, options.limit ?? 100);
    const done: HistoryEntry[] = [];
    const undone: HistoryEntry[] = [];
    // The stacks are plain arrays; one counter tells the signals below that they moved.
    const version = signal(0);
    const touch = () => version.set(v => v + 1);

    let open: HistoryEntry[] | null = null;
    let applying = false;

    function record(entry: HistoryEntry): void {
        done.push(entry);
        if (done.length > limit) done.shift();
        undone.length = 0;
        touch();
    }

    function push(entry: HistoryEntry): void {
        if (applying) return;
        if (open) { open.push(entry); return; }
        record(entry);
    }

    function apply(from: HistoryEntry[], to: HistoryEntry[], run: (e: HistoryEntry) => void): boolean {
        // Keep the entry available if its callback throws. A nested undo
        // would otherwise consume the next step while this one is in flight.
        if (applying) return false;
        const entry = from[from.length - 1];
        if (!entry) return false;
        applying = true;
        try {
            run(entry);
        } finally {
            applying = false;
        }
        // A callback can clear the history, for example after a save.
        if (from.pop()) {
            to.push(entry);
            touch();
        }
        return true;
    }

    function transact<R>(fn: () => R, label?: string): R {
        if (open) return fn();
        const steps: HistoryEntry[] = [];
        open = steps;
        try {
            return fn();
        } finally {
            open = null;
            if (steps.length === 1 && label === undefined) record(steps[0]);
            else if (steps.length > 0) {
                record({
                    label: label ?? steps[steps.length - 1].label,
                    undo() { for (let i = steps.length - 1; i >= 0; i--) steps[i].undo(); },
                    redo() { for (const step of steps) step.redo(); },
                });
            }
        }
    }

    function clear(): void {
        if (done.length === 0 && undone.length === 0) return;
        done.length = 0;
        undone.length = 0;
        touch();
    }

    return {
        push,
        undo: batchHandler(() => apply(done, undone, e => e.undo())),
        redo: batchHandler(() => apply(undone, done, e => e.redo())),
        transact: batchHandler(transact),
        clear,
        canUndo: computed(() => version() >= 0 && done.length > 0),
        canRedo: computed(() => version() >= 0 && undone.length > 0),
        size: computed(() => version() >= 0 ? done.length : 0),
        undoLabel: computed(() => version() >= 0 ? done[done.length - 1]?.label : undefined),
        redoLabel: computed(() => version() >= 0 ? undone[undone.length - 1]?.label : undefined),
    };
}
