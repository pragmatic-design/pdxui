import type { DiagramView } from './view';
import { svgPoint } from '../drawing/svg-point';
import { wheelZoom } from '../drawing/wheel';

export function diagramWheel(view: DiagramView, signal: AbortSignal, busy?: () => boolean) {
    wheelZoom(view.svg, signal, (factor, e) => {
        const at = svgPoint(view.svg, e);
        if (at) view.zoom(factor, at);
    }, busy);
}

export function revealDiagramNode(view: DiagramView, id: string) {
    const node = view.scene.node(id);
    const box = view.viewport;
    function shift(start: number, size: number, origin: number, span: number) {
        return Math.min(0, start - origin - 8) || Math.max(0, start + size + 8 - origin - span);
    }
    const dx = shift(node.x, node.width, box.x, box.width);
    const dy = shift(node.y, node.height, box.y, box.height);
    if (dx || dy) view.pan(dx, dy);
}
