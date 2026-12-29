import type { Point, Rect } from '../drawing/geometry';
import type { KnowledgeLink, KnowledgeNode, KnowledgeRoute } from './types';

export interface NotePoint extends Point {
    node: KnowledgeNode;
    radius: number;
}

export interface NoteLine {
    link: KnowledgeLink;
    start: NotePoint;
    end: NotePoint;
    bend: number;
}

export function noteBounds(points: Iterable<NotePoint>): Rect {
    let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
    for (const point of points) {
        x = Math.min(x, point.x);
        y = Math.min(y, point.y);
        right = Math.max(right, point.x);
        bottom = Math.max(bottom, point.y);
    }
    return x === Infinity ? { x: 0, y: 0, width: 1, height: 1 }
        : { x: x - 80, y: y - 54, width: right - x + 160, height: bottom - y + 108 };
}

export const denseThreshold = 12;
const width = 128;
const turn = Math.PI * (3 - Math.sqrt(5));

// One spatial index per layout, never a pairwise force simulation. Reserve the
// existing positions first, so an inserted note cannot displace an earlier one.
function slots(height: number) {
    const cells = new Map<string, NotePoint[]>();
    function occupy(point: NotePoint) {
        const key = Math.floor(point.x / width) + ':' + Math.floor(point.y / height);
        let bucket = cells.get(key);
        if (!bucket) cells.set(key, bucket = []);
        bucket.push(point);
    }
    function free(x: number, y: number) {
        const col = Math.floor(x / width), row = Math.floor(y / height);
        for (let i = col - 1; i <= col + 1; i++) {
            for (let j = row - 1; j <= row + 1; j++) {
                const bucket = cells.get(i + ':' + j);
                if (bucket?.some(p => Math.abs(p.x - x) < width && Math.abs(p.y - y) < height)) return false;
            }
        }
        return true;
    }
    function place(point: NotePoint, parent: Point, angle: number, offset: number) {
        for (let i = offset; ; i++) {
            const distance = Math.sqrt(2.4 + i * 0.65);
            const x = parent.x + Math.cos(angle) * width * distance;
            const y = parent.y + Math.sin(angle) * height * distance;
            if (free(x, y)) {
                point.x = x;
                point.y = y;
                occupy(point);
                return;
            }
            angle += turn;
        }
    }
    return { occupy, place };
}

/** Lay out just the requested slice. Pass the previous points to preserve manual placement. */
export function arrangeNotes(data: KnowledgeRoute, focus?: string, previous?: ReadonlyMap<string, Point>) {
    const points = new Map<string, NotePoint>();
    const incident = new Map<string, NoteLine[]>();
    const lines: NoteLine[] = [];
    const bundles = new Map<string, NoteLine[]>();
    // Reserve room on both axes for captions in narrow panels. Larger
    // maps show a single caption at overview scale and can pack rows.
    const height = data.nodes.length > denseThreshold ? 72 : width;
    const grid = slots(height);
    for (const node of data.nodes) {
        const saved = previous?.get(node.id);
        const point = { node, x: saved?.x ?? 0, y: saved?.y ?? 0, radius: 8 };
        points.set(node.id, point);
        if (saved) grid.occupy(point);
        incident.set(node.id, []);
    }
    for (const link of data.links) {
        const { from, to } = link;
        const start = points.get(from), end = points.get(to);
        if (!start || !end) continue;
        const line = { link, start, end, bend: 0 };
        lines.push(line);
        incident.get(from)!.push(line);
        if (from !== to) incident.get(to)!.push(line);
        const a = from < to ? from : to;
        const key = a.length + ':' + a + (from < to ? to : from);
        let bundle = bundles.get(key);
        if (!bundle) bundles.set(key, bundle = []);
        bundle.push(line);
    }
    for (const bundle of bundles.values()) {
        for (let i = 0; i < bundle.length; i++) bundle[i].bend = i - (bundle.length - 1) / 2;
    }
    const root = points.get(focus ?? '') ?? points.values().next().value;
    if (root) {
        if (!previous?.has(root.node.id)) {
            if (previous?.size) grid.place(root, { x: 0, y: 0 }, 0, 0);
            else grid.occupy(root);
        }
        const visited = new Set([root]);
        const queue = [root];
        const orphans = points.values();
        for (let i = 0; i < points.size; i++) {
            if (i === queue.length) {
                let next = orphans.next();
                while (!next.done && visited.has(next.value)) next = orphans.next();
                if (next.done) break;
                const point = next.value;
                if (!previous?.has(point.node.id)) grid.place(point, root, i * turn, i);
                queue.push(point);
                visited.add(point);
            }
            const parent = queue[i];
            const edges = incident.get(parent.node.id)!;
            parent.radius += Math.min(7, Math.sqrt(edges.length) * 1.65);
            const first = queue.length;
            for (const e of edges) {
                const p = e.start === parent ? e.end : e.start;
                if (!visited.has(p)) { visited.add(p); queue.push(p); }
            }
            const angle = Math.atan2((parent.y - root.y) / height, (parent.x - root.x) / width);
            const count = queue.length - first;
            if (!count) continue;
            // Keep odd fans upright and stagger even fans between the axes
            // so that siblings leave room for their parent's caption.
            const origin = count % 2 ? -Math.PI / 2 : Math.PI / count;
            for (let j = 0; j < count; j++) {
                const point = queue[first + j];
                if (previous?.has(point.node.id)) continue;
                const sweep = parent === root ? origin + 2 * Math.PI * j / count : Math.PI * ((j + 0.5) / count - 0.5);
                grid.place(point, parent, angle + (count > 9 ? j * turn : sweep), Math.max(0, j - 8));
            }
        }
    }
    return { points, lines, incident, bounds: noteBounds(points.values()) };
}

/** A path between the visible rims. Only incident paths need updating during a drag. */
export function connectionPath({ start, end, bend, link }: NoteLine) {
    const dx = end.x - start.x, dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (!length) {
        const loop = 32 + Math.abs(bend) * 10, sign = bend < 0 ? -1 : 1;
        return 'M' + (start.x - 6) + ' ' + (start.y - sign * start.radius) +
            'c' + -loop + ' ' + -sign * loop + ' ' + (loop + 12) + ' ' + -sign * loop + ' 12 0';
    }
    const offset = bend * (link.from < link.to ? 26 : -26) / length;
    const x = start.x + dx / 2 - dy * offset, y = start.y + dy / 2 + dx * offset;
    const a = start.radius / Math.hypot(x - start.x, y - start.y);
    const b = end.radius / Math.hypot(x - end.x, y - end.y);
    return 'M' + (start.x + (x - start.x) * a) + ' ' + (start.y + (y - start.y) * a) +
        'Q' + x + ' ' + y + ' ' + (end.x + (x - end.x) * b) + ' ' + (end.y + (y - end.y) * b);
}
