import { effect } from '@pdxui/core';
import { uiString } from '../shared/i18n';
import './resize-strings';
import { svgPoint } from '../drawing/drag';
import { svgElements } from './renderer';
import type { Point, Rect } from '../drawing/geometry';
import { lineBetween } from '../drawing/scene';
import { drawLine, translate } from '../drawing/svg';
import type { DiagramNode } from './document';
import type { DiagramTool } from './interaction';
import { previewBounds } from './preview';

export type DiagramCorner = 'nw' | 'ne' | 'se' | 'sw';

export interface DiagramResizeOptions {
    /** Minimum size in document units. Defaults to 32 by 24. */
    minWidth?: number;
    minHeight?: number;
    /** Localise the accessible name of each handle. */
    label?(node: DiagramNode, corner: DiagramCorner): string;
}

const corners: DiagramCorner[] = ['nw', 'ne', 'se', 'sw'];

function resized(box: Rect, corner: DiagramCorner, dx: number, dy: number, minW: number, minH: number): Rect {
    const left = corner[1] === 'w', top = corner[0] === 'n';
    // Imported shapes smaller than the minimum must not jump on a click or a one-axis edit.
    const width = Math.max(Math.min(minW, box.width), box.width + (left ? -dx : dx));
    const height = Math.max(Math.min(minH, box.height), box.height + (top ? -dy : dy));
    return {
        width, height,
        x: left ? box.x + (box.width - width) : box.x,
        y: top ? box.y + (box.height - height) : box.y,
    };
}

/** Four zoom-independent handles for a single unlocked step. Preview locally and commit once. */
export function diagramResize(options: DiagramResizeOptions = {}): DiagramTool {
    const { minWidth = 32, minHeight = 24 } = options;
    if (![minWidth, minHeight].every(v => v > 0 && Number.isFinite(v))) throw new RangeError('minimum-size');
    return ({ view, editor, groups, paths, labels, render, step }) => {
        const { svg, scene, graph } = view;
        const win = svg.ownerDocument.defaultView ?? window;
        return effect(() => {
            const ids = editor.selection();
            if (ids.length !== 1) return;
            const id = ids[0];
            const group = groups.get(id);
            if (!group || !graph.canEdit(id)) return;
            const node = graph.nodes.find(n => n.id === id)!;
            const controller = new AbortController();
            const listen = { signal: controller.signal };
            const make = svgElements(svg);
            const overlay = make('g', {});
            const handles = new Map<DiagramCorner, SVGElement>();
            const createDrag = (corner: DiagramCorner, pointer: number, start: Point) => {
                const original = scene.node(id);
                // The connection tool may detach first if a command interrupts the gesture.
                const preview = previewBounds.get(group);
                const snap = (d: number) => step ? Math.round(d / step) * step : d;
                const connected = graph.links.filter(l => l.from === id || l.to === id);
                const endpoint = (key: string, box: Rect) => key === id ? box : scene.node(key);
                let current: Rect = original;
                let visible = group;
                const show = (box: Rect, restoring = false) => {
                    const next = restoring ? group : render({ ...node, ...box });
                    if (next !== group) {
                        translate(next, box.x, box.y);
                        next.style.pointerEvents = 'none';
                    }
                    if (visible !== next) visible.replaceWith(next);
                    visible = next;
                    for (const edge of connected) {
                        const line = lineBetween(edge, endpoint(edge.from, box), endpoint(edge.to, box));
                        drawLine(paths.get(edge.id)!, line);
                        const text = labels.get(edge.id);
                        if (text) translate(text, (line.start.x + line.end.x) / 2, (line.start.y + line.end.y) / 2);
                    }
                    position(box);
                    preview?.(box);
                };
                return {
                    pointer,
                    preview(point: Point) {
                        const box = resized(original, corner, snap(point.x - start.x), snap(point.y - start.y), minWidth, minHeight);
                        if (box.width === current.width && box.height === current.height) return;
                        current = box;
                        show(box);
                    },
                    finish(save: boolean) {
                        const handle = handles.get(corner)!;
                        if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
                        if (visible === group) return;
                        // A command can move this node during pointer capture. Keep that
                        // newer position and discard our stale pointer delta.
                        const latest = scene.node(id);
                        show(latest, true);
                        if (save && latest === original) commit(current, corner);
                    },
                };
            };
            let drag: ReturnType<typeof createDrag> | undefined;
            function finish(save: boolean) {
                const current = drag;
                drag = undefined;
                current?.finish(save);
            }
            function commit(box: Rect, corner: DiagramCorner) {
                if (editor.resize(id, box.width, box.height, box)) {
                    // A structural edit installs a new set of handles synchronously.
                    svg.querySelector<SVGElement>('[data-resize="' + corner + '"]')?.focus({ preventScroll: true });
                }
            }
            function position(box: Rect) {
                translate(overlay, box.x, box.y);
                for (const [corner, handle] of handles) {
                    translate(handle, corner[1] === 'e' ? box.width : 0, corner[0] === 's' ? box.height : 0);
                }
            }
            function rescale() {
                const m = svg.getScreenCTM();
                if (!m) return;
                const scale = Math.hypot(m.a, m.b);
                if (!scale || !Number.isFinite(scale)) return;
                for (const handle of handles.values()) handle.firstElementChild!.setAttribute('transform', 'scale(' + 1 / scale + ')');
            }
            for (const corner of corners) {
                const handle = make('g', {
                    'data-resize': corner, tabindex: 0, role: 'button',
                    'aria-keyshortcuts': 'ArrowUp ArrowDown ArrowLeft ArrowRight',
                });
                const marker = make('g', {});
                handle.style.cursor = corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize';
                for (const r of [13, 5]) {
                    const rect = make('rect', {
                        x: -r, y: -r, width: 2 * r, height: 2 * r, rx: 2,
                        fill: r === 13 ? 'transparent' : 'var(--pdx-color-surface, white)',
                    });
                    rect.style.touchAction = 'none';
                    if (r === 5) {
                        rect.setAttribute('stroke', 'var(--pdx-color-primary-ink, currentColor)');
                        rect.setAttribute('stroke-width', '2');
                    }
                    marker.append(rect);
                }
                handle.append(marker);
                handles.set(corner, handle);
                overlay.append(handle);
                handle.addEventListener('pointerdown', e => {
                    if (drag || e.button || !e.isPrimary) return;
                    const start = svgPoint(svg, e);
                    if (!start) return;
                    handle.setPointerCapture(e.pointerId);
                    handle.focus({ preventScroll: true });
                    drag = createDrag(corner, e.pointerId, start);
                }, listen);
                handle.addEventListener('keydown', e => {
                    if (drag || e.ctrlKey || e.metaKey || e.altKey) return;
                    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
                    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
                    if (!dx && !dy) return;
                    e.preventDefault();
                    const unit = (step ?? 1) * (e.shiftKey ? 10 : 1);
                    commit(resized(scene.node(id), corner, dx * unit, dy * unit, minWidth, minHeight), corner);
                }, listen);
            }
            // A locale change must not replace the focused handle or cancel a drag.
            const stopLabels = effect(() => {
                for (const [corner, handle] of handles) {
                    handle.setAttribute('aria-label', options.label?.(node, corner) ??
                        uiString('diagram-resize', corner).replaceAll('{name}', () => node.label));
                }
            });
            function preview(event: PointerEvent) {
                if (drag?.pointer !== event.pointerId) return;
                const point = svgPoint(svg, event);
                if (point) drag.preview(point);
                else finish(false);
            }
            // Some touch browsers start scrolling the enclosing scroller for an SVG hit target
            // despite touch-action on its rect. Only the handles own the gesture.
            overlay.addEventListener('touchstart', e => {
                if (e.cancelable) e.preventDefault();
            }, { ...listen, passive: false });
            svg.addEventListener('pointerdown', e => {
                if (!e.isPrimary && e.pointerType === 'touch') finish(false);
            }, listen);
            overlay.addEventListener('pointermove', preview, listen);
            overlay.addEventListener('pointerup', e => {
                if (drag?.pointer !== e.pointerId) return;
                preview(e);
                finish(true);
            }, listen);
            for (const type of ['pointercancel', 'lostpointercapture'] as const) {
                overlay.addEventListener(type, e => {
                    if (drag?.pointer === e.pointerId) finish(false);
                }, listen);
            }
            win.addEventListener('keydown', e => {
                if (drag && e.key === 'Escape') {
                    e.preventDefault();
                    finish(false);
                }
            }, { ...listen, capture: true });
            win.addEventListener('blur', () => finish(false), listen);
            const observer = new MutationObserver(() => {
                if (!drag) overlay.setAttribute('transform', group.getAttribute('transform') ?? '');
            });
            // Keep the handles out of the node's hit box and accessible button subtree.
            observer.observe(group, { attributes: true, attributeFilter: ['transform'] });
            const camera = new MutationObserver(rescale);
            camera.observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
            const size = new ResizeObserver(rescale);
            size.observe(svg);
            svg.append(overlay);
            position(scene.node(id));
            rescale();
            return () => {
                stopLabels();
                controller.abort();
                finish(false);
                observer.disconnect();
                size.disconnect();
                camera.disconnect();
                overlay.remove();
            };
        });
    };
}
