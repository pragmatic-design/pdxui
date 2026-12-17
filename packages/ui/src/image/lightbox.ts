// The lightbox of pdx-image (#1612): a full-screen viewer for one image, or for the gallery of the
// images that share a `lightboxGroup`, with zoom and pan and a toolbar.
//
// pdx-image imports it the first time it draws a lightbox trigger, not at load: an image without a
// lightbox never pays for the viewer.
//
// The overlay is the component's own, not pdx-dialog: a full-screen media viewer with its own keyboard.
// It is a modal dialog all the same — a role, a name that follows the image shown, focus moved in,
// kept in, and given back to the image that opened it.

import {
    GLYPH_CLOSE, GLYPH_CHEVRON_LEFT, GLYPH_CHEVRON_RIGHT, GLYPH_PLUS, GLYPH_MINUS, GLYPH_DOWNLOAD, GLYPH_EXTERNAL_LINK,
    glyphElement,
} from '../shared/glyph-data';
import { focusTrap } from '@pdxui/core';
import { uiString, format, uiAttr, uiText } from '../shared/i18n';
import './image-strings';

/** One image the viewer shows. */
export interface LightboxItem {
    /** The source shown: the `<img>`'s, which for an `authSrc` image is the `blob:` URL it fetched. */
    src: string;
    alt: string;
    caption: string;
}

/** Fit is 1; the most the viewer enlarges. */
const MAX_ZOOM = 4;
/** What one `+`, `-` or toolbar press multiplies the zoom by. */
const ZOOM_STEP = 1.5;
/** A double-click or double-tap goes from fit to this, and back. */
const DOUBLE_ZOOM = 2;
/** A horizontal drag longer than this, at fit, pages the gallery. */
const SWIPE_PX = 50;
/** Two taps closer than this in time and space are a double-tap. */
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 30;
/** A pointer that moved less than this is a tap or a click, not a drag. */
const DRAG_PX = 4;

function button(cls: string, label: string, glyph: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pdx-img-lightbox-btn ${cls}`;
    uiAttr(b, 'aria-label', () => uiString('image', label));
    uiAttr(b, 'title', () => uiString('image', label));
    b.append(glyphElement(glyph));
    return b;
}

function link(cls: string, label: string, glyph: string): HTMLAnchorElement {
    const a = document.createElement('a');
    a.className = `pdx-img-lightbox-btn ${cls}`;
    uiAttr(a, 'aria-label', () => uiString('image', label));
    uiAttr(a, 'title', () => uiString('image', label));
    a.append(glyphElement(glyph));
    return a;
}

/**
 * Open the viewer on `items[start]`, and return what closes it. `opener` gets the focus back on close
 * when the focus was in the viewer; `onClose` runs once, however it closed. `imageName` names an image
 * with no alt.
 */
export function openLightbox(
    items: LightboxItem[], start: number, opener: HTMLElement | null, imageName: string, onClose: () => void,
): () => void {
    const gallery = items.length > 1;
    let index = Math.min(Math.max(start, 0), items.length - 1);

    const overlay = document.createElement('div');
    overlay.className = 'pdx-img-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    // The toolbar: the counter, zoom out and in, download, open in a new tab, close.
    const toolbar = document.createElement('div');
    toolbar.className = 'pdx-img-lightbox-toolbar';
    let counter: HTMLElement | null = null;
    if (gallery) {
        counter = document.createElement('span');
        counter.className = 'pdx-img-lightbox-counter';
        counter.setAttribute('aria-live', 'polite');
        toolbar.append(counter);
    }
    const zoomOut = button('pdx-img-lightbox-zoom-out', 'zoomOut', GLYPH_MINUS);
    const zoomIn = button('pdx-img-lightbox-zoom-in', 'zoomIn', GLYPH_PLUS);
    const download = link('pdx-img-lightbox-download', 'download', GLYPH_DOWNLOAD);
    download.setAttribute('download', '');
    const newTab = link('pdx-img-lightbox-new-tab', 'newTab', GLYPH_EXTERNAL_LINK);
    newTab.target = '_blank';
    newTab.rel = 'noopener';
    const closeBtn = button('pdx-img-lightbox-close', 'close', GLYPH_CLOSE);
    toolbar.append(zoomOut, zoomIn, download, newTab, closeBtn);
    overlay.append(toolbar);

    // Previous and next at the sides, the image between them: the stage, which clips the zoomed image.
    const prev = gallery ? button('pdx-img-lightbox-prev', 'previous', GLYPH_CHEVRON_LEFT) : null;
    const next = gallery ? button('pdx-img-lightbox-next', 'next', GLYPH_CHEVRON_RIGHT) : null;
    const stage = document.createElement('div');
    stage.className = 'pdx-img-lightbox-stage';
    const img = document.createElement('img');
    img.draggable = false;
    stage.append(img);
    if (prev) overlay.append(prev);
    overlay.append(stage);
    if (next) overlay.append(next);

    const cap = document.createElement('div');
    cap.className = 'pdx-img-lightbox-caption';
    overlay.append(cap);

    // ── Zoom and pan ──
    // `translate(tx, ty) scale(s)` around the image's centre: a point x from the centre is drawn at
    // t + s·x. Zooming about a point P keeps the point under it where it was: t' = P − (P − t)·s'/s.
    let scale = 1, tx = 0, ty = 0;

    function clampPan(): void {
        // Panning stops where the image's edge meets the stage's: never a gap on a side it covers.
        const maxX = Math.max(0, (img.offsetWidth * scale - stage.clientWidth) / 2);
        const maxY = Math.max(0, (img.offsetHeight * scale - stage.clientHeight) / 2);
        tx = Math.min(maxX, Math.max(-maxX, tx));
        ty = Math.min(maxY, Math.max(-maxY, ty));
    }

    function apply(): void {
        clampPan();
        img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
        overlay.classList.toggle('pdx-img-lightbox-zoomed', scale > 1);
    }

    /** The point (clientX, clientY) from the image's centre, the frame the transform is written in. */
    function fromCentre(clientX: number, clientY: number): [number, number] {
        const r = img.getBoundingClientRect();
        return [clientX - (r.left + r.width / 2 - tx), clientY - (r.top + r.height / 2 - ty)];
    }

    /** Zoom to `to`, between fit and MAX_ZOOM, about a point from the image's centre (its centre by default). */
    function zoomTo(to: number, px = 0, py = 0): void {
        const s = Math.min(MAX_ZOOM, Math.max(1, to));
        // Within a rounding of fit is fit: three steps in and three out come back to exactly 1.
        const next = Math.abs(s - 1) < 1e-6 ? 1 : s;
        tx = px - (px - tx) * (next / scale);
        ty = py - (py - ty) * (next / scale);
        scale = next;
        if (scale === 1) { tx = 0; ty = 0; }
        apply();
    }

    function toggleDouble(clientX: number, clientY: number): void {
        if (scale > 1) zoomTo(1);
        else zoomTo(DOUBLE_ZOOM, ...fromCentre(clientX, clientY));
    }

    // ── The image shown ──
    function show(i: number): void {
        index = (i + items.length) % items.length;
        const item = items[index];
        img.src = item.src;
        img.alt = item.alt;
        cap.textContent = item.caption;
        cap.hidden = !item.caption;
        overlay.setAttribute('aria-label', item.caption || item.alt || imageName);
        if (counter) uiText(counter, () => format(uiString('image', 'counter'), { current: index + 1, total: items.length }));
        download.href = item.src;
        newTab.href = item.src;
        // A new tab cannot open another origin's blob: URL: the button would open a blank page.
        newTab.hidden = item.src.startsWith('blob:');
        scale = 1; tx = 0; ty = 0;
        apply();
    }

    // ── Pointer: pan, pinch, swipe, double-tap ──
    const pointers = new Map<number, { x: number; y: number }>();
    let base = { scale: 1, tx: 0, ty: 0, x: 0, y: 0, dist: 0, mid: [0, 0] as [number, number] };
    let moved = false;
    let pinched = false;
    let lastTap = { t: 0, x: 0, y: 0 };
    let ignoreDblclickUntil = 0;

    function rebase(): void {
        const ps = [...pointers.values()];
        base = { scale, tx, ty, x: ps[0]?.x ?? 0, y: ps[0]?.y ?? 0, dist: 0, mid: [0, 0] };
        if (ps.length === 2) {
            base.dist = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
            base.mid = fromCentre((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2);
        }
    }

    function onPointerDown(e: PointerEvent): void {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        stage.setPointerCapture?.(e.pointerId);
        if (pointers.size === 0) { moved = false; pinched = false; }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) pinched = true;
        rebase();
    }

    function onPointerMove(e: PointerEvent): void {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        p.x = e.clientX; p.y = e.clientY;
        const ps = [...pointers.values()];
        if (ps.length === 2 && base.dist > 0) {
            moved = true;
            const dist = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
            scale = base.scale; tx = base.tx; ty = base.ty;
            zoomTo(base.scale * (dist / base.dist), ...base.mid);
            return;
        }
        const dx = p.x - base.x, dy = p.y - base.y;
        if (Math.abs(dx) > DRAG_PX || Math.abs(dy) > DRAG_PX) moved = true;
        if (scale > 1 && ps.length === 1) {
            tx = base.tx + dx; ty = base.ty + dy;
            apply();
        }
    }

    function onPointerUp(e: PointerEvent): void {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        pointers.delete(e.pointerId);
        if (pointers.size > 0) { rebase(); return; }
        const dx = p.x - base.x, dy = p.y - base.y;
        // A swipe: one pointer, at fit, mostly sideways and long enough.
        if (gallery && !pinched && scale === 1 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
            show(index + (dx < 0 ? 1 : -1));
            return;
        }
        // A double-tap, which a touch screen does not reliably turn into a dblclick.
        if (e.pointerType === 'touch' && !moved) {
            const now = e.timeStamp;
            if (now - lastTap.t < DOUBLE_TAP_MS && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < DOUBLE_TAP_PX) {
                toggleDouble(p.x, p.y);
                lastTap = { t: 0, x: 0, y: 0 };
                ignoreDblclickUntil = now + DOUBLE_TAP_MS * 2;
            } else {
                lastTap = { t: now, x: p.x, y: p.y };
            }
        }
    }

    function onPointerCancel(e: PointerEvent): void {
        pointers.delete(e.pointerId);
        if (pointers.size > 0) rebase();
    }

    function onWheel(e: WheelEvent): void {
        e.preventDefault();
        zoomTo(scale * Math.exp(-e.deltaY * 0.002), ...fromCentre(e.clientX, e.clientY));
    }

    function onDblclick(e: MouseEvent): void {
        if (e.timeStamp < ignoreDblclickUntil) return;
        toggleDouble(e.clientX, e.clientY);
    }

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointercancel', onPointerCancel);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('dblclick', onDblclick);

    // ── Controls ──
    zoomIn.addEventListener('click', () => zoomTo(scale * ZOOM_STEP));
    zoomOut.addEventListener('click', () => zoomTo(scale / ZOOM_STEP));
    prev?.addEventListener('click', () => show(index - 1));
    next?.addEventListener('click', () => show(index + 1));
    closeBtn.addEventListener('click', close);
    // A click on the backdrop closes — not one on the image, the toolbar or a button, and not the
    // click that ends a drag or a pinch.
    overlay.addEventListener('click', (e) => {
        const wasDrag = moved;
        moved = false;
        if (wasDrag) return;
        if (e.target === overlay || e.target === stage) close();
    });

    function onKey(e: KeyboardEvent): void {
        switch (e.key) {
            case 'Escape': close(); break;
            case 'ArrowLeft': if (!gallery) return; show(index - 1); break;
            case 'ArrowRight': if (!gallery) return; show(index + 1); break;
            case 'Home': if (!gallery) return; show(0); break;
            case 'End': if (!gallery) return; show(items.length - 1); break;
            case '+': case '=': zoomTo(scale * ZOOM_STEP); break;
            case '-': zoomTo(scale / ZOOM_STEP); break;
            case '0': zoomTo(1); break;
            default: return;
        }
        e.preventDefault();
    }

    let closed = false;
    function close(): void {
        if (closed) return;
        closed = true;
        const focusWasInside = overlay.contains(document.activeElement);
        trapDispose();
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        onClose();
        if (focusWasInside && opener?.isConnected) opener.focus();
    }

    show(index);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    // Focus goes in and stays: the trap pdx-dialog uses. It does not give the focus back itself:
    // close() does, to the image that opened the viewer, from a pointer click too.
    const trapDispose = focusTrap(overlay, { restoreFocus: false, escapeDeactivates: false });
    closeBtn.focus();
    return close;
}
