/** A read-only view over the original record, also usable as a pdx-tree node. */
export type HierarchyNode<T> = {
    readonly id: string;
    readonly label: string;
    readonly row: T;
    readonly children: readonly HierarchyNode<T>[];
};

export interface Hierarchy<T> {
    roots: HierarchyNode<T>[];
    get(id: string): HierarchyNode<T> | undefined;
    /** From the root through the requested node, or empty for an unknown ID. */
    path(id: string): HierarchyNode<T>[];
    /** Case-insensitive label matches in input order. Blank queries return no results. */
    find(query: string, limit?: number): HierarchyNode<T>[];
}

export interface HierarchyOptions<T> {
    id(row: T): string;
    parent(row: T): string | null | undefined;
    label(row: T): string;
}

/**
 * Index a complete set of reporting relationships for navigation and search.
 * Parents may follow children in the input. Reject missing parents, duplicate
 * IDs and cycles instead of silently hiding a disconnected part of the tree.
 */
export function createHierarchy<T>(rows: Iterable<T>, options: HierarchyOptions<T>): Hierarchy<T> {
    type Node = HierarchyNode<T> & { children: HierarchyNode<T>[] };
    const roots: Node[] = [];
    const nodes = new Map<string, Node>();
    const parents = new Map<string, Node>();
    for (const row of rows) {
        const id = options.id(row);
        if (nodes.has(id)) throw new RangeError(`Duplicate node: ${id}`);
        nodes.set(id, { id, label: options.label(row), row, children: [] });
    }
    for (const node of nodes.values()) {
        const id = options.parent(node.row);
        if (id == null) {
            roots.push(node);
        } else {
            const parent = nodes.get(id);
            if (!parent) throw new RangeError(`Unknown parent: ${id}`);
            parent.children.push(node);
            parents.set(node.id, parent);
        }
    }
    // With at most one incoming edge, every cycle is unreachable from a root.
    const queue: HierarchyNode<T>[] = roots.slice();
    for (let i = 0; i < queue.length; i++) {
        for (const child of queue[i].children) queue.push(child);
    }
    if (queue.length !== nodes.size) throw new RangeError('Cycle in hierarchy');

    return {
        roots,
        get: id => nodes.get(id),
        path(id) {
            const path: HierarchyNode<T>[] = [];
            for (let node = nodes.get(id); node; node = parents.get(node.id)) path.push(node);
            return path.reverse();
        },
        find(query, limit = Infinity) {
            const term = query.trim().toLowerCase();
            const hits: HierarchyNode<T>[] = [];
            if (term && limit > 0) {
                for (const node of nodes.values()) {
                    if (node.label.toLowerCase().includes(term)) hits.push(node);
                    if (hits.length >= limit) break;
                }
            }
            return hits;
        },
    };
}
