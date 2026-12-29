import { createHierarchy, type Hierarchy } from '@pdxui/core';
import { layoutHierarchy } from '../shared/hierarchy-layout';
import { fixedWindow } from '../shared/fixed-window';
import { fitScale } from '../shared/fit-scale';

export type OrgPerson = {
    id: string;
    name: string;
    manager?: string | null;
    role?: string;
};

export function directory(items: OrgPerson[]) {
    return createHierarchy(items, { id: p => p.id, label: p => p.name, parent: p => p.manager });
}

export function transfer(tree: Hierarchy<OrgPerson>, id: string, manager: string | null,
    allow?: ((person: OrgPerson, manager: OrgPerson | null) => boolean) | null) {
    const row = tree.get(id)?.row;
    const target = manager === null ? null : tree.get(manager)?.row;
    if (!row || target === undefined || (manager !== null && tree.path(manager).some(node => node.id === id))) {
        throw new RangeError('PDX_ORG_INVALID_MANAGER');
    }
    if ((row.manager ?? null) === manager) return null;
    if (allow && !allow(row, target)) throw new RangeError('PDX_ORG_MOVE_DENIED');
    return { ...row, manager };
}

export const dimensions = { width: 222, height: 92, gap: 20, levelGap: 48 };
export const line = 64;
const pad = 16;
export const minScale = 0.2;

export function arrange(tree: Hierarchy<OrgPerson>, collapsed: string[], horizontal: boolean, rtl: boolean) {
    return layoutHierarchy(tree, { ...dimensions, collapsed, direction: horizontal ? 'horizontal' : 'vertical', rtl });
}

type Scene = ReturnType<typeof arrange>;
type Card = Scene['outline'][number];

export function stage(scene: Scene, list: boolean, width: number, height: number, zoom: number) {
    // Automatic fit keeps names readable. Explicit zoom can show a wider overview.
    const scale = list ? 1 : Math.min(1.6, Math.max(minScale, zoom || Math.min(1, fitScale(scene, { width, height }, pad, 0.65))));
    const w = list ? width : Math.max(width, Math.ceil(scene.width * scale) + pad * 2);
    const h = list ? scene.outline.length * line : Math.max(height, Math.ceil(scene.height * scale) + pad * 2);
    const dx = list ? 0 : (w - scene.width * scale) / 2;
    const dy = list ? 0 : (h - scene.height * scale) / 2;
    function center(c: Card) {
        return {
            x: Math.max(0, Math.min(w - width, dx + (c.x + dimensions.width / 2) * scale - width / 2)),
            y: Math.max(0, Math.min(h - height, list ? (c.index + 0.5) * line - height / 2
                : dy + (c.y + dimensions.height / 2) * scale - height / 2)),
        };
    }
    function window(left: number, top: number) {
        if (list) {
            const [first, end] = fixedWindow(scene.outline.length, line, top, height);
            return { nodes: scene.outline.slice(first, end), edges: [], branches: [] };
        }
        const frame = scene.window((left - dx) / scale - 100, (top - dy) / scale - 100,
            width / scale + 200, height / scale + 200);
        frame.nodes.sort((a, b) => a.index - b.index);
        return frame;
    }
    function place(card: Card) {
        return list ? 'top:' + card.index * line + 'px;height:' + line + 'px;--_depth:' + Math.min(card.depth, 6)
            : 'left:' + card.x + 'px;top:' + card.y + 'px;width:' + dimensions.width + 'px;height:' + dimensions.height + 'px';
    }
    return {
        scale, center, window, place, dx, dy,
        sheet: 'width:' + w + 'px;height:' + h + 'px',
        transform: 'transform:translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')',
    };
}

// Attach to the same sides as layoutHierarchy. Only the two stems move,
// the sibling rail and the rest of the window stay in place.
export function previewLinks(card: Card, dx: number, dy: number, horizontal: boolean, rtl: boolean, target?: Card) {
    const { width, height, levelGap } = dimensions;
    function anchor(c: Card, outgoing: boolean) {
        const x = c.x + (horizontal ? (outgoing !== rtl ? width : 0) : width / 2);
        const y = c.y + (horizontal ? height / 2 : outgoing ? height : 0);
        return { x, y };
    }
    const start = anchor(card, false);
    const end = anchor(card, true);
    const sx = horizontal ? levelGap / 2 * (rtl ? -1 : 1) : 0;
    const sy = horizontal ? 0 : levelGap / 2;
    const manager = target ? anchor(target, true) : { x: start.x - sx, y: start.y - sy };
    return {
        id: card.node.id, dx, dy,
        incoming: 'M' + manager.x + ' ' + manager.y + 'L' + (start.x + dx) + ' ' + (start.y + dy),
        outgoing: 'M' + (end.x + dx) + ' ' + (end.y + dy) + 'L' + (end.x + sx) + ' ' + (end.y + sy),
    };
}
