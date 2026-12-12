// pdx-image-editor's redact tool (#1859), the part the editor reads whether the tool is open or not:
// the mode new regions take, what is selected, a gesture or a region being drawn, and what the
// preview draws from them. The editor owns the edits and the history. The items and the steps their
// gestures make are image-editor-redact.ts, loaded when the tool first opens; the drawing is
// image-editor-redaction-draw.ts. Like the crop tool, it opens and follows the regions by itself while
// `open()` names a stage, and the editor only disposes it.

import { effect, signal, type Dispose, type Signal } from '@pdxui/core';
import type { ImageEdits, ImageRedaction } from './image-editor-edits';
import type { Size, Transform } from './image-editor-geometry';
import type { RedactTool } from './image-editor-redact';

export type RedactMode = ImageRedaction['mode'];

/** What the redact panel asks for (image-editor-redact-panel.pdx). */
export type RedactAction =
    | { action: 'mode'; mode: RedactMode }
    | { action: 'add' }
    | { action: 'delete' };

export interface RedactorOptions {
    /** The tool is open, on this stage; read in an effect. */
    open(): HTMLElement | null;
    /** The regions now, a step or an undo in them; read in an effect. */
    regions(): readonly ImageRedaction[];
    /** The edits as committed now, unread by any effect. */
    edits(): ImageEdits;
    source(): Size | null;
    step(next: ImageEdits | null, name: string): void;
    /** The edit frame to the stage, as the view is now. */
    toStage(): Transform;
    said(key: string): string;
    format(text: string, values: Record<string, string | number>): string;
}

/** The redactor's state, which the open tool writes. */
export interface RedactorState {
    /** The mode of new regions. */
    mode: Signal<RedactMode>;
    selectedIds: Signal<string[]>;
    /** The regions as a gesture on the items has them, while it runs. */
    live: Signal<ImageRedaction[] | null>;
    /** A region being drawn. */
    draft: Signal<ImageRedaction | null>;
}

export function createRedactor(o: RedactorOptions) {
    const s: RedactorState = {
        mode: signal<RedactMode>('fill'),
        selectedIds: signal<string[]>([]),
        live: signal<ImageRedaction[] | null>(null),
        draft: signal<ImageRedaction | null>(null),
    };
    /** The tool's chunk, loaded and laid over the stage; a signal, so the items are placed once it is. */
    const tool = signal<RedactTool | null>(null);
    /** The tool being loaded for the tool open now; null while it is closed. */
    let loading: Promise<RedactTool | null> | null = null;

    // The tool open: its items laid over the image, gone when it closes.
    const stopOpen = effect(() => {
        const stage = o.open();
        if (!stage) return;
        let closed = false;
        loading = import('./image-editor-redact').then(({ createRedactTool }) => {
            if (closed) return null;
            const made = createRedactTool(s, o, stage);
            tool.set(made);
            return made;
        });
        return () => {
            closed = true;
            loading = null;
            tool.peek()?.close();
            tool.set(null);
            s.live.set(null);
            s.draft.set(null);
            s.selectedIds.set([]);
        };
    });
    // The items follow the regions and the view: a step, an undo, a zoom, a turn. The view is read by
    // the items' placing, inside this effect, which runs again when the tool has loaded: before, there
    // were no items to place and the view was not read.
    const stopSync = effect(() => {
        const t = tool();
        if (!t || !o.open() || !o.source()) return;
        t.sync(o.regions());
    });
    const dispose: Dispose = () => { stopOpen(); stopSync(); };

    return {
        mode: s.mode,
        /**
         * One of the panel's actions. A mode chosen is the next regions' at once. The rest is the tool's:
         * one asked before its chunk has loaded waits for it, rather than being lost.
         */
        act(d: RedactAction): void {
            if (d.action === 'mode') s.mode.set(d.mode);
            const t = tool.peek();
            if (t) t.act(d);
            else void loading?.then((made) => made?.act(d));
        },
        /** A press on the image while the tool is open. */
        canvasDown(e: PointerEvent): void {
            tool.peek()?.canvasDown(e);
        },
        /** Whether a region is selected. */
        hasSelection: (): boolean => s.selectedIds().length > 0,
        /** The selected regions' mode when they share one, else the next regions'. */
        shownMode(list: readonly ImageRedaction[]): RedactMode {
            const ids = s.selectedIds();
            const modes = new Set(list.filter((r) => ids.includes(r.id)).map((r) => r.mode));
            return modes.size === 1 ? [...modes][0] : s.mode();
        },
        /** What the preview draws: the edits' regions as a gesture has them, a region being drawn on top. */
        drawn(list: readonly ImageRedaction[]): readonly ImageRedaction[] {
            const shown = s.live() ?? list;
            const d = s.draft();
            return d ? [...shown, d] : shown;
        },
        dispose,
    };
}

export type Redactor = ReturnType<typeof createRedactor>;
