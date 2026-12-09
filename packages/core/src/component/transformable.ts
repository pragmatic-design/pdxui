// createTransformable (#1708): select, move, resize and rotate items on a surface, with the keyboard
// and the pointer, bounds, snapping and undo. The shared base of the things that sit on a surface: a
// floating window, a crop rectangle, a field on a PDF page, a dashboard tile.
//
// The caller renders. An item is an element the caller places from its rect; the primitive keeps the
// rects, tells the caller a new one every frame of a gesture (`onChange`) and once at its end
// (`onCommit`), and writes no style on an item. What it draws (frames, handles, guides, the lasso) is
// its own, in transform-overlay.ts; the geometry is in transform-geometry.ts.

import { signal } from '../reactivity/signal';
import type { Dispose, ReadonlySignal } from '../utils/types';
import type { History } from '../data/history';
import { announce } from '../a11y/announcer';
import { offscreenInstructions, describedBy } from '../a11y/instructions';
import {
    moveRect, resizeRect, clampRect, clampResize, snapRect, insideBounds, boundingBox,
    type TransformRect, type TransformHandle, type Size, type SnapOptions,
} from './transform-geometry';
import { placeOver, createFrame, drawGuides, lassoRect, intersects } from './transform-overlay';
import { startPointerGesture, type PointerGesture } from './transform-pointer';

export type { TransformRect, TransformHandle, SnapOptions, SnapGuide, Size } from './transform-geometry';

/** One item's rect at the end of a step, and what it was before it. */
export interface TransformChange {
    item: HTMLElement;
    rect: TransformRect;
    from: TransformRect;
}

export interface TransformableA11yOptions {
    /** `aria-roledescription` on each item. `false` to set none. Default: 'movable item'. */
    roleDescription?: string | false;
    /** The sentence that says where an item is. Default: 'x 12, y 34, 56 by 78' (and its rotation). */
    describe?: (rect: TransformRect) => string;
    /** Off-screen instructions, pointed at by `aria-describedby`. `false` to set none. */
    instructions?: string | false;
}

export interface TransformableOptions {
    /** Items can be resized: handles and Alt+arrows. Default true. */
    resizable?: boolean;
    /** A rotation handle on a single selected item. Default false. */
    rotatable?: boolean;
    /** A resize keeps the item's width-to-height ratio. */
    keepAspect?: boolean;
    minSize?: Size;
    maxSize?: Size;
    /** `'surface'` keeps every item inside the surface's client box. Default 'surface'. */
    bounds?: 'surface' | 'none';
    snap?: SnapOptions;
    /** Each completed move, resize or rotation becomes one entry of it. */
    history?: History;
    /** Every frame of a pointer gesture, with the rects so far. */
    onChange?: (changes: TransformChange[]) => void;
    /** At the end of each step (a gesture, a key, an undo): the rects to render. */
    onCommit?: (changes: TransformChange[]) => void;
    /**
     * A selector, inside an item, for the part a pointer moves it by: a window's title bar. Default:
     * the whole item. A press on a field, a button or editable text inside an item is always its own.
     */
    moveHandle?: string;
    /** Delete or Backspace on a selected item: the items to remove. The caller removes them. */
    onRemove?: (items: HTMLElement[]) => void;
    a11y?: TransformableA11yOptions;
}

export interface Transformable {
    /** Put an element under the primitive, at its rect. It becomes focusable. */
    add(item: HTMLElement, rect: TransformRect): void;
    /** Take an element out, as its caller removes it. */
    remove(item: HTMLElement): void;
    /** An item's rect. */
    rect(item: HTMLElement): TransformRect | undefined;
    /** Set an item's rect from outside, as a form beside it does. Not a history entry. */
    setRect(item: HTMLElement, rect: TransformRect): void;
    /** The selected items, in the order they were selected. */
    selection: ReadonlySignal<HTMLElement[]>;
    select(items: HTMLElement[]): void;
    clearSelection(): void;
    destroy: Dispose;
}

const DEFAULT_INSTRUCTIONS = 'Arrow keys move the item; with Shift, further. Alt with the arrow keys resizes it. Delete removes it, Escape clears the selection.';

/** The default sentence for a rect: rounded, as a screen reader should say it. */
function describeRect(r: TransformRect): string {
    const n = (v: number) => Math.round(v);
    const base = `x ${n(r.x)}, y ${n(r.y)}, ${n(r.width)} by ${n(r.height)}`;
    return r.rotation ? `${base}, rotated ${n(r.rotation)} degrees` : base;
}

const same = (a: TransformRect, b: TransformRect) =>
    a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && (a.rotation ?? 0) === (b.rotation ?? 0);

let nextId = 0;

interface ItemState {
    rect: TransformRect;
    descId: string | null;
    addedTabIndex: boolean;
}

/** Make the items of `surface` selectable, movable and resizable. See {@link TransformableOptions}. */
export function createTransformable(surface: HTMLElement, options: TransformableOptions = {}): Transformable {
    const items = new Map<HTMLElement, ItemState>();
    const frames = new Map<HTMLElement, HTMLElement>();
    const selection = signal<HTMLElement[]>([]);
    const resizable = options.resizable !== false;
    const a11y = options.a11y ?? {};
    const describe = a11y.describe ?? describeRect;
    const instructionsId = a11y.instructions === false
        ? null
        : offscreenInstructions('pdx-transformable-instructions', a11y.instructions ?? DEFAULT_INSTRUCTIONS);
    let gesture: PointerGesture | null = null;

    surface.setAttribute('data-pdx-transform-surface', '');

    const bounds = (): Size | null => options.bounds === 'none' ? null : { width: surface.clientWidth, height: surface.clientHeight };
    const limits = () => ({ minSize: options.minSize, maxSize: options.maxSize, keepAspect: options.keepAspect });

    function renderFrames(): void {
        const sel = selection.peek();
        for (const [item, frame] of frames) {
            if (!sel.includes(item)) { frame.remove(); frames.delete(item); }
        }
        const single = sel.length === 1;
        for (const item of sel) {
            const state = items.get(item);
            if (!state) continue;
            let frame = frames.get(item);
            const handles = { resize: single && resizable, rotate: single && !!options.rotatable };
            const has = frame?.querySelector('[data-handle]') != null;
            if (frame && has !== (handles.resize || handles.rotate)) { frame.remove(); frame = undefined; }
            if (!frame) {
                frame = createFrame(handles);
                surface.appendChild(frame);
                frames.set(item, frame);
            }
            placeOver(frame, state.rect);
        }
    }

    function setSelection(next: HTMLElement[]): void {
        const prev = selection.peek();
        if (next.length === prev.length && next.every((el, i) => el === prev[i])) return;
        selection.set(next);
        renderFrames();
    }

    /** Write rects to the state and the frames; no event. */
    function place(rects: Map<HTMLElement, TransformRect>): void {
        for (const [item, rect] of rects) {
            const state = items.get(item);
            if (state) state.rect = rect;
        }
        renderFrames();
    }

    function describeItem(item: HTMLElement): void {
        const state = items.get(item);
        if (state?.descId) offscreenInstructions(state.descId, describe(state.rect));
    }

    /** End a step: tell the caller, update what is said, record it. Nothing when nothing moved. */
    function commit(changes: TransformChange[], label: string, spoken: HTMLElement | null): void {
        const moved = changes.filter((c) => !same(c.from, c.rect));
        if (moved.length === 0) return;
        const apply = (list: TransformChange[]) => {
            place(new Map(list.map((c) => [c.item, c.rect])));
            for (const c of list) describeItem(c.item);
            options.onCommit?.(list);
        };
        apply(moved);
        if (spoken) announce(describe(items.get(spoken)!.rect));
        options.history?.push({
            label,
            undo: () => apply(moved.map((c) => ({ item: c.item, rect: c.from, from: c.rect }))),
            redo: () => apply(moved),
        });
    }

    /** The selection moved by (dx, dy) as one group, held inside the bounds. */
    function moveGroup(sel: HTMLElement[], start: Map<HTMLElement, TransformRect>, dx: number, dy: number, snapping: boolean): { rects: Map<HTMLElement, TransformRect>; guides: ReturnType<typeof snapRect>['guides'] } {
        const boxes = sel.map((el) => boundingBox(start.get(el)!));
        const group: TransformRect = {
            x: Math.min(...boxes.map((b) => b.left)), y: Math.min(...boxes.map((b) => b.top)),
            width: Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left)),
            height: Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top)),
        };
        let moved = moveRect(group, dx, dy);
        let guides: ReturnType<typeof snapRect>['guides'] = [];
        if (snapping && options.snap) {
            const others = [...items].filter(([el]) => !sel.includes(el)).map(([, s]) => s.rect);
            ({ rect: moved, guides } = snapRect(moved, options.snap, others, bounds(), 'move'));
        }
        const b = bounds();
        if (b) moved = clampRect(moved, b);
        const ddx = moved.x - group.x;
        const ddy = moved.y - group.y;
        return { rects: new Map(sel.map((el) => [el, moveRect(start.get(el)!, ddx, ddy)])), guides };
    }

    /** One item resized from a handle by a delta, with limits, snapping and bounds. */
    function resizeOne(item: HTMLElement, start: TransformRect, h: TransformHandle, dx: number, dy: number, last: TransformRect, snapping: boolean): { rect: TransformRect; guides: ReturnType<typeof snapRect>['guides'] } {
        const raw = resizeRect(start, h, dx, dy, limits());
        let rect = raw;
        let guides: ReturnType<typeof snapRect>['guides'] = [];
        if (snapping && options.snap && !options.keepAspect) {
            const others = [...items].filter(([el]) => el !== item).map(([, s]) => s.rect);
            const snapped = snapRect(raw, options.snap, others, bounds(), h);
            const min = options.minSize ?? { width: 1, height: 1 };
            if (snapped.rect.width >= min.width && snapped.rect.height >= min.height) ({ rect, guides } = snapped);
        }
        const b = bounds();
        if (b) {
            rect = clampResize(rect, h, b);
            if (!insideBounds(rect, b)) return { rect: last, guides: [] };
        }
        return { rect, guides };
    }

    function changesFrom(start: Map<HTMLElement, TransformRect>, now: Map<HTMLElement, TransformRect>): TransformChange[] {
        return [...now].map(([item, rect]) => ({ item, rect, from: start.get(item)! }));
    }

    // ─── Keyboard ────────────────────────────────────────────────────

    const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

    function onKeydown(e: KeyboardEvent): void {
        const item = e.target as HTMLElement;
        if (!items.has(item) || e.ctrlKey || e.metaKey || gesture) return;
        if (e.key === 'Escape') {
            if (selection.peek().length === 0) return;
            e.preventDefault();
            setSelection([]);
            return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
            if (!options.onRemove) return;
            e.preventDefault();
            options.onRemove(selection.peek().includes(item) ? selection.peek() : [item]);
            return;
        }
        const dir = ARROWS[e.key];
        if (!dir) return;
        if (e.altKey && !resizable) return;
        e.preventDefault();
        if (!selection.peek().includes(item)) setSelection([item]);
        const grid = options.snap?.grid;
        const start = items.get(item)!.rect;
        if (e.altKey) {
            const step = e.shiftKey ? grid || 10 : 1;
            const h: TransformHandle = dir[0] !== 0 ? 'e' : 's';
            const { rect } = resizeOne(item, start, h, dir[0] * step, dir[1] * step, start, false);
            commit([{ item, rect, from: start }], 'Resize', item);
            return;
        }
        const sel = selection.peek();
        const starts = new Map(sel.map((el) => [el, items.get(el)!.rect]));
        let dx = dir[0];
        let dy = dir[1];
        if (e.shiftKey) {
            // Shift steps 10 px, or to the next line of the grid in that direction.
            const lead = boundingBox(start);
            const toLine = (v: number, d: number) => grid ? (d > 0 ? (Math.floor(v / grid) + 1) * grid : (Math.ceil(v / grid) - 1) * grid) - v : d * 10;
            dx = dir[0] ? toLine(lead.left, dir[0]) : 0;
            dy = dir[1] ? toLine(lead.top, dir[1]) : 0;
        }
        const { rects } = moveGroup(sel, starts, dx, dy, false);
        commit(changesFrom(starts, rects), 'Move', item);
    }

    // ─── Pointer ─────────────────────────────────────────────────────

    const itemOf = (target: EventTarget | null): HTMLElement | null => {
        let el = target as HTMLElement | null;
        while (el && el !== surface) {
            if (items.has(el)) return el;
            el = el.parentElement;
        }
        return null;
    };

    /** Whether a press on `target` inside `item` moves it: not on a control, and on the move handle if any. */
    function movesBy(item: HTMLElement, target: HTMLElement): boolean {
        const control = target.closest('input, textarea, select, button, a[href], [contenteditable=""], [contenteditable="true"]');
        if (control && item.contains(control) && control !== item) return false;
        if (!options.moveHandle) return true;
        const grip = target.closest(options.moveHandle);
        return grip != null && item.contains(grip);
    }

    function onPointerdown(e: PointerEvent): void {
        if (e.button !== 0 || gesture) return;
        const target = e.target as HTMLElement;
        const handle = target.closest<HTMLElement>('.pdx-transform-handle');
        const frameItem = handle ? [...frames].find(([, f]) => f.contains(handle))?.[0] ?? null : null;
        const item = frameItem ?? itemOf(target);
        if (item && !handle && !movesBy(item, target)) return;
        const sel = selection.peek();
        if (item && !handle) {
            if (e.shiftKey) setSelection(sel.includes(item) ? sel : [...sel, item]);
            else if (!sel.includes(item)) setSelection([item]);
            item.focus({ preventScroll: true });
        }
        e.preventDefault();
        const starts = new Map(selection.peek().map((el) => [el, items.get(el)!.rect]));
        gesture = startPointerGesture(surface, e, {
            onFrame(p, d) {
                if (handle && frameItem) {
                    const start = starts.get(frameItem)!;
                    const last = items.get(frameItem)!.rect;
                    let next: { rect: TransformRect; guides: ReturnType<typeof snapRect>['guides'] };
                    if (handle.dataset.handle === 'rotate') next = { rect: rotateTo(start, p, d.shiftKey, last), guides: [] };
                    else next = resizeOne(frameItem, start, handle.dataset.handle as TransformHandle, d.dx, d.dy, last, true);
                    drawGuides(surface, next.guides);
                    place(new Map([[frameItem, next.rect]]));
                    options.onChange?.([{ item: frameItem, rect: next.rect, from: start }]);
                } else if (item) {
                    const { rects, guides } = moveGroup([...starts.keys()], starts, d.dx, d.dy, true);
                    drawGuides(surface, guides);
                    place(rects);
                    options.onChange?.(changesFrom(starts, rects));
                } else {
                    drawLasso(lassoRect(d.origin, p));
                }
            },
            onEnd(p, d, moved) {
                gesture = null;
                drawGuides(surface, []);
                if (handle && frameItem) {
                    const label = handle.dataset.handle === 'rotate' ? 'Rotate' : 'Resize';
                    commit([{ item: frameItem, rect: items.get(frameItem)!.rect, from: starts.get(frameItem)! }], label, null);
                } else if (item) {
                    if (moved) commit(changesFrom(starts, new Map([...starts.keys()].map((el) => [el, items.get(el)!.rect]))), 'Move', null);
                    else if (e.shiftKey && sel.includes(item)) setSelection(sel.filter((el) => el !== item));
                    else if (!e.shiftKey) setSelection([item]);
                } else {
                    drawLasso(null);
                    const box = boundingBox(lassoRect(d.origin, p));
                    const hit = moved ? [...items].filter(([, s]) => intersects(box, s.rect)).map(([el]) => el) : [];
                    setSelection(e.shiftKey ? [...sel, ...hit.filter((el) => !sel.includes(el))] : hit);
                }
            },
            onCancel() {
                gesture = null;
                drawGuides(surface, []);
                drawLasso(null);
                place(starts);
                if (starts.size) options.onChange?.(changesFrom(starts, starts));
            },
        });
    }

    function rotateTo(start: TransformRect, p: { x: number; y: number }, snap15: boolean, last: TransformRect): TransformRect {
        const cx = start.x + start.width / 2;
        const cy = start.y + start.height / 2;
        // The handle sits above the item: pointing straight up is 0°.
        let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
        if (snap15) deg = Math.round(deg / 15) * 15;
        deg = ((deg % 360) + 360) % 360;
        const rect = { ...start, rotation: deg };
        const b = bounds();
        return b && !insideBounds(rect, b) ? last : rect;
    }

    let lasso: HTMLElement | null = null;
    function drawLasso(r: TransformRect | null): void {
        if (!r) { lasso?.remove(); lasso = null; return; }
        if (!lasso) {
            lasso = document.createElement('div');
            lasso.className = 'pdx-transform-lasso';
            lasso.setAttribute('aria-hidden', 'true');
            surface.appendChild(lasso);
        }
        placeOver(lasso, r);
    }

    surface.addEventListener('keydown', onKeydown);
    surface.addEventListener('pointerdown', onPointerdown);

    function unregister(item: HTMLElement): void {
        const state = items.get(item);
        if (!state) return;
        items.delete(item);
        item.removeAttribute('data-pdx-transform-item');
        if (a11y.roleDescription !== false) item.removeAttribute('aria-roledescription');
        if (state.addedTabIndex) item.removeAttribute('tabindex');
        const ids = (item.getAttribute('aria-describedby') ?? '').split(/\s+/)
            .filter((id) => id && id !== state.descId && id !== instructionsId);
        if (ids.length) item.setAttribute('aria-describedby', ids.join(' '));
        else item.removeAttribute('aria-describedby');
        if (state.descId) document.getElementById(state.descId)?.remove();
    }

    return {
        add(item, rect) {
            if (items.has(item)) { this.setRect(item, rect); return; }
            const addedTabIndex = !item.hasAttribute('tabindex');
            if (addedTabIndex) item.tabIndex = 0;
            item.setAttribute('data-pdx-transform-item', '');
            if (a11y.roleDescription !== false) item.setAttribute('aria-roledescription', a11y.roleDescription ?? 'movable item');
            const descId = `pdx-transform-pos-${++nextId}`;
            items.set(item, { rect, descId, addedTabIndex });
            describedBy(item, offscreenInstructions(descId, describe(rect)));
            if (instructionsId) describedBy(item, instructionsId);
        },
        remove(item) {
            unregister(item);
            if (selection.peek().includes(item)) setSelection(selection.peek().filter((el) => el !== item));
        },
        rect: (item) => items.get(item)?.rect,
        setRect(item, rect) {
            if (!items.has(item)) return;
            place(new Map([[item, rect]]));
            describeItem(item);
        },
        selection,
        select: (list) => setSelection(list.filter((el) => items.has(el))),
        clearSelection: () => setSelection([]),
        destroy() {
            gesture?.cancel();
            surface.removeEventListener('keydown', onKeydown);
            surface.removeEventListener('pointerdown', onPointerdown);
            surface.removeAttribute('data-pdx-transform-surface');
            for (const item of [...items.keys()]) unregister(item);
            for (const frame of frames.values()) frame.remove();
            frames.clear();
            drawGuides(surface, []);
            drawLasso(null);
            selection.set([]);
        },
    };
}
