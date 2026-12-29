import type { Point, Rect } from '../drawing/geometry';
import { denseThreshold } from './layout';
import { wheelZoom } from '../drawing/wheel';
import { svgPoint } from '../drawing/drag';
import { attachDiagramTouch } from '../diagram/touch';

export function noteCamera(svg: SVGSVGElement) {
    const controller = new AbortController();
    const listen = { signal: controller.signal };
    let box: Rect = { x: 0, y: 0, width: 1, height: 1 };
    let width = 0, height = 0, dense = false;
    let fitted: Rect | undefined;
    function labels() {
        if (!width || !height) return;
        const scale = Math.min(width / box.width, height / box.height);
        // Project a screen-space caption into SVG units once per zoom, not per note.
        svg.style.fontSize = Math.min(256, Math.max(8, 12.5 / scale)) + 'px';
        svg.style.setProperty('--_kg-ring', 3 / scale + 'px');
        svg.toggleAttribute('data-compact', dense && scale < 0.8);
    }
    function fit(rect: Rect, count: number) {
        fitted = rect;
        dense = count > denseThreshold;
        if (!width || !height) frame(rect, true);
        else reframe();
    }
    function reframe() {
        if (!fitted || !width || !height) return labels();
        // Keep the side captions inside the frame in CSS pixels. A static margin
        // in document units shrinks along with the map on narrow displays.
        const w = Math.max(fitted.width, (fitted.width - 160) / Math.max(0.2, 1 - 126 / width), width / 1.6);
        const h = Math.max(fitted.height, (fitted.height - 108) / Math.max(0.2, 1 - 84 / height), height / 1.6);
        frame({ x: fitted.x + (fitted.width - w) / 2, y: fitted.y + (fitted.height - h) / 2, width: w, height: h }, true);
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
        const size = entries[0]?.contentRect;
        if (!size?.width || !size.height) return;
        width = size.width;
        height = size.height;
        reframe();
    });
    if (svg.parentElement) observer?.observe(svg.parentElement);
    function frame(rect: Rect, automatic = false) {
        const { x, y, width, height } = rect;
        if (!(width > 0 && height > 0) || ![x, y, width, height].every(Number.isFinite)) return;
        if (!automatic) fitted = undefined;
        const resized = box.width !== width || box.height !== height;
        box = rect;
        svg.setAttribute('viewBox', [x, y, width, height].join(' '));
        if (resized || automatic) labels();
    }
    function zoom(factor: number, anchor?: Point) {
        if (!Number.isFinite(factor) || factor <= 0) return;
        const x = anchor?.x ?? box.x + box.width / 2;
        const y = anchor?.y ?? box.y + box.height / 2;
        frame({ x: x + (box.x - x) / factor, y: y + (box.y - y) / factor, width: box.width / factor, height: box.height / factor });
    }
    function centre(point: Point) {
        frame({ ...box, x: point.x - box.width / 2, y: point.y - box.height / 2 });
    }

    const stop = attachDiagramTouch({
        svg, get viewport() { return box; }, set viewport(rect) { frame(rect); },
    });
    let pan: { id: number; inverse: DOMMatrix; start: Point; initial: Rect } | undefined;
    function cancel() {
        if (!pan) return;
        const { initial, id } = pan;
        pan = undefined;
        frame(initial);
        if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
    }
    svg.addEventListener('pointerdown', e => {
        if (e.target !== svg || pan || !e.isPrimary || e.button || e.pointerType === 'touch') return;
        const inverse = svg.getScreenCTM()?.inverse();
        const start = inverse && svgPoint(svg, e, inverse);
        if (!start) return;
        svg.setPointerCapture(e.pointerId);
        pan = { id: e.pointerId, inverse, start, initial: box };
    }, listen);
    function move(e: PointerEvent) {
        if (pan?.id !== e.pointerId) return;
        const point = svgPoint(svg, e, pan.inverse);
        const { start, initial } = pan;
        if (point) frame({ ...initial, x: initial.x + start.x - point.x, y: initial.y + start.y - point.y });
    }
    svg.addEventListener('pointermove', move, listen);
    svg.addEventListener('pointerup', e => {
        if (pan?.id !== e.pointerId) return;
        move(e);
        pan = undefined;
    }, listen);
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
        svg.addEventListener(type, e => { if (pan?.id === e.pointerId) cancel(); }, listen);
    }
    svg.ownerDocument.addEventListener('keydown', e => {
        if (pan && e.key === 'Escape') { e.preventDefault(); cancel(); }
    }, { ...listen, capture: true });
    wheelZoom(svg, controller.signal, (factor, e) => {
        const at = svgPoint(svg, e);
        if (at) zoom(factor, at);
    }, () => !!pan);
    return { fit, centre, zoom, fitted: () => !!fitted, dispose() { observer?.disconnect(); stop(); controller.abort(); cancel(); } };
}
