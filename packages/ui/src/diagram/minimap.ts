import { effect } from '@pdxui/core';
import { svgPoint } from '../drawing/drag';
import type { DiagramTool } from './interaction';
import { svgElements } from './renderer';

/** One overview for a dedicated host. Click to centre, use arrow keys to pan and Home to fit. */
export function whiteboardMap(host: HTMLElement, label: string): DiagramTool {
    return ({ view, editor }) => {
        const { svg, scene, graph } = view;
        const element = svgElements(host);
        const map = element('svg', { width: '100%', height: '100%', tabindex: 0,
            role: 'group', 'aria-label': label, 'aria-keyshortcuts': 'ArrowLeft ArrowRight ArrowUp ArrowDown Home' });
        map.style.height = '100%';
        map.style.display = 'block';
        map.style.cursor = 'crosshair';
        const ink = 'var(--pdx-color-primary-ink, currentColor)';
        const marks = element('path', { fill: 'currentColor', 'fill-opacity': 0.48 });
        const camera = element('rect', { fill: ink, 'fill-opacity': 0.12, stroke: ink,
            'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' });
        map.append(marks, camera);
        host.replaceChildren(map);
        let left: number, top: number, right: number, bottom: number;
        function update() {
            const { x, y, width, height } = view.viewport;
            // Expand the camera rectangle for the extra space left by SVG's aspect ratio.
            const ratio = svg.clientWidth / svg.clientHeight;
            const w = ratio && Number.isFinite(ratio) ? Math.max(width, height * ratio) : width;
            const h = ratio && Number.isFinite(ratio) ? Math.max(height, width / ratio) : height;
            const cx = x + (width - w) / 2, cy = y + (height - h) / 2;
            const x0 = Math.min(cx, left), y0 = Math.min(cy, top);
            const span = Math.max(right, cx + w) - x0, tall = Math.max(bottom, cy + h) - y0;
            const margin = Math.max(span, tall) * 0.04;
            map.setAttribute('viewBox', [x0 - margin, y0 - margin, span + 2 * margin, tall + 2 * margin].join(' '));
            for (const [k, v] of Object.entries({ x: cx, y: cy, width: w, height: h })) camera.setAttribute(k, String(v));
        }
        // Keep a single path independent of the number of items. Pan and zoom only update the camera.
        const stop = effect(() => {
            editor.document();
            left = top = Infinity;
            right = bottom = -Infinity;
            let path = '';
            for (const node of graph.nodes) {
                const { x, y, width, height } = scene.node(node.id);
                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x + width);
                bottom = Math.max(bottom, y + height);
                if (node.shape !== 'frame') path += 'M' + x + ' ' + y + 'h' + width + 'v' + height + 'h-' + width + 'Z';
            }
            marks.setAttribute('d', path);
            update();
        });
        const observer = new MutationObserver(update);
        observer.observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
        const resize = new ResizeObserver(update);
        resize.observe(svg);
        map.onclick = e => {
            const p = svgPoint(map, e);
            if (!p) return;
            const box = view.viewport;
            view.pan(p.x - box.x - box.width / 2, p.y - box.y - box.height / 2);
        };
        map.onkeydown = e => {
            const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
            const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
            if (dx || dy) view.pan(dx * view.viewport.width / 4, dy * view.viewport.height / 4);
            else if (e.key === 'Home') view.fit();
            else return;
            e.preventDefault();
        };
        return () => {
            stop();
            observer.disconnect();
            resize.disconnect();
            map.onclick = map.onkeydown = null;
            map.remove();
        };
    };
}
