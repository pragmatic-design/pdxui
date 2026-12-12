// pdx-image-editor's annotations as items (#1858): each annotation is an element over the canvas, an item
// of one core `createTransformable` with rotation (#1708, #1851), so it is focusable, described, moved
// and resized from the keyboard and turned with the bracket keys. The canvas draws the annotations
// (image-editor-annotation-draw.ts); an item is the transparent box that is pressed, focused and named.
// Loaded the first time the annotate tool opens, as the crop box is: an editor that never annotates does
// not carry the transformable.
//
// The items speak in stage pixels and the editor in the edit frame: image-editor-annotation-geometry.ts
// turns one into the other at every place and every commit. A text is typed in a textarea laid over it.

import { createTransformable, effect, type TransformChange } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';
import type { ImageAnnotation, ImageRect, ImageTextAnnotation } from './image-editor-edits';
import type { Transform } from './image-editor-geometry';
import { annotationBox, annotationFromBox, boxInFrame, stageScale } from './image-editor-annotation-geometry';

export interface AnnotateLayerOptions {
    stage: HTMLElement;
    /** The edit frame to the stage, as the view is now. */
    toStage(): Transform;
    /** Every frame of a gesture: the annotations as it has them; null when it ends. */
    onLive(list: ImageAnnotation[] | null): void;
    /** The end of a gesture or a key: the annotations it changed, and what it did (`move`, `resize`, `turn`). */
    onCommit(list: ImageAnnotation[], how: 'move' | 'resize' | 'turn'): void;
    /** Delete or Backspace on items. */
    onRemove(ids: string[]): void;
    /** Enter or a double click on a text. */
    onEditText(id: string): void;
    /** The selection changed: the ids selected. */
    onSelect(ids: string[]): void;
    /** What an item is called: its kind, a text's words. */
    name(a: ImageAnnotation): string;
    /** Where an item's box is, in the edit frame's pixels. */
    describe(r: ImageRect): string;
    roleDescription: string;
    instructions: string;
}

export interface AnnotateLayer {
    /** Take in the annotations now: new ones become items, gone ones leave, the others are placed, in drawing order. */
    sync(list: readonly ImageAnnotation[]): void;
    /** Select annotation `id` and give it the focus, or clear the selection. */
    select(id: string | null): void;
    destroy(): void;
}

function style(el: HTMLElement, r: { x: number; y: number; width: number; height: number; rotation?: number }): void {
    const s = el.style;
    s.left = `${r.x}px`;
    s.top = `${r.y}px`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
    s.transform = r.rotation ? `rotate(${r.rotation}deg)` : '';
}

export function createAnnotateLayer(o: AnnotateLayerOptions): AnnotateLayer {
    const box = document.createElement('div');
    box.className = 'pdx-image-editor-annotations';
    o.stage.querySelector('canvas')?.after(box);
    const els = new Map<string, HTMLElement>();
    let list: readonly ImageAnnotation[] = [];
    const byEl = (el: HTMLElement) => list.find((a) => a.id === el.dataset.id);

    /** The annotations the changes leave, those the changes name only. */
    function changed(changes: TransformChange[]): ImageAnnotation[] {
        const t = o.toStage();
        return changes.flatMap((c) => {
            const a = byEl(c.item);
            return a ? [annotationFromBox(a, c.rect, t)] : [];
        });
    }

    const t = createTransformable(o.stage, {
        rotatable: true,
        bounds: 'none',
        minSize: { width: 4, height: 4 },
        a11y: {
            roleDescription: o.roleDescription,
            // The box in the image's pixels, as the crop box says it: a box of the stage, taken back.
            describe: (r) => o.describe(boxInFrame(r, o.toStage())),
            instructions: o.instructions,
        },
        onChange(changes) {
            for (const c of changes) style(c.item, c.rect);
            const moved = new Map(changed(changes).map((a) => [a.id, a]));
            o.onLive(list.map((a) => moved.get(a.id) ?? a));
        },
        onCommit(changes) {
            o.onLive(null);
            const first = changes[0];
            const how = (first.rect.rotation ?? 0) !== (first.from.rotation ?? 0) ? 'turn'
                : first.rect.width !== first.from.width || first.rect.height !== first.from.height ? 'resize' : 'move';
            const next = changed(changes);
            if (next.length) o.onCommit(next, how);
        },
        onRemove: (items) => o.onRemove(items.map((el) => el.dataset.id!)),
    });
    const stopSelect = effect(() => {
        o.onSelect(t.selection().map((el) => el.dataset.id!));
    });

    const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement;
        if (e.key !== 'Enter' || !el.dataset.id || byEl(el)?.kind !== 'text') return;
        e.preventDefault();
        o.onEditText(el.dataset.id);
    };
    const onDouble = (e: MouseEvent) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('.pdx-image-editor-annotation');
        if (el && byEl(el)?.kind === 'text') o.onEditText(el.dataset.id!);
    };
    box.addEventListener('keydown', onKey);
    box.addEventListener('dblclick', onDouble);

    function item(a: ImageAnnotation): HTMLElement {
        let el = els.get(a.id);
        if (!el) {
            el = document.createElement('div');
            el.className = 'pdx-image-editor-annotation';
            el.setAttribute('data-part', 'annotation');
            el.setAttribute('role', 'img');
            el.dataset.id = a.id;
            els.set(a.id, el);
        }
        el.dataset.kind = a.kind;
        el.setAttribute('aria-label', o.name(a));
        return el;
    }

    return {
        sync(next) {
            list = next;
            const tr = o.toStage();
            const keep = new Set(next.map((a) => a.id));
            for (const [id, el] of els) {
                if (keep.has(id)) continue;
                t.remove(el);
                el.remove();
                els.delete(id);
            }
            let before: Element | null = null;
            for (const a of next) {
                const el = item(a);
                const rect = annotationBox(a, tr);
                style(el, rect);
                // In drawing order, so the one drawn on top is the one a press finds. Moved only when
                // out of place: moving an element takes its focus away, and the next key would be lost.
                const place: ChildNode | null = before ? before.nextSibling : box.firstChild;
                if (place !== el) box.insertBefore(el, place);
                before = el;
                if (t.rect(el)) t.setRect(el, rect);
                else t.add(el, rect);
            }
        },
        select(id) {
            const el = id ? els.get(id) : undefined;
            if (!el) { t.clearSelection(); return; }
            t.select([el]);
            el.focus({ preventScroll: true });
        },
        destroy() {
            stopSelect();
            box.removeEventListener('keydown', onKey);
            box.removeEventListener('dblclick', onDouble);
            t.destroy();
            box.remove();
            els.clear();
        },
    };
}

/**
 * A textarea over text annotation `a`, focused: Escape or leaving it ends it with what was typed. The
 * annotation is not drawn meanwhile (the editor leaves it out), the textarea shows its words.
 */
export function editText(stage: HTMLElement, a: ImageTextAnnotation, toStage: Transform, label: string, done: (text: string) => void): () => void {
    const area = document.createElement('textarea');
    area.className = 'pdx-image-editor-text';
    area.setAttribute('data-part', 'annotationText');
    area.setAttribute('aria-label', label);
    area.value = a.text;
    const rect = annotationBox(a, toStage);
    style(area, { ...rect, width: Math.max(rect.width, 48), height: Math.max(rect.height, 24) });
    const scale = stageScale(toStage);
    area.style.font = `${a.bold ? 'bold ' : ''}${a.fontSize * scale}px ${a.fontFamily}`;
    area.style.color = a.color;
    let ended = false;
    const end = () => {
        if (ended) return;
        ended = true;
        area.removeEventListener('blur', end);
        const text = area.value;
        area.remove();
        done(text);
    };
    area.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        end();
    });
    area.addEventListener('blur', end);
    // A press in it places the caret: it is not the stage's, which would start a lasso or a pan.
    area.addEventListener('pointerdown', (e) => e.stopPropagation());
    stage.appendChild(area);
    area.focus({ preventScroll: true });
    return end;
}
