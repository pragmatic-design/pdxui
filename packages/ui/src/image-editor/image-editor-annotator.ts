// pdx-image-editor's annotate tool (#1858), the part the editor reads whether the tool is open or not:
// what the panel chose to draw, what is selected, a gesture or draft in progress, and what the preview
// draws from them. The editor owns the edits and the history. Turning each gesture and action into one
// step of them is image-editor-annotate-tool.ts, loaded when the tool first opens; the drawing is
// image-editor-annotation-draw.ts.

import { signal, type Signal } from '@pdxui/core';
import type { ImageAnnotation, ImageEdits } from './image-editor-edits';
import type { Size, Transform } from './image-editor-geometry';
import { createImageCache } from './image-editor-annotation-draw';
import type { AnnotateMode } from './image-editor-annotation-steps';
import type { AnnotateTool } from './image-editor-annotate-tool';

/** What the annotate panel asks for (image-editor-annotate-panel.pdx). */
export type AnnotateAction =
    | { action: 'mode'; mode: AnnotateMode }
    | { action: 'add' }
    | { action: 'layer'; id: string; key: 'hidden' | 'locked' | 'select' }
    | { action: 'image'; src: string }
    | { action: 'set'; patch: Record<string, unknown> }
    | { action: 'angle'; degrees: number }
    | { action: 'delete' | 'duplicate' | 'forward' | 'backward' };

export interface AnnotatorOptions {
    host(): HTMLElement;
    stage(): HTMLElement | null;
    /** The edits as committed now, unread by any effect. */
    edits(): ImageEdits;
    source(): Size | null;
    step(next: ImageEdits | null, name: string): void;
    /** The edit frame to the stage, as the view is now. */
    toStage(): Transform;
    said(key: string): string;
    format(text: string, values: Record<string, string | number>): string;
    failed(error: unknown): void;
}

/** The annotator's state, which the open tool writes. */
export interface AnnotatorState {
    mode: Signal<AnnotateMode>;
    selectedIds: Signal<string[]>;
    /** The annotations as a gesture on the items has them, while it runs. */
    live: Signal<ImageAnnotation[] | null>;
    /** A shape being drawn, or a new text being typed. */
    draft: Signal<ImageAnnotation | null>;
    /** The text being typed in, left out of the drawing while the textarea shows it. */
    editing: Signal<string | null>;
}

/** The component string of a kind's name. */
export const kindKey = (kind: ImageAnnotation['kind'] | AnnotateMode): string => (kind === 'image' ? 'picture' : kind);

export function createAnnotator(o: AnnotatorOptions) {
    const s: AnnotatorState = {
        mode: signal<AnnotateMode>('select'),
        selectedIds: signal<string[]>([]),
        live: signal<ImageAnnotation[] | null>(null),
        draft: signal<ImageAnnotation | null>(null),
        editing: signal<string | null>(null),
    };
    const picturesReady = signal(0);
    const images = createImageCache(() => picturesReady.set(picturesReady.peek() + 1));
    /** The tool's chunk, loaded and laid over the stage; a signal, so the items are placed once it is. */
    const tool = signal<AnnotateTool | null>(null);
    /** The tool being loaded for the tool open now; null while it is closed. */
    let loading: Promise<AnnotateTool | null> | null = null;

    /**
     * The annotations now, as an undo, a step or the view moved them. Read in an effect: it reads the
     * tool, so the effect runs again once the tool has loaded, and from then on the view its items
     * are placed by (#1859: before, a zoom after the load did not move them).
     */
    function sync(list: readonly ImageAnnotation[]): void {
        tool()?.sync(list);
    }

    return {
        mode: s.mode,
        /**
         * One of the panel's actions. Choosing what to draw needs no tool. The rest is the tool's: one asked
         * before its chunk has loaded waits for it, rather than being lost.
         */
        act(d: AnnotateAction): void {
            if (d.action === 'mode') s.mode.set(d.mode);
            else if (tool.peek()) tool.peek()!.act(d);
            else void loading?.then((t) => t?.act(d));
        },
        /** A press on the image while the tool is open. */
        canvasDown(e: PointerEvent): void {
            tool.peek()?.canvasDown(e);
        },
        /** The one annotation selected, or null. */
        selected(list: readonly ImageAnnotation[]): ImageAnnotation | null {
            const ids = s.selectedIds();
            return ids.length === 1 ? list.find((a) => a.id === ids[0] && !a.locked && !a.hidden) ?? null : null;
        },
        /** What the preview draws: the edits' annotations as a gesture has them, the text being typed left out, a draft on top. */
        drawn(list: readonly ImageAnnotation[]): readonly ImageAnnotation[] {
            picturesReady();
            const shown = (s.live() ?? list).filter((a) => a.id !== s.editing());
            const d = s.draft();
            return d && d.kind !== 'text' ? [...shown, d] : shown;
        },
        images,
        /** The tool opened on `stage`: its items laid over the image. Returns what closes it. */
        open(stage: HTMLElement): () => void {
            let closed = false;
            loading = import('./image-editor-annotate-tool').then(({ createAnnotateTool }) => {
                if (closed) return null;
                const made = createAnnotateTool(s, o, stage);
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
                s.editing.set(null);
                s.selectedIds.set([]);
            };
        },
        sync,
    };
}

export type Annotator = ReturnType<typeof createAnnotator>;
