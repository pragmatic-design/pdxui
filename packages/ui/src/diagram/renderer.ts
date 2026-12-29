import type { Rect, Point } from '../drawing/geometry';
import { svgScene, translate } from '../drawing/svg';
import { diagramGraph, type DiagramDocument, type DiagramGraph, type DiagramLink, type DiagramNode } from './document';
import type { DiagramView, DiagramViewOptions } from './view';

export interface DiagramElements {
    groups: Map<string, SVGGElement>;
    paths: Map<string, SVGPathElement>;
    labels: Map<string, SVGTextElement>;
}

type Paint = (
    svg: SVGSVGElement, graph: DiagramGraph,
    node: (n: DiagramNode) => SVGGElement,
    link: (l: DiagramLink) => SVGPathElement,
    caption: (l: DiagramLink) => SVGTextElement,
    names: Map<string, string>,
) => DiagramElements;

let serial = 0;

export function center({ x, y, width, height }: Rect): Point {
    return { x: x + width / 2, y: y + height / 2 };
}

export function svgElements(host: Element) {
    return function element<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
        const el = host.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const name of Object.keys(attrs)) el.setAttribute(name, String(attrs[name]));
        return el;
    };
}

/** The viewer and editor share the same SVG, shapes and viewport. Only the editor reconciles updates. */
export function renderer(host: Element, options: DiagramViewOptions, paint: Paint) {
    const padding = options.padding ?? 24;
    if (!Number.isFinite(padding) || padding < 0) throw new RangeError('padding');
    const element = svgElements(host);
    // The camera fills the host even when an image reset gives SVG height: auto.
    const svg = element('svg', { width: '100%', role: 'group', 'aria-label': options.label });
    svg.style.height = '100%';
    const ink = 'var(--pdx-color-muted, currentColor)';
    const surface = 'var(--pdx-color-surface, white)';
    const textStyle = { dy: '0.35em', 'text-anchor': 'middle', fill: 'currentColor' };
    const marker = element('marker', {
        id: 'pdx-diagram-arrow-' + ++serial, markerWidth: 6, markerHeight: 6,
        refX: 6, refY: 3, orient: 'auto-start-reverse',
    });
    marker.append(element('path', { d: 'M0 0L6 3L0 6Z', fill: ink }));
    // Markers are non-rendered resources even as direct children of the root.
    svg.append(marker);
    const url = 'url(#' + marker.id + ')';
    const connector = { start: ' ← ', end: ' → ', both: ' ↔ ', none: ' — ' };
    const names = new Map<string, string>();
    function link(edge: DiagramLink) {
        const path = element('path', {
            'data-link': edge.id, stroke: ink, 'stroke-width': 2, fill: 'none', role: 'img',
            'aria-label': [names.get(edge.from), edge.label, names.get(edge.to)].filter(Boolean).join(connector[edge.arrow ?? 'none']),
        });
        if (edge.route && edge.route !== 'straight') path.setAttribute('data-route', edge.route);
        if (edge.stroke === 'dashed') path.setAttribute('stroke-dasharray', '7 5');
        if (edge.stroke === 'dotted') {
            path.setAttribute('stroke-linecap', 'round');
            path.setAttribute('stroke-dasharray', '0 6');
        }
        if (edge.arrow === 'start' || edge.arrow === 'both') path.setAttribute('marker-start', url);
        if (edge.arrow === 'end' || edge.arrow === 'both') path.setAttribute('marker-end', url);
        return path;
    }
    function caption(edge: DiagramLink) {
        const text = element('text', {
            ...textStyle, 'data-link-label': edge.id, 'font-size': 13,
            'paint-order': 'stroke', stroke: surface, 'stroke-width': 6, 'stroke-linejoin': 'round',
            'aria-hidden': 'true',
        });
        text.textContent = edge.label!;
        return text;
    }
    function shape(group: SVGGElement, node: DiagramNode) {
        const { width, height, shape } = node;
        const x = width / 2, y = height / 2;
        const frame = shape === 'frame';
        const style = { stroke: ink, 'stroke-width': 1.5, fill: frame ? 'none' : surface };
        if (shape === 'diamond') group.append(element('polygon', {
            ...style, points: [x, 0, width, y, x, height, 0, y].join(' '),
        }));
        else if (shape === 'ellipse') group.append(element('ellipse', { ...style, cx: x, cy: y, rx: x, ry: y }));
        else group.append(element('rect', { ...style, width, height, rx: shape === 'pill' ? y : 8 }));
        const text = element('text', {
            ...textStyle, x, y: frame ? 14 : y, 'font-size': 16,
        });
        text.textContent = node.label;
        group.append(text);
    }
    const renderNode = options.renderNode ?? shape;
    function group(node: DiagramNode) {
        const group = element('g', { 'data-node': node.id, role: 'group', 'aria-label': node.label });
        renderNode(group, node, shape);
        return group;
    }

    return (input: DiagramDocument | string, viewport?: Rect): DiagramView => {
        const graph = diagramGraph(input);
        names.clear();
        for (const n of graph.nodes) names.set(n.id, n.label);
        const { groups, paths, labels } = paint(svg, graph, group, link, caption, names);
        const scene = svgScene(groups, paths, graph.nodes, graph.links, labels.size ? ({ id, start, end }) => {
            const text = labels.get(id);
            if (text) translate(text, (start.x + end.x) / 2, (start.y + end.y) / 2);
        } : undefined);
        let box: Rect;
        function frame(x: number, y: number, width: number, height: number) {
            if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
                throw new RangeError('viewport');
            }
            box = { x, y, width, height };
            svg.setAttribute('viewBox', [x, y, width, height].join(' '));
        }
        function fit() {
            if (!graph.nodes.length) return frame(0, 0, 1, 1);
            let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
            for (const n of graph.nodes) {
                const node = scene.node(n.id);
                x = Math.min(x, node.x);
                y = Math.min(y, node.y);
                right = Math.max(right, node.x + node.width);
                bottom = Math.max(bottom, node.y + node.height);
            }
            frame(x - padding, y - padding, right - x + 2 * padding, bottom - y + 2 * padding);
        }
        function zoom(factor: number, { x, y } = center(box)) {
            frame(x + (box.x - x) / factor, y + (box.y - y) / factor, box.width / factor, box.height / factor);
        }
        function pan(dx: number, dy: number) {
            frame(box.x + dx, box.y + dy, box.width, box.height);
        }
        if (viewport) box = viewport;
        else fit();
        if (svg.parentNode !== host) host.replaceChildren(svg);
        return {
            svg, graph, scene, fit, zoom, pan,
            get viewport() { return { ...box }; },
            set viewport(r: Rect) { frame(r.x, r.y, r.width, r.height); },
        };
    };
}
