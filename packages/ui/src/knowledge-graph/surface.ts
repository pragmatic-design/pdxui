import { drawFrame } from '../drawing/scene';
import { attachDrawingDrag, svgNode } from '../drawing/drag';
import { arrangeNotes, connectionPath, noteBounds, type NoteLine, type NotePoint } from './layout';
import { noteCamera } from './camera';
import type { KnowledgeRoute } from './types';

let serial = 0;

function translate(el: SVGGElement, { x, y }: NotePoint) {
    el.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
}

/** Keep interactive elements keyed by model IDs, even when two records exchange rank. */
export function attachNoteMap(host: HTMLElement, label: string, choose: (id: string) => void) {
    const doc = host.ownerDocument;
    function element<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string> = {}) {
        const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
    }
    const svg = element('svg', { role: 'group', 'aria-label': label, width: '100%', height: '100%' });
    const arrow = element('marker', {
        id: 'pdx-kg-arrow-' + ++serial, markerWidth: '7', markerHeight: '7', refX: '7', refY: '3.5', orient: 'auto',
    });
    arrow.append(element('path', { d: 'M0 0L7 3.5L0 7Z', fill: 'context-stroke' }));
    const layer = element('g', { 'aria-hidden': 'true', 'pointer-events': 'none' });
    svg.append(arrow, layer);
    host.replaceChildren(svg);
    const camera = noteCamera(svg);
    const groups = new Map<string, SVGGElement>();
    const paths = new Map<string, SVGPathElement>();
    let geometry = new Map<string, NoteLine>();
    let layout: ReturnType<typeof arrangeNotes> | undefined;
    let drag: (() => void) | undefined;
    let order: string[] = [];
    let selected: string | null = null;
    let route: KnowledgeRoute | null = null;
    function fit() {
        if (layout) camera.fit(noteBounds(layout.points.values()), layout.points.size);
    }
    function centre(id: string) {
        const point = layout?.points.get(id);
        if (point) camera.centre(point);
    }

    function clear() {
        for (const link of route?.links ?? []) paths.get(link.id)?.removeAttribute('data-route');
        for (const n of route?.nodes ?? []) groups.get(n.id)?.removeAttribute('data-route');
        if (selected !== null) {
            for (const line of layout?.incident.get(selected) ?? []) paths.get(line.link.id)?.removeAttribute('data-near');
        }
        const previous = selected && groups.get(selected) || groups.get(order[0]);
        previous?.setAttribute('tabindex', '-1');
        previous?.setAttribute('aria-pressed', 'false');
    }

    function mark() {
        const chosen = selected !== null && groups.get(selected);
        (chosen || groups.get(order[0]))?.setAttribute('tabindex', '0');
        if (chosen && selected !== null) {
            chosen.setAttribute('aria-pressed', 'true');
            for (const line of layout?.incident.get(selected) ?? []) paths.get(line.link.id)?.setAttribute('data-near', '');
        }
        for (const link of route?.links ?? []) paths.get(link.id)?.setAttribute('data-route', '');
        for (const n of route?.nodes ?? []) groups.get(n.id)?.setAttribute('data-route', '');
    }

    function highlight(active: string | null, trace: KnowledgeRoute | null) {
        if (active === selected && trace === route) return;
        clear();
        selected = active;
        route = trace;
        mark();
    }
    function same(a: NotePoint, b: NotePoint) {
        return a.node.id === b.node.id && a.x === b.x && a.y === b.y && a.radius === b.radius;
    }

    function update(data: KnowledgeRoute, focus?: string, reset = false) {
        drag?.();
        const initial = !layout?.points.size;
        const next = arrangeNotes(data, focus, reset ? undefined : layout?.points);
        const { points, lines, incident } = next;
        const old = layout?.points;
        const wasFocused = svg.contains(doc.activeElement);
        clear();
        layout = next;
        order = [...points.keys()];
        const keeping = new Map<string, NoteLine>();
        for (const line of lines) {
            const { link } = line;
            keeping.set(link.id, line);
            const before = geometry.get(link.id);
            if (before && before.link.kind === link.kind && before.link.directed === link.directed
                && before.bend === line.bend && same(before.start, line.start) && same(before.end, line.end)) continue;
            let path = paths.get(link.id);
            if (!path) {
                path = element('path', { 'data-link': link.id, fill: 'none' });
                paths.set(link.id, path);
                layer.append(path);
            }
            path.setAttribute('d', connectionPath(line));
            path.setAttribute('data-kind', link.kind ?? 'link');
            if (link.directed === false) path.removeAttribute('marker-end');
            else path.setAttribute('marker-end', 'url(#' + arrow.id + ')');
        }
        geometry = keeping;
        for (const [id, path] of paths) {
            if (!keeping.has(id)) { path.remove(); paths.delete(id); }
        }
        for (const [id, group] of groups) {
            if (!points.has(id)) { group.remove(); groups.delete(id); }
        }
        for (const [id, point] of points) {
            let group = groups.get(id);
            if (!group) {
                group = element('g', { 'data-node': id, role: 'button', tabindex: '-1', 'aria-pressed': 'false' });
                group.append(element('circle', { r: '19', fill: 'transparent' }), element('circle', { 'data-dot': '' }),
                    element('text', { 'text-anchor': 'middle', y: '16', dy: '1.15em' }), element('title'));
                groups.set(id, group);
                svg.append(group);
            }
            const prior = old?.get(id);
            if (!prior || prior.x !== point.x || prior.y !== point.y) translate(group, point);
            if (prior?.radius !== point.radius) group.children[1].setAttribute('r', String(point.radius));
            if (prior?.node !== point.node) {
                const { node } = point;
                const name = node.label || id;
                group.setAttribute('aria-label', name);
                let tone = 0;
                for (const letter of node.group || node.type || '') tone = (tone * 31 + letter.charCodeAt(0)) % 5;
                group.setAttribute('data-tone', String(tone));
                const text = Array.from(name);
                group.children[2].textContent = text.length > 16 ? text.slice(0, 15).join('') + '…' : name;
                group.children[3].textContent = name;
            }
        }
        const scene = drawFrame([...points.values()].map(({ x, y, node }) => ({
            id: node.id, x, y, width: 0, height: 0,
        })), [], frame => {
            for (const { id, x, y } of frame.nodes) {
                const point = points.get(id)!;
                point.x = x;
                point.y = y;
                translate(groups.get(id)!, point);
                for (const line of incident.get(id)!) paths.get(line.link.id)!.setAttribute('d', connectionPath(line));
            }
        });
        let tapped = '';
        drag = attachDrawingDrag(svg, scene, {
            step: 2,
            group(id, event) {
                if (event.type === 'keydown' && !event.shiftKey) return [];
                tapped = id;
                return [id];
            },
            tap: () => choose(tapped),
        });
        mark();
        if (reset || initial || camera.fitted()) fit();
        if (wasFocused && !svg.contains(doc.activeElement)) {
            const key = selected && groups.has(selected) ? selected : order[0];
            groups.get(key)?.focus({ preventScroll: true });
        }
    }

    function keydown(event: KeyboardEvent) {
        const id = svgNode(event.target, svg);
        if (!id || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        let index = order.indexOf(id);
        switch (event.key) {
            case 'Home': index = 0; break;
            case 'End': index = order.length - 1; break;
            case 'ArrowLeft': case 'ArrowUp': index--; break;
            case 'ArrowRight': case 'ArrowDown': index++; break;
            case ' ': case 'Enter': break;
            default: return;
        }
        event.preventDefault();
        const next = order[index];
        if (!next) return;
        choose(next);
        if (next !== id && !camera.fitted()) centre(next);
        groups.get(next)?.focus({ preventScroll: true });
    }
    svg.addEventListener('keydown', keydown);
    return {
        update, highlight, fit, centre,
        zoom: camera.zoom,
        dispose() {
            drag?.();
            camera.dispose();
            svg.removeEventListener('keydown', keydown);
            svg.remove();
        },
    };
}
