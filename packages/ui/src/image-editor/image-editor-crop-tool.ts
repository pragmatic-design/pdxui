// pdx-image-editor's crop tool (#1713; out of the component's script since #1858): while it is open, the
// crop box over the stage (image-editor-crop-box.ts, loaded on demand), kept on the crop as an undo, a
// zoom or a turn moves it; the ratio chosen; Enter or Done keeping the crop, Escape or Cancel putting
// back the one the tool opened with. The editor owns the edits; every change is one of its steps.

import { effect, signal, type Dispose } from '@pdxui/core';
import type { ImageEdits } from './image-editor-edits';
import { cropLimit, type Size, type Transform } from './image-editor-geometry';
import { loadCropBox, parseAspect } from './image-editor-crop';
import type { CropBox } from './image-editor-crop-box';
import { aspected, cropped, sameCrop } from './image-editor-steps';

export interface CropToolOptions {
    /** The tool is open, on this stage; read in an effect. */
    open(): HTMLElement | null;
    source(): Size | null;
    /** The edits as committed, unread by any effect. */
    edits(): ImageEdits;
    /** The edits as committed, read in an effect. */
    good(): ImageEdits;
    /** The edits now, a drag included. */
    current(): ImageEdits;
    /** The crop is held to a ratio by the editor's `aspect` or a round guide. */
    locked(): boolean;
    round(): boolean;
    toStage(): Transform;
    step(next: ImageEdits | null, name: string): void;
    said(key: string): string;
    format(text: string, values: Record<string, string | number>): string;
    /** The tool closes. */
    close(): void;
}

export function createCropTool(o: CropToolOptions) {
    /** The ratio chosen in the panel. */
    const chosen = signal('free');
    const box = signal<CropBox | null>(null);
    /** The crop the tool had when it opened, which Escape puts back. */
    let entry: ImageEdits['crop'] = null;

    /** Enter or Done: the crop stays, and the cropped image shows. */
    const finish = (): void => o.close();
    /** Escape or Cancel: the crop the tool opened with, as one step. */
    function cancel(): void {
        const e = o.edits();
        if (!sameCrop(e.crop, entry)) o.step({ ...e, crop: entry }, 'cancel');
        finish();
    }
    /** A preset chosen: the crop becomes the largest of its ratio, centred, and keeps it while resized. */
    function choose(a: string): void {
        chosen.set(a);
        const s = o.source();
        if (s) o.step(aspected(o.edits(), s, a), 'crop');
    }

    // The tool open: its box over the stage, gone when it closes.
    const stopBox = effect(() => {
        const stage = o.open();
        if (!stage) return;
        entry = o.edits().crop;
        const close = loadCropBox({
            stage,
            toStage: o.toStage,
            limit: () => cropLimit(o.source()!, o.current().straighten),
            onCommit: (rect) => o.step(cropped(o.edits(), o.source()!, rect), 'crop'),
            describe: (r) => o.format(o.said('cropSize'), { width: Math.round(r.width), height: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }),
            roleDescription: o.said('cropArea'),
            instructions: o.said('cropInstructions'),
            round: o.round(),
            onDone: finish,
            onCancel: cancel,
        }, (made) => box.set(made));
        return () => { close(); box.set(null); };
    });
    // The box follows the crop and the view: an undo, a zoom, a turn.
    const stopPlace = effect(() => {
        const made = box();
        const s = o.source();
        if (!made || !s) return;
        made.place(o.current().crop ?? { x: 0, y: 0, width: s.width, height: s.height });
        made.keepAspect(o.locked() || parseAspect(chosen(), s, o.good().rotation) !== null);
    });

    const dispose: Dispose = () => { stopBox(); stopPlace(); };
    return { chosen, choose, cancel, finish, dispose };
}
