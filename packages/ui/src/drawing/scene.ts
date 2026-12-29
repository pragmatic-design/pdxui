import type { HistoryEntry } from '@pdxui/core';
import type { Point, Rect } from './geometry';

export interface DrawingNode extends Rect { id: string }

/** Ports are relative to the source and target boxes. Defaults: right centre to left centre. */
export interface DrawingLink {
    id: string;
    from: string;
    to: string;
    start?: Point;
    end?: Point;
}

export interface DrawingLine { id: string; start: Point; end: Point }

/** A renderer receives the previous and current geometry of only the affected objects. */
export interface DrawingChange {
    before: readonly DrawingNode[];
    nodes: readonly DrawingNode[];
    previousLinks: readonly DrawingLine[];
    links: readonly DrawingLine[];
}

export interface DrawingMove {
    /** Absolute document delta from the start, including any snap applied by the caller. */
    preview(dx: number, dy: number): void;
    /** One entry for the entire drag, or undefined if the document did not change. */
    commit(): HistoryEntry | undefined;
    cancel(): void;
}

export interface DrawingScene {
    node(id: string): Readonly<DrawingNode>;
    link(id: string): DrawingLine;
    hit(point: Point): Readonly<DrawingNode> | undefined;
    select(area: Rect): string[];
    begin(ids: Iterable<string>, bounds?: Rect): DrawingMove;
}

function invalid(field: string, id?: string): never {
    throw new RangeError(id === undefined ? field : field + ': ' + id);
}

function check(values: number[]): void {
    if (!values.every(Number.isFinite)) invalid('coordinates');
}

function port(box: Rect, at: Point): Point {
    const x = box.x + box.width * at.x;
    const y = box.y + box.height * at.y;
    check([x, y]);
    return { x, y };
}

export function lineBetween(edge: DrawingLink, from: Rect, to: Rect): DrawingLine {
    return {
        id: edge.id,
        start: port(from, edge.start ?? { x: 1, y: 0.5 }),
        end: port(to, edge.end ?? { x: 0, y: 0.5 }),
    };
}

/** A local, DOM-free scene. Input order is paint order. Rebuild when topology changes. */
export function createDrawing(
    nodes: readonly DrawingNode[],
    links: readonly DrawingLink[] = [],
    paint?: (change: DrawingChange) => void,
): DrawingScene {
    if (!paint) return drawingScene(nodes, links, undefined, validate);
    // Capture and consume synchronously. Release the old frame before user code can start another move.
    let before: Frame | undefined;
    return drawingScene(nodes, links, frame => {
        const previous = before!;
        before = undefined;
        paint({ before: previous.nodes, previousLinks: previous.links, ...frame });
    }, validate, frame => { before = frame; });
}

// Only the public change callback needs previous geometry. SVG and canvas retain
// the previous frame, so neither should calculate every incident line twice.
const validate = {
    node({ id, x, y, width, height }: DrawingNode, boxes: Map<string, number>) {
        check([x, y, width, height, x + width, y + height]);
        if (!id || boxes.has(id) || width < 0 || height < 0) invalid('node', id);
    },
    link({ id, start, end }: DrawingLink, edges: Map<string, DrawingLink>) {
        if (!id || edges.has(id)) invalid('link', id);
        for (const p of [start, end]) {
            if (p && !(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)) invalid('port', id);
        }
    },
};

// The diagram schema checks IDs, coordinates and ports before projection. Raw drawings
// supply those checks in the same pass that builds the scene's spatial and adjacency indexes.
export type Frame = Pick<DrawingChange, 'nodes' | 'links'>;
export function drawFrame(nodes: readonly DrawingNode[], links: readonly DrawingLink[], paint: (change: Frame) => void) {
    return drawingScene(nodes, links, paint, validate);
}

export function drawingScene(
    nodes: readonly DrawingNode[],
    links: readonly DrawingLink[],
    paint: ((change: Frame) => void) | undefined,
    checks?: typeof validate,
    capture?: (frame: Frame) => void,
): DrawingScene {
    // Hit testing walks the paint order directly. Movements replace boxes at stable indices.
    const boxes = new Map<string, number>();
    const order: DrawingNode[] = [];
    const edges = new Map<string, DrawingLink>();
    const adjacent = new Map<string, string[]>();
    let active: DrawingMove | undefined;
    function node(id: string): DrawingNode {
        return order[boxes.get(id) ?? invalid('node', id)];
    }
    function link(id: string): DrawingLine {
        const edge = edges.get(id) ?? invalid('link', id);
        return lineBetween(edge, node(edge.from), node(edge.to));
    }

    for (const box of nodes) {
        const { id, x, y, width, height } = box;
        checks?.node(box, boxes);
        boxes.set(id, order.length);
        order.push({ id, x, y, width, height });
    }
    for (const edge of links) {
        const { id, from, to, start, end } = edge;
        checks?.link(edge, edges);
        edges.set(id, { id, from, to, start: start && { ...start }, end: end && { ...end } });
        for (const owner of [from, to]) {
            if (checks) node(owner);
            const list = adjacent.get(owner);
            if (list) list.push(id);
            else adjacent.set(owner, [id]);
        }
    }

    function begin(ids: Iterable<string>, bounds?: Rect): DrawingMove {
        const keys = [...new Set(ids)];
        const incident = new Set<string>();
        for (const id of keys) {
            node(id);
            for (const edge of adjacent.get(id) ?? []) incident.add(edge);
        }
        active?.cancel();
        const original = keys.map(node);
        // Intersect the permissible deltas once, so snapping or clamping never splits a group.
        let minX = -Infinity, minY = -Infinity, maxX = Infinity, maxY = Infinity;
        if (bounds) {
            check([bounds.x, bounds.y, bounds.width, bounds.height]);
            for (const box of original) {
                minX = Math.max(minX, bounds.x - box.x);
                minY = Math.max(minY, bounds.y - box.y);
                maxX = Math.min(maxX, bounds.x + bounds.width - box.x - box.width);
                maxY = Math.min(maxY, bounds.y + bounds.height - box.y - box.height);
            }
            if (bounds.width < 0 || bounds.height < 0) invalid('bounds');
            // A resized viewport may already exclude a node. Include zero in
            // each interval so a drag can repair overflow without a jump.
            minX = Math.min(minX, 0);
            minY = Math.min(minY, 0);
            maxX = Math.max(maxX, 0);
            maxY = Math.max(maxY, 0);
        }
        const affected = [...incident];
        let current = original;
        let x = 0, y = 0;

        function apply(next: DrawingNode[]): void {
            capture?.({ nodes: current, links: affected.map(link) });
            for (const box of next) order[boxes.get(box.id)!] = box;
            current = next;
            paint?.({ nodes: next, links: affected.map(link) });
        }

        const move: DrawingMove = {
            preview(dx, dy) {
                if (active !== move) return;
                check([dx, dy]);
                dx = Math.min(maxX, Math.max(minX, dx));
                dy = Math.min(maxY, Math.max(minY, dy));
                if (dx === x && dy === y) return;
                const next = original.map(box => {
                    const left = box.x + dx, top = box.y + dy;
                    check([left, top, left + box.width, top + box.height]);
                    return { ...box, x: left, y: top };
                });
                x = dx;
                y = dy;
                apply(next);
            },
            cancel() {
                if (active !== move) return;
                active = undefined;
                if (x || y) apply(original);
            },
            commit() {
                if (active !== move) return;
                active = undefined;
                if ((!x && !y) || !keys.length) return;
                const final = current;
                return {
                    undo() { active?.cancel(); apply(original); },
                    redo() { active?.cancel(); apply(final); },
                };
            },
        };
        active = move;
        return move;
    }

    return {
        node, link, begin,
        hit({ x, y }) {
            for (let i = order.length - 1; i >= 0; i--) {
                const b = order[i];
                if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return b;
            }
        },
        select({ x, y, width, height }) {
            return order.filter(b =>
                b.x <= x + width && b.x + b.width >= x && b.y <= y + height && b.y + b.height >= y,
            ).map(b => b.id);
        },
    };
}
