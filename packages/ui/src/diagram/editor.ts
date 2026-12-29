import { batch, createHistory, signal, type History, type HistoryOptions, type ReadonlySignal } from '@pdxui/core';
import type { Point } from '../drawing/geometry';
import type { DiagramDocument, DiagramGroup, DiagramLink, DiagramNode } from './document';
import { sessions, type Changes } from './layout';
import { inspect, validateBox, validateLabel } from './schema';

export { attachDiagramEditor, type DiagramEditorOptions, type DiagramSurface, type DiagramTool } from './interaction';
export { copyDiagram, pasteDiagram, diagramClipboard, type DiagramClipboardOptions } from './clipboard';
export { diagramTouch } from './touch';
export { diagramConnect, type DiagramConnectOptions } from './connect';
export { diagramResize, type DiagramResizeOptions, type DiagramCorner } from './resize';

export type DiagramAlignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export interface DiagramEditor {
    /** Treat returned records as immutable. Unchanged objects are shared with earlier versions. */
    document: ReadonlySignal<DiagramDocument>;
    selection: ReadonlySignal<readonly string[]>;
    history: History;
    select(ids: Iterable<string>): void;
    /** Expand the selected frames to their movable descendants. */
    movable(): string[];
    addNode(node: Omit<DiagramNode, 'id'> & { id?: string }): string;
    connect(link: Omit<DiagramLink, 'id'> & { id?: string }): string;
    disconnect(id: string): boolean;
    rename(id: string, label: string, height?: number): boolean;
    /** Change size and optionally the top-left corner as a single undoable edit. */
    resize(id: string, width: number, height: number, origin?: Point): boolean;
    move(dx: number, dy: number): boolean;
    align(direction: DiagramAlignment): boolean;
    /** Copy selected nodes, nested groups and internal connections in one history step. */
    duplicate(dx?: number, dy?: number): boolean;
    /** Delete the selection and its incident links. Protected descendants prevent deletion. */
    remove(): boolean;
}

type Edit = (doc: DiagramDocument, forward: boolean) => DiagramDocument;

// Keep just the removed records and their indices. Restoring even interleaved rows takes one pass.
function removal<T extends { id: string }>(source: T[], ids: Set<string>) {
    const removed = new Map<number, T>();
    source.forEach((value, i) => { if (ids.has(value.id)) removed.set(i, value); });
    return (current: T[], forward: boolean): T[] => {
        if (!removed.size) return current;
        if (forward) return current.filter((_, i) => !removed.has(i));
        let next = 0;
        return Array.from({ length: current.length + removed.size }, (_, i) => removed.get(i) ?? current[next++]);
    };
}

function append<T>(items: T[], added: T[], forward: boolean): T[] {
    if (!added.length) return items;
    return forward ? items.concat(added) : items.slice(0, -added.length);
}

function deletion(doc: DiagramDocument, ids: Set<string>): Edit {
    const nodes = removal(doc.nodes, ids);
    const links = removal(doc.links, ids);
    const groups = removal(doc.groups ?? [], ids);
    return (current, forward) => {
        const next = { ...current, nodes: nodes(current.nodes, forward), links: links(current.links, forward) };
        if (current.groups) next.groups = groups(current.groups, forward);
        return next;
    };
}

/** Change a connector caption without recreating the edge or breaking saved transition IDs. */
export function renameDiagramLink(editor: DiagramEditor, id: string, label: string): boolean {
    const session = sessions.get(editor.document)!;
    const index = editor.document().links.findIndex(l => l.id === id);
    const link = editor.document().links[index];
    if (!link || (link.label ?? '') === label || !session.allowed(link)) return false;
    const graph = session.graph();
    if (graph.members.get(link.from)!.state.hidden || graph.members.get(link.to)!.state.hidden) return false;
    validateLabel(label, id);
    const updated = { ...link, label };
    return session.record((doc, forward) => {
        const links = doc.links.slice();
        links[index] = forward ? updated : link;
        return { ...doc, links };
    }, editor.selection(), 'shape');
}

/** Headless commands for an editable document. No DOM, renderer or pointer listeners. */
export function createDiagramEditor(
    input: DiagramDocument | string = { version: 1, nodes: [], links: [] },
    options?: HistoryOptions,
): DiagramEditor {
    let graph = inspect(typeof input === 'string' ? JSON.parse(input) : input, 'edit');
    const document = signal(graph.doc);
    const selection = signal<readonly string[]>([]);
    const history = createHistory(options);
    let sequence = 0;
    const session = { layout: {}, fresh, fragment, clone, insert, record, allowed, graph: () => graph };
    sessions.set(document, session);

    // Insertions append to each array. Only existing, editable parents or parents copied
    // in the same operation are legal. No existing node can acquire a different ancestor.
    function extend(added: Changes, previous: DiagramDocument, forward: boolean) {
        const members = [...added.groups, ...added.nodes];
        if (!forward) {
            for (const l of added.links) {
                graph.used.delete(l.id);
                member(l.from).outgoing!.pop();
            }
            for (const m of members) {
                if (m.parent) member(m.parent).children.pop();
            }
            for (const m of members) {
                graph.members.delete(m.id);
                graph.ports.delete(m.id);
                graph.used.delete(m.id);
            }
            return;
        }
        try {
            for (const g of added.groups) graph.member(g, 'group', true);
            added.nodes.forEach((n, i) => graph.member(n, 'node', false, previous.nodes.length + i));
            for (const m of members) graph.attach(m.id);
            added.links.forEach((link, i) => graph.link(link, 'link', previous.links.length + i));
        } catch (error) {
            // A failed validation may already have reserved IDs. Restore the last published index.
            graph = inspect(previous, 'edit');
            throw error;
        }
    }
    function insert(added: Changes, next: readonly string[]) {
        // History captures the inserted records only, never a full document.
        const hadGroups = !!document().groups;
        return record((doc, forward) => {
            const result = {
                ...doc, nodes: append(doc.nodes, added.nodes, forward), links: append(doc.links, added.links, forward),
            };
            if (added.groups.length) {
                if (!forward && !hadGroups) delete result.groups;
                else result.groups = append(doc.groups ?? [], added.groups, forward);
            }
            added.layers?.(result, forward, graph.layers);
            return result;
        }, next, added);
    }
    function fresh() {
        let id: string;
        do { id = 'd' + ++sequence; } while (graph.used.has(id));
        return id;
    }
    function member(id: string) { return graph.members.get(id)!; }
    function editable(id: string) {
        return graph.ports.has(id) && graph.canEdit(id);
    }
    function allowed(item: DiagramGroup) {
        const layer = item.layer && graph.layers.get(item.layer);
        return !item.hidden && !item.locked && (!layer || !layer.locked && !layer.hidden);
    }
    function select(ids: Iterable<string>) {
        const next = [...new Set(ids)].filter(editable);
        const current = selection();
        if (current.length !== next.length || next.some((id, i) => id !== current[i])) selection.set(next);
    }
    function movable() { return graph.movable(selection()); }

    function record(edit: Edit, next: readonly string[], structure: 'rebuild' | 'shape' | 'move' | Changes = 'rebuild') {
        const before = selection();
        function apply(forward: boolean) {
            const previous = document();
            const result = edit(previous, forward);
            if (structure === 'rebuild') {
                graph = inspect(result, 'edit');
            } else if (typeof structure === 'object') extend(structure, previous, forward);
            if (structure !== 'move') session.layout = {};
            document.set(result);
            selection.set(forward ? next : before);
        }
        batch(() => {
            apply(true);
            history.push({ undo: () => apply(false), redo: () => apply(true) });
        });
        return true;
    }

    function addNode(node: Omit<DiagramNode, 'id'> & { id?: string }) {
        const id = node.id ?? fresh();
        if (node.parent && !graph.canEdit(node.parent)) throw new TypeError('unknown-or-protected-parent: ' + node.parent);
        const item = { ...node, id };
        insert({ nodes: [item], links: [], groups: [] }, allowed(item) ? [id] : []);
        return id;
    }
    function connect(link: Omit<DiagramLink, 'id'> & { id?: string }) {
        for (const id of [link.from, link.to]) {
            if (!graph.ports.has(id) || member(id).state.hidden) throw new TypeError('unknown-or-hidden-endpoint: ' + id);
        }
        const id = link.id ?? fresh();
        insert({ nodes: [], links: [{ ...link, id }], groups: [] }, selection());
        return id;
    }
    function disconnect(id: string) {
        const doc = document();
        const link = doc.links.find(l => l.id === id);
        return !!link && allowed(link) && record(deletion(doc, new Set([id])), selection());
    }

    // Geometry never changes membership or a port reference. Avoid traversing the links on every nudge.
    function change(ids: readonly string[], transform: (n: DiagramNode) => DiagramNode, kind: 'move' | 'shape' = 'shape') {
        const patches: [number, DiagramNode, DiagramNode][] = [];
        for (const id of ids) {
            const i = member(id).index!;
            const prev = document().nodes[i];
            const next = transform(prev);
            const { x, y, width, height, label } = next;
            validateBox(next, id);
            validateLabel(label, id);
            if (x !== prev.x || y !== prev.y || width !== prev.width || height !== prev.height || label !== prev.label) {
                patches.push([i, prev, next]);
            }
        }
        if (!patches.length) return false;
        return record((doc, forward) => {
            const nodes = doc.nodes.slice();
            for (const [i, prev, next] of patches) nodes[i] = forward ? next : prev;
            return { ...doc, nodes };
        }, selection(), kind);
    }
    function move(dx: number, dy: number) {
        return change(movable(), n => ({ ...n, x: n.x + dx, y: n.y + dy }), 'move');
    }
    function align(direction: DiagramAlignment) {
        // Only roots in the selection need alignment. Walking up avoids expanding
        // every selected frame twice and revisiting all of its descendants.
        const selected = new Set(selection());
        const ids = selection().filter(id => {
            let parent = member(id).parent;
            while (parent && !selected.has(parent)) parent = member(parent).parent;
            return !parent;
        });
        if (ids.length < 2) return false;
        const horizontal = direction === 'left' || direction === 'center' || direction === 'right';
        const axis = horizontal ? 'x' : 'y';
        const size = horizontal ? 'width' : 'height';
        let start = Infinity, end = -Infinity;
        for (const id of ids) {
            const n = document().nodes[member(id).index!];
            start = Math.min(start, n[axis]);
            end = Math.max(end, n[axis] + n[size]);
        }
        const offset = new Map<string, number>();
        for (const id of ids) {
            const n = document().nodes[member(id).index!];
            const target = direction === 'left' || direction === 'top' ? start :
                direction === 'right' || direction === 'bottom' ? end - n[size] : (start + end - n[size]) / 2;
            for (const child of graph.movable([id])) offset.set(child, target - n[axis]);
        }
        return change([...offset.keys()], n => ({ ...n, [axis]: n[axis] + offset.get(n.id)! }), 'move');
    }

    // Include nested groups as well as nodes. Do not silently drop a locked or hidden child of a frame.
    function subtree() {
        const ids = new Set(selection());
        for (const id of ids) {
            if (!graph.canEdit(id)) return;
            for (const child of member(id).children) ids.add(child);
        }
        return ids;
    }
    function fragment(): Changes | undefined {
        const ids = subtree();
        if (!ids?.size) return;
        const doc = document();
        // Keep document order even when the selection was made backwards.
        const nodes: number[] = [], edges: number[] = [];
        for (const id of ids) {
            const item = member(id);
            if (item.index === undefined) continue;
            nodes.push(item.index);
            for (const j of item.outgoing ?? []) if (ids.has(doc.links[j].to)) edges.push(j);
        }
        return {
            nodes: nodes.sort((a, b) => a - b).map(i => doc.nodes[i]),
            groups: doc.groups?.filter(g => ids.has(g.id)) ?? [],
            links: edges.sort((a, b) => a - b).map(i => doc.links[i]).filter(allowed),
        };
    }

    function clone(source: Changes, dx: number, dy: number, selected: readonly string[]) {
        const copies = new Map<string, string>();
        for (const item of [...source.nodes, ...source.groups]) copies.set(item.id, fresh());
        function copy<T extends DiagramGroup>(item: T): T {
            const result = { ...item, id: copies.get(item.id)! };
            if (item.parent) result.parent = copies.get(item.parent) ?? item.parent;
            return result;
        }
        return insert({
            nodes: source.nodes.map(n => {
                const result = copy(n);
                result.x += dx;
                result.y += dy;
                return result;
            }),
            groups: source.groups.map(copy),
            links: source.links.map(l => ({ ...l, id: fresh(), from: copies.get(l.from)!, to: copies.get(l.to)! })),
            layers: source.layers,
        }, selected.map(id => copies.get(id)!));
    }

    function duplicate(dx = 24, dy = 24) {
        const source = fragment();
        return !!source && clone(source, dx, dy, selection());
    }
    function remove() {
        const ids = subtree();
        if (!ids?.size) return false;
        for (const link of document().links) {
            if (!ids.has(link.from) && !ids.has(link.to)) continue;
            if (!allowed(link)) return false;
            ids.add(link.id);
        }
        return record(deletion(document(), ids), []);
    }

    return {
        document, selection, select, history, movable, addNode, connect, disconnect, move, align, duplicate, remove,
        rename: (id, label, height) => editable(id) && change([id], n => ({ ...n, label, height: height ?? n.height })),
        resize: (id, width, height, origin) => editable(id) && change([id], n => ({
            ...n, width, height, x: origin?.x ?? n.x, y: origin?.y ?? n.y,
        })),
    };
}
