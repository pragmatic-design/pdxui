import type { KnowledgeFilter, KnowledgeLink, KnowledgeNode, KnowledgeRoute, KnowledgeView, KnowledgeViewOptions } from './types';

export function folded(text: string) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function matches(node: KnowledgeNode, filter: KnowledgeFilter) {
    return (!filter.types || filter.types.includes(node.type ?? ''))
        && (!filter.groups || filter.groups.includes(node.group ?? ''))
        && (filter.since === undefined || node.timestamp !== undefined && node.timestamp >= filter.since)
        && (filter.until === undefined || node.timestamp !== undefined && node.timestamp <= filter.until);
}

function accepts(edge: KnowledgeLink, filter: KnowledgeFilter) {
    return !filter.kinds || filter.kinds.includes(edge.kind ?? 'link');
}

function limit(value: number | undefined, fallback = Infinity) {
    if (value === undefined) return fallback;
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('knowledge.limit');
    return value;
}

/** Missing endpoints may arrive later from a separate feed. Never traverse them. */
export function queries(nodes: Map<string, KnowledgeNode>, incident: Map<string, Set<KnowledgeLink>>) {
    const terms = new WeakMap<KnowledgeNode, string>();
    function search(query: string, filter: KnowledgeFilter = {}, maxNodes?: number) {
        const results: KnowledgeNode[] = [];
        const max = limit(maxNodes);
        if (!max) return results;
        const needle = folded(query.trim());
        for (const n of nodes.values()) {
            if (!matches(n, filter)) continue;
            if (needle) {
                let key = terms.get(n);
                if (key === undefined) {
                    key = folded([n.label, n.id, n.type, n.group, n.origin].join('\n'));
                    terms.set(n, key);
                }
                if (!key.includes(needle)) continue;
            }
            results.push(n);
            if (results.length === max) break;
        }
        return results;
    }

    // One iterative traversal for neighbourhoods and shortest paths. The queue also
    // provides the ordered nodes of a view. Only path queries need a parent map.
    function walk(root: KnowledgeNode, filter: KnowledgeFilter, depth: number, max: number, target?: string, tree?: Set<KnowledgeLink>) {
        const queue = [root];
        const seen = new Set([root.id]);
        const via = target === undefined ? undefined : new Map<string, KnowledgeLink>();
        let end = 1, start = 0, truncated = false;
        outer: for (let layer = 0; layer < depth && start < end; layer++) {
            while (start < end) {
                const id = queue[start++].id;
                for (const edge of incident.get(id) ?? []) {
                    const key = neighbour(edge, id, filter);
                    if (key === undefined || seen.has(key)) continue;
                    const node = nodes.get(key);
                    if (!node || !matches(node, filter)) continue;
                    if (queue.length === max) { truncated = true; break outer; }
                    seen.add(key);
                    queue.push(node);
                    via?.set(key, edge);
                    tree?.add(edge);
                    if (key === target) break outer;
                }
            }
            end = queue.length;
        }
        return { queue, seen, truncated, via };
    }

    function neighbour(edge: KnowledgeLink, id: string, filter: KnowledgeFilter) {
        if (!accepts(edge, filter)) return;
        if (edge.directed !== false && (
            filter.direction === 'out' && edge.from !== id || filter.direction === 'in' && edge.to !== id
        )) return;
        return edge.from === id ? edge.to : edge.from;
    }

    function connections(id: string, filter: KnowledgeFilter = {}) {
        const root = nodes.get(id);
        const edges: KnowledgeLink[] = [];
        if (root && matches(root, filter)) {
            for (const edge of incident.get(id) ?? []) {
                const key = neighbour(edge, id, filter);
                const n = key === undefined ? undefined : nodes.get(key);
                if (n && matches(n, filter)) edges.push(edge);
            }
        }
        return edges;
    }

    function path(from: string, to: string, filter: KnowledgeFilter = {}): KnowledgeRoute | null {
        const first = nodes.get(from), last = nodes.get(to);
        if (!first || !last || !matches(first, filter) || !matches(last, filter)) return null;
        if (first === last) return { nodes: [first], links: [] };
        const { via } = walk(first, filter, limit(filter.depth), Infinity, to);
        if (!via?.has(to)) return null;
        const route = [last], links: KnowledgeLink[] = [];
        let id = to;
        while (id !== from) {
            const edge = via.get(id)!;
            id = edge.from === id ? edge.to : edge.from;
            links.push(edge);
            route.push(nodes.get(id)!);
        }
        return { nodes: route.reverse(), links: links.reverse() };
    }

    function view(filter: KnowledgeViewOptions = {}): KnowledgeView {
        const max = limit(filter.maxNodes), count = limit(filter.maxLinks);
        const tree = filter.focus !== undefined && count < Infinity ? new Set<KnowledgeLink>() : undefined;
        let queue: KnowledgeNode[], seen: Set<string>, truncated: boolean;
        if (filter.focus !== undefined) {
            const root = nodes.get(filter.focus);
            const found = !!root && matches(root, filter);
            if (!found || !max) return { nodes: [], links: [], truncated: found };
            ({ queue, seen, truncated } = walk(root, filter, limit(filter.depth, 1), max, undefined, tree));
        } else {
            queue = [];
            seen = new Set();
            truncated = false;
            for (const n of nodes.values()) {
                if (!matches(n, filter)) continue;
                if (queue.length === max) { truncated = true; break; }
                queue.push(n);
                seen.add(n.id);
            }
        }
        // A parallel edge must not consume the last slot needed to reach another note.
        // Prefer the discovery tree, then add other links once from the source side.
        const links: KnowledgeLink[] = [];
        if (tree) {
            for (const edge of tree) {
                if (links.length === count) return { nodes: queue, links, truncated: true };
                links.push(edge);
            }
        }
        outer: for (const n of queue) {
            for (const edge of incident.get(n.id) ?? []) {
                if (edge.from !== n.id || !seen.has(edge.to) || tree?.has(edge) || !accepts(edge, filter)) continue;
                if (links.length === count) { truncated = true; break outer; }
                links.push(edge);
            }
        }
        return { nodes: queue, links, truncated };
    }

    return { search, connections, path, view };
}
