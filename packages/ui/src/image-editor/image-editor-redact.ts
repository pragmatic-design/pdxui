// pdx-image-editor's redact tool at work (#1859), loaded when the tool first opens: each region is an
// element over the canvas, an item of one core `createTransformable` without rotation, so it is
// focusable, described, moved and resized from the keyboard and removed with Delete. A drag on the
// empty canvas draws a new one. The canvas draws the regions (image-editor-redaction-draw.ts); an item
// is the outlined box that is pressed, focused and named. What the editor reads while the tool is
// closed is image-editor-redactor.ts.
//
// The items speak in stage pixels and the edits in the edit frame. The view only scales, turns by
// quarters and flips (`editTransform`), so a region's box is a rect on the stage too.

import { createTransformable, effect, type TransformChange } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';
import type { ImageEdits, ImageRect, ImageRedaction } from './image-editor-edits';
import { applyTransform, invertTransform, mapRect, type Transform } from './image-editor-geometry';
import type { RedactAction, RedactorOptions, RedactorState } from './image-editor-redactor';

/** A drag shorter than this, in stage pixels, is a click: it draws nothing. */
const MIN_DRAG = 3;

const round = (v: number): number => Math.round(v * 100) / 100;

let made = 0;
/** A new region's id, unique in the page. */
export function redactionId(): string {
    made += 1;
    return `r-${Date.now().toString(36)}-${made.toString(36)}`;
}

/** A region's box on the stage. */
export const regionBox = (r: ImageRect, toStage: Transform): ImageRect => mapRect(r, toStage);

/** The region `r` with the box of the stage `box`, taken back to the edit frame. */
export function regionFromBox(r: ImageRedaction, box: ImageRect, toStage: Transform): ImageRedaction {
    const m = mapRect(box, invertTransform(toStage));
    return { ...r, x: round(m.x), y: round(m.y), width: round(m.width), height: round(m.height) };
}

/** `e` with `list` in place of the regions of the same ids; null when nothing changes. */
export function replacedRedactions(e: ImageEdits, list: readonly ImageRedaction[]): ImageEdits | null {
    const by = new Map(list.map((r) => [r.id, r]));
    const redactions = e.redactions.map((r) => by.get(r.id) ?? r);
    return JSON.stringify(redactions) === JSON.stringify(e.redactions) ? null : { ...e, redactions };
}

/** `e` without the regions `ids`; null when none of them is there. */
export function removedRedactions(e: ImageEdits, ids: readonly string[]): ImageEdits | null {
    const redactions = e.redactions.filter((r) => !ids.includes(r.id));
    return redactions.length === e.redactions.length ? null : { ...e, redactions };
}

function style(el: HTMLElement, r: ImageRect): void {
    const s = el.style;
    s.left = `${r.x}px`;
    s.top = `${r.y}px`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
}

/** The tool open on `stage`: its items laid over the image, and what turns each gesture into a step. */
export function createRedactTool(s: RedactorState, o: RedactorOptions, stage: HTMLElement) {
    const box = document.createElement('div');
    box.className = 'pdx-image-editor-redactions';
    stage.querySelector('canvas')?.after(box);
    const els = new Map<string, HTMLElement>();
    let list: readonly ImageRedaction[] = [];
    /** A region just made: selected and focused once it is an item. */
    let focusNext: string | null = null;
    const byEl = (el: HTMLElement) => list.find((r) => r.id === el.dataset.id);

    function changed(changes: TransformChange[]): ImageRedaction[] {
        const t = o.toStage();
        return changes.flatMap((c) => {
            const r = byEl(c.item);
            return r ? [regionFromBox(r, c.rect, t)] : [];
        });
    }

    function made(next: ImageEdits, id: string, name: string): void {
        focusNext = id;
        o.step(next, name);
    }

    const tr = createTransformable(stage, {
        bounds: 'none',
        minSize: { width: 4, height: 4 },
        a11y: {
            roleDescription: o.said('redaction'),
            describe: (r) => {
                const m = mapRect(r, invertTransform(o.toStage()));
                return o.format(o.said('cropSize'), { width: Math.round(m.width), height: Math.round(m.height), x: Math.round(m.x), y: Math.round(m.y) });
            },
            instructions: o.said('redactionInstructions'),
        },
        onChange(changes) {
            for (const c of changes) style(c.item, c.rect);
            const moved = new Map(changed(changes).map((r) => [r.id, r]));
            s.live.set(list.map((r) => moved.get(r.id) ?? r));
        },
        onCommit(changes) {
            s.live.set(null);
            const first = changes[0];
            const how = first.rect.width !== first.from.width || first.rect.height !== first.from.height ? 'resizeRedaction' : 'moveRedaction';
            const next = changed(changes);
            if (next.length) o.step(replacedRedactions(o.edits(), next), how);
        },
        onRemove: (items) => o.step(removedRedactions(o.edits(), items.map((el) => el.dataset.id!)), 'deleteRedaction'),
    });
    const stopSelect = effect(() => {
        s.selectedIds.set(tr.selection().map((el) => el.dataset.id!));
    });

    function item(r: ImageRedaction): HTMLElement {
        let el = els.get(r.id);
        if (!el) {
            el = document.createElement('div');
            el.className = 'pdx-image-editor-redaction';
            el.setAttribute('data-part', 'redaction');
            el.setAttribute('role', 'img');
            el.dataset.id = r.id;
            els.set(r.id, el);
        }
        el.dataset.mode = r.mode;
        el.setAttribute('aria-label', o.said(r.mode === 'pixelate' ? 'pixelatedRegion' : 'filledRegion'));
        return el;
    }

    function select(id: string): void {
        const el = els.get(id);
        if (!el) return;
        tr.select([el]);
        el.focus({ preventScroll: true });
    }

    /** The middle of the view in the edit frame, and a quarter of the view's shorter side there. */
    function viewCentre(): { x: number; y: number; side: number } {
        const t = o.toStage();
        const [x, y] = applyTransform(invertTransform(t), stage.clientWidth / 2, stage.clientHeight / 2);
        return { x, y, side: Math.min(stage.clientWidth, stage.clientHeight) / 4 / Math.hypot(t[0], t[1]) };
    }

    function act(d: RedactAction): void {
        const e = o.edits();
        if (d.action === 'add') {
            const { x, y, side } = viewCentre();
            const r: ImageRedaction = { id: redactionId(), mode: s.mode.peek(), x: round(x - side), y: round(y - side / 2), width: round(side * 2), height: round(side) };
            made({ ...e, redactions: [...e.redactions, r] }, r.id, 'addRedaction');
            return;
        }
        const ids = s.selectedIds.peek();
        if (d.action === 'delete') { o.step(removedRedactions(e, ids), 'deleteRedaction'); return; }
        // A mode chosen changes the selected regions too: one step for them all.
        const picked = e.redactions.filter((r) => ids.includes(r.id) && r.mode !== d.mode);
        if (picked.length) o.step(replacedRedactions(e, picked.map((r) => ({ ...r, mode: d.mode }))), 'redactMode');
    }

    /** A press on the empty image draws a region: the editor takes it before the items' lasso and the pan. */
    function canvasDown(e: PointerEvent): void {
        const canvas = e.currentTarget as HTMLCanvasElement;
        if (e.button !== 0 || !o.source()) return;
        e.preventDefault();
        e.stopPropagation();
        const back = invertTransform(o.toStage());
        const at = canvas.getBoundingClientRect();
        const point = (ev: PointerEvent) => applyTransform(back, ev.clientX - at.left, ev.clientY - at.top);
        const [fx, fy] = point(e);
        const id = redactionId();
        const mode = s.mode.peek();
        canvas.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < MIN_DRAG) return;
            const [x, y] = point(ev);
            s.draft.set({ id, mode, x: round(Math.min(fx, x)), y: round(Math.min(fy, y)), width: round(Math.abs(x - fx)), height: round(Math.abs(y - fy)) });
        };
        const end = (ev: PointerEvent) => {
            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', end);
            canvas.removeEventListener('pointercancel', end);
            const r = s.draft.peek();
            s.draft.set(null);
            if (ev.type === 'pointercancel' || !r) return;
            const ed = o.edits();
            made({ ...ed, redactions: [...ed.redactions, r] }, r.id, 'addRedaction');
        };
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
    }

    return {
        act,
        canvasDown,
        /** Take in the regions now: new ones become items, gone ones leave, the others are placed. */
        sync(next: readonly ImageRedaction[]): void {
            list = next;
            const t = o.toStage();
            const keep = new Set(next.map((r) => r.id));
            for (const [id, el] of els) {
                if (keep.has(id)) continue;
                tr.remove(el);
                el.remove();
                els.delete(id);
            }
            let before: Element | null = null;
            for (const r of next) {
                const el = item(r);
                const rect = regionBox(r, t);
                style(el, rect);
                // Moved only when out of place: moving an element takes its focus away.
                const place: ChildNode | null = before ? before.nextSibling : box.firstChild;
                if (place !== el) box.insertBefore(el, place);
                before = el;
                if (tr.rect(el)) tr.setRect(el, rect);
                else tr.add(el, rect);
            }
            const id = focusNext;
            if (id && next.some((r) => r.id === id)) {
                focusNext = null;
                select(id);
            }
        },
        close(): void {
            stopSelect();
            tr.destroy();
            box.remove();
            els.clear();
        },
    };
}

export type RedactTool = ReturnType<typeof createRedactTool>;
