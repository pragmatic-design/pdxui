// pdx-dialog moved by its header and resized by its edges (#1709), through core's createTransformable.
//
// Loaded the first time a dialog with `draggable` or `resizable` opens, so a dialog that is neither
// ships none of it. The backdrop is the surface (fixed over the viewport, so the viewport is the
// bound), the panel its one item, always selected. The dialog renders: the primitive gives rects, and
// this writes them into the panel's custom properties, which dialog.css reads under :state(placed).

import { createTransformable, DEV } from '@pdxui/core';
import type { TransformRect } from '@pdxui/core';
import '@pdxui/design/components/transformable.css';

/** Where a dialog opens: centred, or at a point of the viewport. */
export type DialogPosition = 'center' | { x: number; y: number };

export interface FloatingOptions {
    host: HTMLElement;
    backdrop: HTMLElement;
    panel: HTMLElement;
    draggable: boolean;
    resizable: boolean;
    position: DialogPosition;
    /** Where it is kept between visits, in localStorage. Empty: not kept. */
    stateKey: string;
    /** The panel was placed (true) or given back to the centring (false); `sized` once a resize set its size. */
    onPlaced(placed: boolean, sized: boolean): void;
}

/** What a dialog keeps of its place under its stateKey. */
interface Kept extends TransformRect { sized: boolean }

/** The smallest a resize leaves a dialog: a title, a line of body, a footer. */
const MIN_SIZE = { width: 240, height: 120 };

const storageKey = (key: string) => `pdx-dialog:${key}`;

function readKept(key: string): Kept | null {
    if (!key || typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem(storageKey(key));
    if (!saved) return null;
    try {
        const k = JSON.parse(saved) as Partial<Kept>;
        const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
        return num(k.x) && num(k.y) && num(k.width) && num(k.height)
            ? { x: k.x!, y: k.y!, width: k.width!, height: k.height!, sized: k.sized === true }
            : null;
    } catch (err) {
        if (DEV) console.warn(`[pdx-dialog] the place kept under "${key}" is not JSON and was ignored.`, err);
        return null;
    }
}

function writeKept(key: string, kept: Kept): void {
    if (!key || typeof localStorage === 'undefined') return;
    try {
        localStorage.setItem(storageKey(key), JSON.stringify(kept));
    } catch (err) {
        if (DEV) console.warn(`[pdx-dialog] its place could not be kept under "${key}".`, err);
    }
}

/** `r` moved and shrunk until it is inside a `width` × `height` viewport. */
function inside(r: TransformRect, width: number, height: number): TransformRect {
    const w = Math.min(r.width, width);
    const h = Math.min(r.height, height);
    return { x: Math.min(Math.max(0, r.x), width - w), y: Math.min(Math.max(0, r.y), height - h), width: w, height: h };
}

/** Make an open dialog's panel movable and resizable. Returns what takes it all back. */
export function startFloating(o: FloatingOptions): () => void {
    const { backdrop, panel } = o;
    const view = () => ({ width: backdrop.clientWidth, height: backdrop.clientHeight });
    // Where the centring put it. offset* is layout, so the open animation's scale does not count.
    const centred = { x: panel.offsetLeft, y: panel.offsetTop, width: panel.offsetWidth, height: panel.offsetHeight };
    const kept = readKept(o.stateKey);
    let sized = kept?.sized ?? false;
    const asked = typeof o.position === 'object' && o.position ? { ...centred, x: o.position.x, y: o.position.y } : centred;
    const v = view();
    const start = inside(kept ?? asked, v.width || Infinity, v.height || Infinity);

    const place = (r: TransformRect) => {
        panel.style.setProperty('--_dialog-x', `${Math.round(r.x)}px`);
        panel.style.setProperty('--_dialog-y', `${Math.round(r.y)}px`);
        if (sized) {
            panel.style.setProperty('--_dialog-w', `${Math.round(r.width)}px`);
            panel.style.setProperty('--_dialog-h', `${Math.round(r.height)}px`);
        }
    };
    let last = start;
    const follow = (r: TransformRect) => {
        if (r.width !== last.width || r.height !== last.height) sized = true;
        last = r;
        place(r);
        o.onPlaced(true, sized);
    };

    const t = createTransformable(backdrop, {
        movable: o.draggable,
        resizable: o.resizable,
        moveHandle: '.pdx-dialog-header',
        persistentSelection: true,
        minSize: MIN_SIZE,
        maxSize: v.width && v.height ? v : undefined,
        // The panel is a dialog, and says so: no "movable item", no coordinates read out.
        a11y: { roleDescription: false, describe: false, instructions: false },
        onChange: (changes) => follow(changes[0].rect),
        onCommit: (changes) => {
            follow(changes[0].rect);
            writeKept(o.stateKey, { ...changes[0].rect, sized });
        },
    });
    t.add(panel, start);
    t.select([panel]);
    follow(start);

    // A host written with the attribute draggable="true" is draggable natively too: its drag would
    // carry the whole dialog away as an image. The header's drag is the primitive's.
    const noNativeDrag = (e: DragEvent) => { if (e.target === o.host) e.preventDefault(); };
    o.host.addEventListener('dragstart', noNativeDrag);

    return () => {
        o.host.removeEventListener('dragstart', noNativeDrag);
        t.destroy();
        for (const p of ['--_dialog-x', '--_dialog-y', '--_dialog-w', '--_dialog-h']) panel.style.removeProperty(p);
        o.onPlaced(false, false);
    };
}
