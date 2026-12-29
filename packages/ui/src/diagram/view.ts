import type { Point, Rect } from '../drawing/geometry';
import type { DrawingScene } from '../drawing/scene';
import { renderer } from './renderer';
import type { DiagramDocument, DiagramGraph, DiagramNode } from './document';

export { attachDiagramTouch } from './touch';

export interface DiagramViewOptions {
    /** Accessible name of the whole diagram. */
    label: string;
    /** Space around the outer nodes in document units. Defaults to 24. */
    padding?: number;
    /** Populate the SVG group, delegating ordinary shapes to the built-in renderer if desired. */
    renderNode?(group: SVGGElement, node: DiagramNode, paint: (group: SVGGElement, node: DiagramNode) => void): void;
}

export interface DiagramView {
    svg: SVGSVGElement;
    graph: DiagramGraph;
    scene: DrawingScene;
    /** Read or restore the camera in document units. */
    viewport: Rect;
    /** Reframe all visible nodes at their current positions. */
    fit(): void;
    /** Move the camera by a delta in document coordinates. */
    pan(dx: number, dy: number): void;
    /** Multiply the scale about a document point. Defaults to the current centre. */
    zoom(factor: number, at?: Point): void;
}

/** Replace a dedicated host's contents once the new diagram is ready. No gesture listeners. */
export function drawDiagram(host: Element, document: DiagramDocument | string, options: DiagramViewOptions): DiagramView {
    return renderer(host, options, (svg, graph, node, link, caption) => {
        const groups = new Map(graph.nodes.map(n => [n.id, node(n)]));
        const paths = new Map(graph.links.map(l => [l.id, link(l)]));
        const labels = new Map<string, SVGTextElement>();
        for (const edge of graph.links) if (edge.label) labels.set(edge.id, caption(edge));
        for (const list of [paths, labels, groups]) for (const part of list.values()) svg.append(part);
        return { groups, paths, labels };
    })(document);
}
