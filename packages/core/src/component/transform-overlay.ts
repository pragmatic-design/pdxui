// What createTransformable (#1708) draws on its surface: a frame around each selected item with its
// handles, the guides of a snap, and the lasso. These are the primitive's own elements, so it places
// them; the items are the caller's, and it never styles them. The look is in
// @pdxui/design/components/transformable.css.
//
// The frames are aria-hidden: a handle is a pointer affordance, and the keyboard does what it does on
// the focused item itself.

import { RESIZE_HANDLES, type TransformRect, type SnapGuide } from './transform-geometry';

/** Place an element of ours over a rect of the surface, rotated as the rect is. */
export function placeOver(el: HTMLElement, r: TransformRect): void {
    el.style.left = `${r.x}px`;
    el.style.top = `${r.y}px`;
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
    el.style.transform = r.rotation ? `rotate(${r.rotation}deg)` : '';
}

/** A frame for one selected item; with `handles`, the resize points and, if asked, the rotation one. */
export function createFrame(handles: { resize: boolean; rotate: boolean }): HTMLElement {
    const frame = document.createElement('div');
    frame.className = 'pdx-transform-frame';
    frame.setAttribute('aria-hidden', 'true');
    const add = (name: string) => {
        const h = document.createElement('span');
        h.className = 'pdx-transform-handle';
        h.dataset.handle = name;
        frame.appendChild(h);
    };
    if (handles.resize) for (const h of RESIZE_HANDLES) add(h);
    if (handles.rotate) add('rotate');
    return frame;
}

/** Draw the guides of a snap, replacing those drawn before; none removes them. */
export function drawGuides(surface: HTMLElement, guides: readonly SnapGuide[]): void {
    for (const old of surface.querySelectorAll(':scope > .pdx-transform-guide')) old.remove();
    for (const g of guides) {
        const line = document.createElement('div');
        line.className = 'pdx-transform-guide';
        line.dataset.axis = g.axis;
        line.setAttribute('aria-hidden', 'true');
        if (g.axis === 'x') line.style.left = `${g.at}px`;
        else line.style.top = `${g.at}px`;
        surface.appendChild(line);
    }
}

/** The lasso's rect from where the pointer went down to where it is now. */
export function lassoRect(a: { x: number; y: number }, b: { x: number; y: number }): TransformRect {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/** Whether two boxes overlap. */
export function intersects(a: { left: number; top: number; right: number; bottom: number }, b: TransformRect): boolean {
    return a.left < b.x + b.width && a.right > b.x && a.top < b.y + b.height && a.bottom > b.y;
}
