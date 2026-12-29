import { svgPoint } from '../drawing/drag';
import type { Point } from '../drawing/geometry';
import { drawLine, translate } from '../drawing/svg';
import type { DiagramLink, DiagramNode, DiagramPort } from './document';
import type { DiagramTool } from './interaction';
import { previewBounds } from './preview';

type Role = 'input' | 'output' | 'both';
type Connection = Omit<DiagramLink, 'id'>;

export interface DiagramConnectOptions {
    /** Defaults for the live preview and committed link. */
    appearance?: LinkStyle | (() => LinkStyle);
    /** Restrict a port or omit it. By default in/out are directional, other named ports work both ways. */
    role?(node: DiagramNode, port: DiagramPort): Role | false;
    /** Localise the button or explain the port's business meaning. */
    label?(node: DiagramNode, port: DiagramPort, role: Role): string;
    /** Additional eligibility rule, checked on hover and again on release. */
    canConnect?(link: Readonly<Connection>): boolean;
}

type LinkStyle = Pick<DiagramLink, 'route' | 'stroke' | 'arrow' | 'label'>;

interface Handle {
    node: DiagramNode;
    port: DiagramPort;
    role: Role;
    button: SVGGElement;
    ring: SVGCircleElement;
}

const defaults: DiagramPort[] = [{ id: 'in', x: 0, y: 0.5 }, { id: 'out', x: 1, y: 0.5 }];
const ink = 'var(--pdx-color-primary-ink, currentColor)';
const paper = 'var(--pdx-color-surface, white)';

/** Connect by dragging a port, two taps or two keyboard activations. One command per new arrow. */
export function diagramConnect(options: DiagramConnectOptions = {}): DiagramTool {
    // The renderer retains the group of an unchanged node. Reuse its port
    // buttons across link edits and keep independent surfaces isolated.
    const overlays = new WeakMap<SVGSVGElement, SVGGElement>();
    const cache = new WeakMap<SVGGElement, SVGGElement>();
    const handles = new WeakMap<Element, Handle>();
    return ({ view, groups, editor }) => {
        const { svg, scene, graph } = view;
        const doc = svg.ownerDocument;
        const win = doc.defaultView ?? window;
        const controller = new AbortController();
        const listen = { signal: controller.signal };
        const make = <K extends 'g' | 'circle' | 'path'>(tag: K) => doc.createElementNS('http://www.w3.org/2000/svg', tag);
        const previous = overlays.get(svg);
        const overlay = previous ?? make('g');
        const rows = new Map<SVGGElement, SVGGElement>();
        const transforms = new MutationObserver(records => {
            for (const { target } of records) {
                const group = target as SVGGElement;
                rows.get(group)?.setAttribute('transform', group.getAttribute('transform') ?? '');
            }
        });
        // Keep port buttons outside the node button and its bounding box.
        function buttons(node: DiagramNode) {
            const row = make('g');
            row.dataset.ports = node.id;
            for (const port of node.ports?.length ? node.ports : defaults) {
                const role = options.role ? options.role(node, port) :
                    port.id === 'in' ? 'input' : port.id === 'out' ? 'output' : 'both';
                if (!role) continue;
                const button = make('g');
                button.dataset.port = port.id;
                button.tabIndex = 0;
                button.setAttribute('role', 'button');
                const name = port.label ?? (node.ports?.length ? port.id : role);
                button.setAttribute('aria-label', options.label?.(node, port, role) ?? node.label + ' ' + name);
                if (role !== 'input') button.setAttribute('aria-pressed', 'false');
                button.style.cursor = 'crosshair';
                translate(button, node.width * port.x, node.height * port.y);
                const marker = make('g');
                marker.style.transform = 'scale(var(--port-scale, 1))';
                for (const radius of [13, 4]) {
                    const circle = make('circle');
                    circle.setAttribute('r', String(radius));
                    circle.style.touchAction = 'none';
                    if (radius === 13) circle.setAttribute('fill', 'transparent');
                    else {
                        circle.setAttribute('fill', role === 'output' ? ink : paper);
                        circle.setAttribute('stroke', ink);
                        circle.setAttribute('stroke-width', '2');
                    }
                    marker.append(circle);
                }
                button.append(marker);
                row.append(button);
                handles.set(button, { node, port, role, button, ring: marker.firstElementChild as SVGCircleElement });
            }
            return row;
        }
        let cursor = overlay.firstElementChild;
        for (const node of graph.nodes) {
            if (!graph.canEdit(node.id)) continue;
            const group = groups.get(node.id)!;
            let row = cache.get(group);
            if (!row) {
                row = buttons(node);
                cache.set(group, row);
            }
            if (!row.childElementCount) continue;
            const transform = group.getAttribute('transform') ?? '';
            if (row.getAttribute('transform') !== transform) row.setAttribute('transform', transform);
            rows.set(group, row);
            previewBounds.set(group, box => {
                translate(row, box.x, box.y);
                for (const child of row.children) {
                    const { port } = handles.get(child)!;
                    translate(child as SVGGElement, box.width * port.x, box.height * port.y);
                }
            });
            transforms.observe(group, { attributes: true, attributeFilter: ['transform'] });
            if (row === cursor) cursor = row.nextElementSibling;
            else overlay.insertBefore(row, cursor);
        }
        while (cursor) {
            const next = cursor.nextElementSibling;
            cursor.remove();
            cursor = next;
        }
        if (!previous) {
            svg.append(overlay);
            overlays.set(svg, overlay);
        }
        function rescale() {
            const m = svg.getScreenCTM?.();
            if (!m) return;
            const scale = Math.hypot(m.a, m.b);
            if (scale && Number.isFinite(scale)) overlay.style.setProperty('--port-scale', String(1 / scale));
        }
        const camera = new MutationObserver(rescale);
        camera.observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
        const size = new ResizeObserver(rescale);
        size.observe(svg);
        if (!previous) rescale();

        const draft = make('path');
        draft.dataset.connectionPreview = '';
        draft.setAttribute('fill', 'none');
        draft.setAttribute('stroke', ink);
        draft.setAttribute('stroke-width', '2');
        draft.setAttribute('stroke-dasharray', '5 3');
        const appearance = () => typeof options.appearance === 'function' ? options.appearance() : options.appearance;
        const marker = 'url(#' + svg.querySelector('marker')!.id + ')';
        draft.setAttribute('aria-hidden', 'true');
        draft.style.pointerEvents = 'none';
        let source: Handle | undefined;
        let target: Handle | undefined;
        let hovered: Handle | undefined;
        let drag: { id: number; x: number; y: number; moved: boolean; armed: boolean } | undefined;

        function handle(el: EventTarget | null) {
            const button = el instanceof Element && el.closest('[data-port]');
            return button ? handles.get(button) : undefined;
        }
        function point({ node, port }: Handle): Point {
            const box = scene.node(node.id);
            return { x: box.x + box.width * port.x, y: box.y + box.height * port.y };
        }
        function connection(a: Handle, b?: Handle) {
            if (!b || b.role === 'output' || a.node === b.node) return;
            const link: Connection = { arrow: 'end', ...appearance(), from: a.node.id, to: b.node.id };
            if (a.node.ports?.length) link.fromPort = a.port.id;
            if (b.node.ports?.length) link.toPort = b.port.id;
            if (graph.links.some(l => l.from === link.from && l.to === link.to &&
                l.fromPort === link.fromPort && l.toPort === link.toPort)) return;
            if (options.canConnect && !options.canConnect(link)) return;
            return link;
        }
        function highlight(next?: Handle) {
            if (hovered === next) return;
            if (hovered) {
                hovered.button.removeAttribute('aria-disabled');
                hovered.button.removeAttribute('data-target');
                hovered.ring.removeAttribute('stroke');
            }
            hovered = next;
            target = undefined;
            if (!next || !source) return;
            if (connection(source, next)) {
                target = next;
                next.button.dataset.target = '';
                next.ring.setAttribute('stroke', ink);
            } else {
                next.button.setAttribute('aria-disabled', 'true');
                next.ring.setAttribute('stroke', 'var(--pdx-color-danger-ink, currentColor)');
            }
        }
        function preview(next?: Handle, cursor?: Point) {
            if (!source) return;
            highlight(next === source ? undefined : next);
            const end = target ? point(target) : cursor;
            if (!end) return draft.remove();
            if (!draft.parentNode) {
                const { route = 'straight', arrow = 'end', stroke } = appearance() ?? {};
                draft.setAttribute('data-route', route);
                draft.setAttribute('stroke-dasharray', stroke === 'solid' ? 'none' : stroke === 'dotted' ? '1 3' : '5 3');
                for (const side of ['start', 'end']) {
                    draft.setAttribute('marker-' + side, arrow === side || arrow === 'both' ? marker : 'none');
                }
            }
            drawLine(draft, { id: '', start: point(source), end });
            if (!draft.parentNode) overlay.prepend(draft);
        }
        function release() {
            const id = drag?.id;
            drag = undefined;
            if (id !== undefined && overlay.hasPointerCapture(id)) overlay.releasePointerCapture(id);
        }
        function cancel() {
            release();
            draft.remove();
            highlight();
            if (source) {
                source.button.setAttribute('aria-pressed', 'false');
                source.ring.removeAttribute('stroke');
                source.ring.removeAttribute('stroke-dasharray');
                source = undefined;
            }
        }
        function start(next: Handle) {
            source = next;
            next.button.setAttribute('aria-pressed', 'true');
            next.ring.setAttribute('stroke', ink);
            next.ring.setAttribute('stroke-dasharray', '4 3');
        }
        function finish(next?: Handle) {
            const first = source;
            cancel();
            if (!first || !next) return;
            const link = connection(first, next);
            if (!link) return;
            editor.connect(link);
        }
        function activate(next: Handle) {
            if (source) finish(next);
            else if (next.role !== 'input') start(next);
        }
        function hit(e: PointerEvent) {
            const root = svg.getRootNode() as Document | ShadowRoot;
            return handle(root.elementFromPoint(e.clientX, e.clientY));
        }
        svg.addEventListener('pointerdown', e => {
            if (!e.isPrimary || !handle(e.target)) cancel();
        }, listen);
        overlay.addEventListener('pointerdown', e => {
            const next = handle(e.target);
            if (drag || !next || !e.isPrimary || e.button || (!source && next.role === 'input')) return;
            const armed = !!source;
            if (!source) start(next);
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, armed };
            overlay.setPointerCapture(e.pointerId);
            next.button.focus({ preventScroll: true });
            e.preventDefault();
        }, listen);
        overlay.addEventListener('touchstart', e => {
            if (e.cancelable) e.preventDefault();
        }, { ...listen, passive: false });
        overlay.addEventListener('pointermove', e => {
            if (!drag || drag.id !== e.pointerId) return;
            drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 4;
            if (drag.moved) preview(hit(e), svgPoint(svg, e));
        }, listen);
        overlay.addEventListener('pointerup', e => {
            if (!drag || drag.id !== e.pointerId) return;
            if (drag.armed || drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) >= 4) finish(hit(e));
            else release();
        }, listen);
        for (const type of ['pointercancel', 'lostpointercapture'] as const) {
            overlay.addEventListener(type, e => {
                if (drag?.id === e.pointerId) cancel();
            }, listen);
        }
        overlay.addEventListener('click', e => {
            const next = handle(e.target);
            if (!e.detail && next) activate(next);
        }, listen);
        overlay.addEventListener('focusout', () => {
            if (!drag) preview();
        }, listen);
        overlay.addEventListener('focusin', e => {
            if (!drag) preview(handle(e.target));
        }, listen);
        overlay.addEventListener('keydown', e => {
            const next = handle(e.target);
            if (!next || drag || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            if (!e.repeat) activate(next);
        }, listen);
        win.addEventListener('keydown', e => {
            if (source && e.key === 'Escape') {
                e.preventDefault();
                const origin = source.button;
                cancel();
                origin.focus({ preventScroll: true });
            }
        }, { ...listen, capture: true });
        win.addEventListener('blur', cancel, listen);
        svg.addEventListener('focusout', e => {
            if (!drag && !svg.contains(e.relatedTarget as Node | null)) cancel();
        }, listen);
        return rebinding => {
            controller.abort();
            cancel();
            transforms.disconnect();
            for (const group of rows.keys()) {
                previewBounds.delete(group);
                // A caller may retain the disposed surface, including its SVG groups.
                if (!rebinding) cache.delete(group);
            }
            camera.disconnect();
            size.disconnect();
            if (!rebinding) {
                overlays.delete(svg);
                overlay.remove();
            }
        };
    };
}
