import type { Hierarchy, HierarchyNode } from '@pdxui/core';

interface LayoutOptions {
    width: number;
    height: number;
    gap: number;
    levelGap: number;
    direction?: 'vertical' | 'horizontal';
    rtl?: boolean;
    collapsed?: readonly string[];
}

export interface Card<T> {
    node: HierarchyNode<T>;
    parent?: string;
    depth: number;
    index: number;
    position: number;
    siblings: number;
    x: number;
    y: number;
}

export interface Connector {
    id: string;
    path: string;
    rail?: string;
}

interface Span {
    start: number;
    end: number;
}

interface Level<T> {
    cards: (Span & { card: Card<T> })[];
    branches: (Span & Connector)[];
}

/** A level is ordered by sibling position. Subtrees never overlap, so the
 * visible ranges of cards and connecting branches can be sought separately. */
function intersect<T extends Span>(items: T[], start: number, end: number, visit: (item: T) => void) {
    let low = 0, high = items.length;
    while (low < high) {
        const mid = (low + high) >>> 1;
        if (items[mid].end < start) low = mid + 1;
        else high = mid;
    }
    for (let i = low; i < items.length && items[i].start <= end; i++) visit(items[i]);
}

/** Fixed-size cards on a logical breadth/depth plane. Lay out once per
 * structural change. Panning only reads the levels intersecting the view. */
export function layoutHierarchy<T>(tree: Hierarchy<T>, options: LayoutOptions) {
    const { width, height, gap, levelGap, rtl } = options;
    if (![width, height, gap, levelGap].every(Number.isFinite)
        || width <= 0 || height <= 0 || gap < 0 || levelGap < 0) throw new RangeError('PDX_HIERARCHY_DIMENSIONS');
    const horizontal = options.direction === 'horizontal';
    const breadth = horizontal ? height : width;
    const length = horizontal ? width : height;
    const stride = length + levelGap;
    const closed = new Set(options.collapsed);
    const levels: Level<T>[] = [];
    const byId = new Map<string, Card<T>>();
    const outline: Card<T>[] = [];
    function branch(node: HierarchyNode<T>, position: number, siblings: number, depth: number, parent?: string) {
        return { node, position, siblings, depth, parent, index: -1 };
    }
    const stack = tree.roots.map((node, i) => branch(node, i + 1, tree.roots.length, 0)).reverse();
    let index = 0;
    let cursor = 0;
    while (stack.length) {
        const entry = stack.pop()!;
        const { node, depth } = entry;
        const level = levels[depth] ??= { cards: [], branches: [] };
        const children = node.children;
        const returning = entry.index >= 0;
        if (!returning) entry.index = index++;
        if (!returning && children.length && !closed.has(node.id)) {
            stack.push(entry);
            for (let i = children.length - 1; i >= 0; i--) {
                stack.push(branch(children[i], i + 1, children.length, depth + 1, node.id));
            }
            continue;
        }
        let start = cursor;
        if (returning) {
            const first = byId.get(children[0].id)!;
            const last = byId.get(children[children.length - 1].id)!;
            start = horizontal ? (first.y + last.y) / 2 : (first.x + last.x) / 2;
        } else cursor += breadth + gap;
        const x = horizontal ? depth * stride : start;
        const y = horizontal ? start : depth * stride;
        const card = { ...entry, x, y };
        outline[card.index] = card;
        byId.set(node.id, card);
        level.cards.push({ start, end: start + breadth, card });
    }

    const across = Math.max(0, cursor - gap);
    const along = Math.max(0, levels.length * stride - levelGap);
    const sceneWidth = horizontal ? along : across;
    function point(b: number, d: number) {
        const x = horizontal ? d : b;
        return (rtl ? sceneWidth - x : x) + ' ' + (horizontal ? b : d);
    }

    // One shared line per manager and one short stem per child. A manager
    // with thousands of reports never has thousands of coincident lines.
    for (const level of levels) {
        for (const { card, start } of level.cards) {
            if (rtl) card.x = sceneWidth - card.x - width;
            const { node, depth } = card;
            if (!node.children.length || closed.has(node.id)) continue;
            const first = byId.get(node.children[0].id)!;
            const last = byId.get(node.children[node.children.length - 1].id)!;
            const a = (horizontal ? first.y : first.x) + breadth / 2;
            const b = (horizontal ? last.y : last.x) + breadth / 2;
            const centre = start + breadth / 2;
            const bottom = depth * stride + length;
            const middle = bottom + levelGap / 2;
            const rail = 'M' + point(a, middle) + 'L' + point(b, middle);
            level.branches.push({
                id: node.id, start: a, end: b,
                path: 'M' + point(centre, bottom) + 'L' + point(centre, middle)
                    + rail, rail,
            });
        }
    }

    function window(x: number, y: number, w: number, h: number) {
        const nodes: Card<T>[] = [];
        const edges: Connector[] = [];
        const branches: Connector[] = [];
        const left = rtl ? sceneWidth - x - w : x;
        const start = horizontal ? y : left;
        const end = start + (horizontal ? h : w);
        const top = horizontal ? left : y;
        const bottom = top + (horizontal ? w : h);
        const first = Math.max(0, Math.floor(top / stride));
        const last = Math.min(levels.length - 1, Math.floor((bottom + levelGap / 2) / stride));
        for (let i = first; i <= last; i++) {
            const level = levels[i];
            const d = i * stride;
            if (bottom >= d + length && top <= d + length + levelGap / 2) {
                intersect(level.branches, start, end, branch => branches.push(branch));
            }
            intersect(level.cards, start, end, item => {
                if (bottom > d && top < d + length && item.start < end && item.end > start) nodes.push(item.card);
                const centre = item.start + breadth / 2;
                if (i && top <= d && bottom >= d - levelGap / 2 && centre >= start && centre <= end) {
                    edges.push({ id: item.card.node.id, path: 'M' + point(centre, d - levelGap / 2) + 'L' + point(centre, d) });
                }
            });
        }
        return { nodes, edges, branches };
    }
    return { outline, width: sceneWidth, height: horizontal ? across : along, get: (id: string) => byId.get(id), window };
}
