import { batch, effect, signal, untracked } from '@pdxui/core';
import { queries } from './queries';
import type { KnowledgeBatch, KnowledgeLink, KnowledgeLoader, KnowledgeNode, KnowledgeOptions, KnowledgePatch, KnowledgeSource } from './types';

export type * from './types';

function key(id: string) {
    if (typeof id !== 'string' || !id.trim()) throw new TypeError('knowledge.id');
}

function check(row: KnowledgeNode | KnowledgeLink) {
    key(row.id);
    if (row.timestamp !== undefined && !Number.isFinite(row.timestamp)) throw new TypeError('knowledge.timestamp');
    if (row.weight !== undefined && !Number.isFinite(row.weight)) throw new TypeError('knowledge.weight');
}

function validate(data: KnowledgePatch) {
    for (const id of data.removeNodes ?? []) key(id);
    for (const id of data.removeLinks ?? []) key(id);
    for (const node of data.nodes ?? []) {
        check(node);
        if (typeof node.label !== 'string') throw new TypeError('knowledge.label');
    }
    for (const edge of data.links ?? []) {
        check(edge);
        key(edge.from);
        key(edge.to);
        if (edge.directed !== undefined && typeof edge.directed !== 'boolean') throw new TypeError('knowledge.directed');
        if (edge.kind !== undefined && edge.kind !== 'link' && edge.kind !== 'similarity' && edge.kind !== 'provenance') {
            throw new TypeError('knowledge.kind');
        }
    }
}

interface Request {
    cancel(): void;
    result: Promise<boolean>;
}

/** Shared identity, selection and local traversal. Treat input rows as immutable. */
export function createKnowledgeGraph(options: KnowledgeOptions = {}) {
    const nodes = new Map<string, KnowledgeNode>();
    const links = new Map<string, KnowledgeLink>();
    const incident = new Map<string, Set<KnowledgeLink>>();
    const requests = new Map<string, Request>();
    const revision = signal(0), pending = signal(0);
    const selection = signal<string | null>(null);
    const query = queries(nodes, incident);
    const { allowNode, allowLink } = options;

    function attach(id: string, edge: KnowledgeLink) {
        let edges = incident.get(id);
        if (!edges) incident.set(id, edges = new Set());
        edges.add(edge);
    }
    function detach(id: string, edge: KnowledgeLink) {
        const edges = incident.get(id)!;
        edges.delete(edge);
        if (!edges.size) incident.delete(id);
    }
    function unlink(id: string) {
        const edge = links.get(id);
        if (!edge) return;
        detach(edge.from, edge);
        if (edge.to !== edge.from) detach(edge.to, edge);
        links.delete(id);
    }
    function drop(id: string) {
        for (const edge of incident.get(id) ?? []) unlink(edge.id);
        nodes.delete(id);
    }

    function cancel(id?: string) {
        if (id !== undefined) requests.get(id)?.cancel();
        else for (const item of [...requests.values()]) item.cancel();
    }

    function apply(data: KnowledgePatch, mode: 'replace' | 'nodes' | 'links' | 'patch' | 'expand') {
        validate(data);
        // Evaluate user policies before mutating any index. A denied update revokes
        // the previous record and any incident links, even for an existing ID.
        const denied = allowNode && new Set(data.nodes?.filter(n => !allowNode(n)).map(n => n.id));
        const blocked = allowLink && new Set(data.links?.filter(e => !allowLink(e)).map(e => e.id));
        const resetNodes = mode === 'replace' || mode === 'nodes';
        const resetLinks = mode === 'replace' || mode === 'links';
        const additions = mode === 'expand';
        batch(() => {
            if (resetNodes || resetLinks || data.removeNodes?.length || data.removeLinks?.length || denied?.size || blocked?.size) cancel();
            if (resetNodes) nodes.clear();
            if (resetLinks) {
                links.clear();
                incident.clear();
            }
            for (const id of data.removeNodes ?? []) drop(id);
            for (const id of data.removeLinks ?? []) unlink(id);
            for (const id of denied ?? []) drop(id);
            for (const id of blocked ?? []) unlink(id);
            for (const n of data.nodes ?? []) {
                if (!denied?.has(n.id) && (!additions || !nodes.has(n.id))) nodes.set(n.id, n);
            }
            for (const edge of data.links ?? []) {
                if (blocked?.has(edge.id) || additions && links.has(edge.id)) continue;
                if (links.has(edge.id)) unlink(edge.id);
                if (denied?.has(edge.from) || denied?.has(edge.to)) continue;
                links.set(edge.id, edge);
                attach(edge.from, edge);
                if (edge.from !== edge.to) attach(edge.to, edge);
            }
            const id = selection.peek();
            if (id !== null && !nodes.has(id)) selection.set(null);
            revision.set(revision.peek() + 1);
        });
    }

    function select(id: string | null) {
        if (id !== null && !nodes.has(id)) return false;
        selection.set(id);
        return true;
    }

    /** Coalesce requests by node. A cancelled page resolves false, even if its loader ignores abort. */
    function expand(id: string, load: KnowledgeLoader): Promise<boolean> {
        if (!nodes.has(id)) throw new RangeError('knowledge.node');
        const running = requests.get(id);
        if (running) return running.result;
        const controller = new AbortController();
        let done!: (value: boolean) => void, fail!: (reason: unknown) => void;
        const result = new Promise<boolean>((resolve, reject) => { done = resolve; fail = reject; });
        function finish() {
            if (requests.get(id) !== request) return false;
            requests.delete(id);
            pending.set(pending.peek() + 1);
            return true;
        }
        const request: Request = { result, cancel() {
            if (!finish()) return;
            controller.abort();
            done(false);
        } };
        requests.set(id, request);
        async function read() {
            try {
                const data = await load(id, controller.signal);
                batch(() => {
                    if (!finish()) return;
                    apply(data, 'expand');
                    done(true);
                });
            } catch (reason) {
                finish();
                fail(reason);
            }
        }
        batch(() => {
            pending.set(pending.peek() + 1);
            void read();
        });
        return result;
    }

    apply(options, 'replace');
    return {
        selected: () => selection(),
        select,
        node(id: string) { revision(); return nodes.get(id); },
        search(...args: Parameters<typeof query.search>) { revision(); return query.search(...args); },
        connections(...args: Parameters<typeof query.connections>) { revision(); return query.connections(...args); },
        path(...args: Parameters<typeof query.path>) { revision(); return query.path(...args); },
        view(...args: Parameters<typeof query.view>) { revision(); return query.view(...args); },
        patch(data: KnowledgePatch) { apply(data, 'patch'); },
        replace(data: KnowledgeBatch) { apply(data, 'replace'); },
        /** Update only this feed. Links stay dormant while either endpoint is absent. */
        replaceNodes(rows: readonly KnowledgeNode[]) { apply({ nodes: rows }, 'nodes'); },
        replaceLinks(edges: readonly KnowledgeLink[]) { apply({ links: edges }, 'links'); },
        loading(id?: string) { pending(); return id === undefined ? requests.size > 0 : requests.has(id); },
        expand,
        cancel,
    };
}

export type KnowledgeGraph = ReturnType<typeof createKnowledgeGraph>;

/** Follow the currently loaded rows, including filters. The caller owns both sources. */
export function bindKnowledgeSources(
    graph: KnowledgeGraph, nodes: KnowledgeSource<KnowledgeNode>, links: KnowledgeSource<KnowledgeLink>,
) {
    let previousNodes: readonly KnowledgeNode[] | undefined;
    let previousLinks: readonly KnowledgeLink[] | undefined;
    const stop = effect(() => {
        const rows = 'data' in nodes ? nodes.data() : nodes;
        const edges = 'data' in links ? links.data() : links;
        untracked(() => {
            if (rows !== previousNodes && edges !== previousLinks) graph.replace({ nodes: rows, links: edges });
            else if (rows !== previousNodes) graph.replaceNodes(rows);
            else if (edges !== previousLinks) graph.replaceLinks(edges);
            previousNodes = rows;
            previousLinks = edges;
        });
    });
    return () => { stop(); graph.cancel(); };
}
