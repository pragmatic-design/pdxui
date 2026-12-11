// The edits of pdx-image-editor and their undo history (#1713). The model is the component's; this
// keeps the last valid value of it, takes a value set from outside or refuses it, and records each
// step the tools make as one entry of core's createHistory (#1706).

import { createHistory, signal, type History, type ReadonlySignal } from '@pdxui/core';
import { emptyEdits, isImageEdits, type ImageEdits } from './image-editor-edits';

export interface EditsHistoryOptions {
    /** Write the `edits` model (which emits `edits-change`). */
    setModel(next: ImageEdits): void;
    /** A value set from outside was not an ImageEdits of this version. */
    refused(error: RangeError): void;
    /** Say a step by its name: made (`done`), taken back, or applied again. */
    announce(step: string, how: 'done' | 'undone' | 'redone'): void;
}

export interface EditsHistory {
    /** The edits shown and exported: the model's last valid value. */
    good: ReadonlySignal<ImageEdits>;
    steps: History;
    /** The model's value now: a new valid one is taken as a fresh start, an invalid one refused and put back. */
    take(value: unknown): void;
    /** One step: written, recorded under `step`, announced. Nothing for `null`. */
    commit(next: ImageEdits | null, step: string): void;
    undo(): void;
    redo(): void;
}

/** The editor's own keys, wherever the focus is in it: undo, redo and save. Not in a text field. */
export function historyKey(e: KeyboardEvent): 'undo' | 'redo' | 'save' | null {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
    const target = e.target as Element | null;
    if (target?.closest?.('input, textarea, [contenteditable]')) return null;
    const k = e.key.toLowerCase();
    if (k === 'y' || (k === 'z' && e.shiftKey)) return 'redo';
    if (k === 'z') return 'undo';
    return k === 's' ? 'save' : null;
}

/** Listen on the editor for its keys, and run what they ask while `enabled()`. */
export function listenHistoryKeys(host: HTMLElement, o: { enabled(): boolean; undo(): void; redo(): void; save(): void }): () => void {
    const onKey = (e: KeyboardEvent) => {
        const action = e.defaultPrevented || !o.enabled() ? null : historyKey(e);
        if (!action) return;
        e.preventDefault();
        o[action]();
    };
    host.addEventListener('keydown', onKey);
    return () => host.removeEventListener('keydown', onKey);
}

export function createEditsHistory(o: EditsHistoryOptions): EditsHistory {
    const good = signal<ImageEdits>(emptyEdits());
    const steps = createHistory();
    /** The value this editor wrote last: a write of its own is not checked again. */
    let own: unknown = null;

    function write(next: ImageEdits): void {
        own = next;
        good.set(next);
        o.setModel(next);
    }

    return {
        good,
        steps,
        take(value) {
            if (value === own) return;
            if (isImageEdits(value)) {
                own = value;
                good.set(value);
                steps.clear();
                return;
            }
            o.refused(new RangeError('pdx-image-editor: `edits` is not an ImageEdits of version 1, and was not applied.'));
            write(good.peek());
        },
        commit(next, step) {
            if (!next) return;
            const prev = good.peek();
            steps.push({ label: step, undo: () => write(prev), redo: () => write(next) });
            write(next);
            o.announce(step, 'done');
        },
        undo() {
            const step = steps.undoLabel();
            if (steps.undo() && step) o.announce(step, 'undone');
        },
        redo() {
            const step = steps.redoLabel();
            if (steps.redo() && step) o.announce(step, 'redone');
        },
    };
}
