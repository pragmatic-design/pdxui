import type { Point } from '../drawing';
import type { DiagramDocument, DiagramGraph, DiagramLink } from './document';

type Fields = Record<string, unknown>;
function fail(path: string, reason: string): never {
    throw new TypeError(path + ': ' + reason);
}
function object(value: unknown, path: string, keys?: readonly string[]): Fields {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected object');
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== Object.prototype) fail(path, 'expected plain JSON object');
    if (keys) for (const key of Object.keys(value)) {
        if (!keys.includes(key)) fail(path + '.' + key, 'unknown field');
    }
    return value as Fields;
}
function list(value: unknown, path: string, optional = false): unknown[] {
    if (optional && value === undefined) return [];
    if (!Array.isArray(value)) fail(path, 'expected array');
    return value;
}
function id(value: unknown, path: string, used?: Set<string>): string {
    if (typeof value !== 'string' || !value.trim()) fail(path, 'expected non-empty ID');
    if (used?.has(value)) fail(path, 'duplicate ID');
    used?.add(value);
    return value;
}
function finite(value: unknown, path: string): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'expected finite number');
    return value;
}
export function validateLabel(label: unknown, path: string) {
    if (typeof label !== 'string') fail(path + '.label', 'expected text');
}

function attributes(record: Fields, path: string, label: boolean): void {
    if (label || record.label !== undefined) validateLabel(record.label, path);
    for (const field of ['hidden', 'locked']) {
        if (record[field] !== undefined && typeof record[field] !== 'boolean') fail(path + '.' + field, 'expected boolean');
    }
}

const common = ['id', 'label', 'hidden', 'locked'];
const groupFields = [...common, 'parent', 'layer'];
const nodeFields = [...groupFields, 'x', 'y', 'width', 'height', 'shape', 'ports', 'data'];
const linkFields = ['id', 'label', 'from', 'to', 'fromPort', 'toPort', 'arrow', 'route', 'stroke', 'layer', 'hidden'];
const shapes: readonly unknown[] = ['rectangle', 'diamond', 'ellipse', 'pill', 'frame'];
const arrows: readonly unknown[] = ['none', 'end', 'start', 'both'];

export function validateBox(n: { x?: unknown; y?: unknown; width?: unknown; height?: unknown }, path: string) {
    const x = finite(n.x, path + '.x'), y = finite(n.y, path + '.y');
    const w = finite(n.width, path + '.width'), h = finite(n.height, path + '.height');
    if (w <= 0 || !Number.isFinite(x + w)) fail(path + '.width', 'invalid width');
    if (h <= 0 || !Number.isFinite(y + h)) fail(path + '.height', 'invalid height');
}

function fraction(value: unknown, path: string) {
    const n = finite(value, path);
    if (n < 0 || n > 1) fail(path, 'expected fraction');
    return n;
}

// Most nodes use the automatic anchors. Avoid a port map per node in that case.
const automatic: ReadonlyMap<string, Point> = new Map();
function validateNode(n: Fields, path: string): ReadonlyMap<string, Point> {
    if (n.shape !== undefined && !shapes.includes(n.shape)) fail(path + '.shape', 'unsupported shape');
    validateBox(n, path);
    if (n.data !== undefined) {
        for (const [key, value] of Object.entries(object(n.data, path + '.data'))) {
            if (value !== null && typeof value !== 'string' && typeof value !== 'boolean' && !Number.isFinite(value)) {
                fail(path + '.data.' + key, 'expected JSON scalar');
            }
        }
    }
    if (n.ports === undefined) return automatic;
    const raw = list(n.ports, path + '.ports');
    const ports = new Map<string, Point>();
    for (let i = 0; i < raw.length; i++) {
        const name = path + '.ports[' + i + ']';
        const p = object(raw[i], name, ['id', 'label', 'x', 'y']);
        attributes(p, name, false);
        const key = id(p.id, name + '.id');
        if (ports.has(key)) fail(name + '.id', 'duplicate port');
        ports.set(key, { x: fraction(p.x, name + '.x'), y: fraction(p.y, name + '.y') });
    }
    return ports;
}

interface State { rank: number; hidden: boolean; locked: boolean }
interface Member {
    path: string;
    parent?: string;
    state: State;
    container: boolean;
    children: string[];
    /** Optional editor index. Viewers never build it. */
    index?: number;
    outgoing?: number[];
}

export function inspect(input: unknown, mode?: 'view' | 'edit') {
    const doc = object(input, 'diagram', ['version', 'nodes', 'links', 'groups', 'layers']);
    if (doc.version !== 1) fail('version', 'expected diagram version 1');
    const layers = new Map<string, State>();
    const layerIds = new Set<string>();
    const members = new Map<string, Member>();
    const ports = new Map<string, ReadonlyMap<string, Point>>();
    const used = new Set<string>();
    const raw = list(doc.layers, 'layers', true);
    for (let i = 0; i < raw.length; i++) {
        const path = 'layers[' + i + ']';
        const layer = object(raw[i], path, common);
        const key = id(layer.id, path + '.id', layerIds);
        attributes(layer, path, true);
        layers.set(key, { rank: i, locked: !!layer.locked, hidden: !!layer.hidden });
    }
    function state(record: Fields, path: string): State {
        const layer = record.layer === undefined ? undefined : layers.get(id(record.layer, path + '.layer'));
        if (record.layer !== undefined && !layer) fail(path + '.layer', 'unknown layer');
        return {
            rank: layer?.rank ?? -1,
            hidden: !!record.hidden || !!layer?.hidden,
            locked: !!record.locked || !!layer?.locked,
        };
    }

    function member(value: unknown, path: string, group: boolean, index?: number) {
        const item = object(value, path, group ? groupFields : nodeFields);
        const key = id(item.id, path + '.id', used);
        attributes(item, path, !group);
        const parent = item.parent === undefined ? undefined : id(item.parent, path + '.parent');
        const entry: Member = { path, parent, state: state(item, path), container: group || item.shape === 'frame', children: [] };
        if (!group) ports.set(key, validateNode(item, path));
        if (!group && mode === 'edit') entry.index = index;
        members.set(key, entry);
    }
    for (const collection of ['groups', 'nodes'] as const) {
        const group = collection === 'groups';
        const items = list(doc[collection], collection, group);
        for (let i = 0; i < items.length; i++) {
            const path = collection + '[' + i + ']';
            member(items[i], path, group, i);
        }
    }

    // Visit each member once, parent before child, even for imported documents deeper than the JS stack.
    const queue: Member[] = [];
    function attach(key: string, member = members.get(key)!) {
        if (member.parent !== undefined) {
            const parent = members.get(member.parent);
            if (!parent?.container) fail(member.path + '.parent', 'expected group or frame');
            parent.children.push(key);
        }
    }
    for (const [key, member] of members) {
        if (member.parent === undefined) queue.push(member);
        else attach(key, member);
    }
    for (let i = 0; i < queue.length; i++) {
        const owner = queue[i];
        for (const key of owner.children) {
            const member = members.get(key)!;
            const child = member.state;
            child.hidden ||= owner.state.hidden;
            child.locked ||= owner.state.locked;
            if (child.rank < 0) child.rank = owner.state.rank;
            queue.push(member);
        }
    }
    if (queue.length !== members.size) {
        const reached = new Set(queue);
        for (const member of members.values()) {
            if (!reached.has(member)) fail(member.path + '.parent', 'containment cycle');
        }
    }

    const edges = list(doc.links, 'links');
    const links: DiagramGraph['links'] = [];
    let lastRank = -1, ordered = true;
    function endpoint(edge: Fields, path: string, key: string, side: 'from' | 'to') {
        const node = ports.get(key);
        if (!node) fail(path + '.' + side, 'unknown node');
        const port = side + 'Port';
        const name = edge[port];
        if (name === undefined) return;
        const field = path + '.' + port;
        const point = node.get(id(name, field));
        if (!point) fail(field, 'unknown port on endpoint');
        return point;
    }
    function link(value: unknown, path: string, index: number) {
        const edge = object(value, path, linkFields);
        const key = id(edge.id, path + '.id', used);
        attributes(edge, path, false);
        if (edge.arrow !== undefined && !arrows.includes(edge.arrow)) fail(path + '.arrow', 'unsupported arrow');
        if (edge.route !== undefined && edge.route !== 'straight' && edge.route !== 'orthogonal' && edge.route !== 'vertical' && edge.route !== 'curve') fail(path + '.route', 'unsupported route');
        if (edge.stroke !== undefined && edge.stroke !== 'solid' && edge.stroke !== 'dashed' && edge.stroke !== 'dotted') fail(path + '.stroke', 'unsupported stroke');
        const from = id(edge.from, path + '.from');
        const to = id(edge.to, path + '.to');
        const start = endpoint(edge, path, from, 'from');
        const end = endpoint(edge, path, to, 'to');
        const appearance = state(edge, path);
        const owner = members.get(from)!;
        if (mode === 'edit') (owner.outgoing ??= []).push(index);
        if (mode !== 'view' || appearance.hidden || owner.state.hidden || members.get(to)!.state.hidden) return;
        if (appearance.rank < lastRank) ordered = false;
        lastRank = appearance.rank;
        links.push({ ...edge, id: key, from, to, start, end });
    }
    for (let i = 0; i < edges.length; i++) link(edges[i], 'links[' + i + ']', i);
    if (!ordered) {
        const rank = (l: DiagramLink) => l.layer === undefined ? -1 : layers.get(l.layer)!.rank;
        links.sort((a, b) => rank(a) - rank(b));
    }
    function movable(ids: Iterable<string>): string[] {
        const selected = new Set(ids);
        const result: string[] = [];
        for (const key of selected) {
            const member = members.get(key);
            if (!member || member.state.hidden || member.state.locked) continue;
            if (ports.has(key)) result.push(key);
            for (const child of member.children) selected.add(child);
        }
        return result;
    }
    function canEdit(id: string) {
        const s = members.get(id)?.state;
        return !!s && !s.hidden && !s.locked;
    }
    return { doc: input as DiagramDocument, members, ports, links, used, layers, member, link, attach, canEdit, movable };
}
