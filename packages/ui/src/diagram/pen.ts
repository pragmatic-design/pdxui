import { effect } from '@pdxui/core';
import { svgPoint } from '../drawing/drag';
import type { Point } from '../drawing/geometry';
import type { Whiteboard } from './board';
import type { DiagramTool } from './interaction';
import { svgElements } from './renderer';

/** Capture one freehand stroke per gesture. Bind enabled to a signal for a tool switch. */
export function whiteboardPen(board: Whiteboard, enabled: () => boolean, label: string): DiagramTool {
    return ({ view }) => effect(() => {
        if (!enabled()) return;
        const { svg } = view;
        const win = svg.ownerDocument.defaultView ?? window;
        const controller = new AbortController();
        const listen = { capture: true, signal: controller.signal };
        const preview = svgElements(svg)('polyline', {
            fill: 'none', stroke: 'var(--pdx-color-primary-ink, currentColor)', 'vector-effect': 'non-scaling-stroke',
            'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'pointer-events': 'none',
        });
        const { cursor, touchAction } = svg.style;
        svg.style.cursor = 'crosshair';
        svg.style.touchAction = 'none';
        let active: { id: number; inverse: DOMMatrix; samples: Point[] } | undefined;

        function cancel() {
            if (!active) return;
            const { id } = active;
            active = undefined;
            if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
            preview.remove();
            preview.points.clear();
        }
        function append(e: PointerEvent) {
            if (active?.id !== e.pointerId) return;
            const p = svgPoint(svg, e, active.inverse);
            if (!p) return;
            const last = active.samples.at(-1);
            if (last && last.x === p.x && last.y === p.y) return;
            active.samples.push(p);
            const point = svg.createSVGPoint();
            point.x = p.x;
            point.y = p.y;
            preview.points.appendItem(point);
        }
        svg.addEventListener('pointerdown', e => {
            if (e.button || e.target instanceof HTMLTextAreaElement) return;
            e.stopImmediatePropagation();
            if (!e.isPrimary || active) return cancel();
            const inverse = svg.getScreenCTM()?.inverse();
            if (!inverse) return;
            e.preventDefault();
            svg.setPointerCapture(e.pointerId);
            active = { id: e.pointerId, inverse, samples: [] };
            svg.append(preview);
            append(e);
        }, listen);
        svg.addEventListener('pointermove', e => {
            if (active?.id !== e.pointerId) return;
            for (const sample of e.getCoalescedEvents?.() ?? []) append(sample);
            append(e);
        }, listen);
        svg.addEventListener('pointerup', e => {
            if (active?.id !== e.pointerId) return;
            append(e);
            const { samples } = active;
            cancel();
            if (samples.length) board.stroke(samples, label);
        }, listen);
        for (const name of ['pointercancel', 'lostpointercapture'] as const) {
            svg.addEventListener(name, e => { if (active?.id === e.pointerId) cancel(); }, listen);
        }
        win.addEventListener('blur', cancel, listen);
        win.addEventListener('keydown', e => {
            if (active && e.key === 'Escape') { e.preventDefault(); cancel(); }
        }, listen);
        return () => {
            controller.abort();
            cancel();
            svg.style.cursor = cursor;
            svg.style.touchAction = touchAction;
        };
    });
}
