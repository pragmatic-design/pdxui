import type { KnowledgeFilter, KnowledgeGraph, KnowledgeLink, KnowledgeRoute } from './model';
import { text } from './knowledge-graph-strings';

export function rows(graph: KnowledgeGraph, id: string, filter: KnowledgeFilter) {
    return graph.connections(id, filter).map(edge => {
        const incoming = edge.to === id;
        const node = graph.node(incoming ? edge.from : edge.to)!;
        const direction = edge.directed === false ? 'both' : incoming ? 'incoming' : 'outgoing';
        return { edge, node, direction };
    });
}

export function linkName(edge: KnowledgeLink) {
    return edge.label || text(edge.kind ?? 'link');
}

export function traceSteps(route: KnowledgeRoute | null) {
    if (!route) return [];
    return route.nodes.map((node, i) => {
        const link = route.links[i - 1];
        return { node, label: link ? linkName(link) : '' };
    });
}

export function validCount(value: number, fallback: number) {
    return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}
