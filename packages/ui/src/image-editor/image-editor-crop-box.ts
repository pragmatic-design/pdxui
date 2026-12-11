// pdx-image-editor's crop box (#1713): the one item of a core `createTransformable` over the stage
// (#1708, #1851). The component speaks in edit-frame pixels; the box turns them into stage pixels and
// back (image-editor-geometry.ts). Loaded when the crop tool first opens, as pdx-dialog loads its
// floating (dialog-floating.ts): an editor that only turns or flips does not carry the transformable.
//
// The dimming outside the box is the box's own shadow (image-editor.css): a gesture moves an element
// and redraws nothing.

import { createTransformable, type TransformRect, type TransformChange } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';
import type { ImageRect } from './image-editor-edits';
import { invertTransform, mapRect, type Transform } from './image-editor-geometry';

export interface CropBoxOptions {
    stage: HTMLElement;
    /** The edit frame to the stage, as the view is now. */
    toStage(): Transform;
    /** What the crop stays inside, in the edit frame: the image, less what straightening cut. */
    limit(): ImageRect;
    /** The end of a gesture or a key, the crop in the edit frame: one step. */
    onCommit(rect: ImageRect): void;
    /** What the box says about itself, from its rect in the edit frame. */
    describe(rect: ImageRect): string;
    roleDescription: string;
    instructions: string;
    /** A round guide. */
    round: boolean;
    /** Enter on the box. */
    onDone(): void;
    /** Escape on the box. */
    onCancel(): void;
}

export interface CropBox {
    el: HTMLElement;
    /** Put the box over `rect` of the edit frame, as the view or the edits moved it. Not a step. */
    place(rect: ImageRect): void;
    /** Hold the box's ratio while it is resized. */
    keepAspect(on: boolean): void;
    destroy(): void;
}

function style(el: HTMLElement, r: TransformRect): void {
    const s = el.style;
    s.left = `${r.x}px`;
    s.top = `${r.y}px`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
}

export function createCropBox(o: CropBoxOptions): CropBox {
    const el = document.createElement('div');
    el.className = o.round ? 'pdx-image-editor-crop pdx-image-editor-crop-round' : 'pdx-image-editor-crop';
    el.setAttribute('data-part', 'crop');
    o.stage.appendChild(el);
    const first = (changes: TransformChange[]) => changes.find((c) => c.item === el)?.rect;
    const toFrame = (r: TransformRect) => mapRect(r, invertTransform(o.toStage()));
    // Read at every frame by the primitive: switching the ratio lock writes here.
    const options = {
        persistentSelection: true,
        keepAspect: false,
        minSize: { width: 8, height: 8 },
        bounds: () => mapRect(o.limit(), o.toStage()),
        a11y: { roleDescription: o.roleDescription, describe: (r: TransformRect) => o.describe(toFrame(r)), instructions: o.instructions },
        onChange(changes: TransformChange[]) {
            const r = first(changes);
            if (r) style(el, r);
        },
        onCommit(changes: TransformChange[]) {
            const r = first(changes);
            if (r) { style(el, r); o.onCommit(toFrame(r)); }
        },
    };
    const t = createTransformable(o.stage, options);
    // The primitive leaves Escape to the caller when the selection is persistent, and Enter is not its.
    const onKey = (e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        if (e.key === 'Enter') o.onDone();
        else o.onCancel();
    };
    el.addEventListener('keydown', onKey);
    let added = false;
    return {
        el,
        place(frameRect) {
            const rect = mapRect(frameRect, o.toStage());
            style(el, rect);
            if (added) { t.setRect(el, rect); return; }
            t.add(el, rect);
            t.select([el]);
            added = true;
        },
        keepAspect(on) { options.keepAspect = on; },
        destroy() {
            el.removeEventListener('keydown', onKey);
            t.destroy();
            el.remove();
        },
    };
}
