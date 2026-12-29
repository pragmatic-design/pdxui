import { wheelZoom } from '../drawing/wheel';
import type { createCamera } from './space';

type Cursor = { x: number; y: number; caption?: HTMLButtonElement };

export function navigateSpace(canvas: HTMLCanvasElement, camera: ReturnType<typeof createCamera>,
    redraw: () => void, tap: (x: number, y: number) => void, fit: () => void,
    pan: HTMLButtonElement, signal: AbortSignal) {
    const plane = canvas.parentElement!;
    const points = new Map<number, Cursor>();
    let original: ReturnType<typeof camera.snapshot>;
    let dragged = false, hold = false, sliding = false;
    const wantsPan = (e: PointerEvent | KeyboardEvent) => e.shiftKey || hold || canvas.hasAttribute('data-hand');
    const listen = { signal };
    function cursor(e: PointerEvent | WheelEvent) {
        const rect = canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    function cancel() {
        hold = false;
        if (points.size) {
            points.clear();
            camera.restore(original);
            redraw();
        }
    }
    function hand(enabled: boolean) {
        pan.setAttribute('aria-pressed', String(enabled));
        canvas.toggleAttribute('data-hand', enabled);
    }
    pan.addEventListener('click', () => hand(!canvas.hasAttribute('data-hand')), listen);
    plane.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.button !== 1 || points.size >= 2) return;
        if (!points.size) {
            original = camera.snapshot();
            dragged = false;
            sliding = !e.altKey && (e.button === 1 || wantsPan(e));
            canvas.focus({ preventScroll: true });
        } else dragged = true;
        // Capture on the canvas even if the pointer starts over a moving caption.
        // Only a tap will activate it. A drag replaces this point on the first move.
        const start: Cursor = cursor(e);
        if (e.button === 0 && e.target !== canvas) start.caption = e.target as HTMLButtonElement;
        canvas.setPointerCapture(e.pointerId);
        points.set(e.pointerId, start);
        e.preventDefault();
    }, listen);
    function move(e: PointerEvent) {
        const before = points.get(e.pointerId);
        if (!before) return;
        const now = cursor(e);
        const dx = now.x - before.x, dy = now.y - before.y;
        if (!dragged && dx * dx + dy * dy < 16 || !dx && !dy) return;
        dragged = true;
        if (points.size === 2) {
            const [a, b] = points.values();
            const other = a === before ? b : a;
            const span = Math.hypot(before.x - other.x, before.y - other.y);
            const next = Math.hypot(now.x - other.x, now.y - other.y);
            if (span > 1 && next > 1) {
                camera.zoom(next / span, (before.x + other.x) / 2, (before.y + other.y) / 2);
            }
            camera.pan(dx / 2, dy / 2);
        } else if (sliding) camera.pan(dx, dy);
        else camera.orbit(dx / 150, dy / 150);
        points.set(e.pointerId, now);
        redraw();
    }
    canvas.addEventListener('pointermove', move, listen);
    canvas.addEventListener('pointerup', e => {
        const p = points.get(e.pointerId);
        if (!p) return;
        move(e);
        points.delete(e.pointerId);
        if (dragged) return;
        if (p.caption) p.caption.click();
        else if (!sliding) tap(p.x, p.y);
    }, listen);
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
        canvas.addEventListener(type, e => { if (points.has(e.pointerId)) cancel(); }, listen);
    }
    wheelZoom(plane, signal, (factor, e) => {
        const p = cursor(e);
        camera.zoom(factor, p.x, p.y);
        redraw();
    }, () => points.size > 0);
    canvas.addEventListener('blur', cancel, listen);
    canvas.addEventListener('keyup', e => { if (e.key === ' ') hold = false; }, listen);
    canvas.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const x = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const y = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (x || y) {
            if (wantsPan(e)) camera.pan(x * 32, y * 32);
            else camera.orbit(x * 0.2, y * 0.2);
        } else if (e.key === 'Home') fit();
        else if (e.key === '+' || e.key === '=') camera.zoom(1.25);
        else if (e.key === '-') camera.zoom(0.8);
        else if (e.key === 'Escape') { cancel(); hand(false); }
        else if (e.key === ' ') hold = true;
        else return;
        e.preventDefault();
        redraw();
    }, listen);
}
