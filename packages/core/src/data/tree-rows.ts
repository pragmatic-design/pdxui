// Tree rows — hierarchical records to the visible list a grid draws (#1670).
//
// A tree is given one of two ways: nested (each row holds its children in `childrenField`) or flat
// (each row names its parent in `parentField`). Either way the result is the list of rows on screen,
// in order, each with what a treegrid announces: its level, its place among its siblings, whether it
// has children and whether they are shown.
//
// Sort and filter act on the tree, not on the flat list: a sort orders siblings and never moves a
// row out of its parent; a filter keeps every row that matches and every ancestor of one, and shows
// those ancestors expanded, so a match is never hidden inside a collapsed parent.

import type { SortDescriptor, FilterDescriptor, CompositeFilter } from './transport';
import { matchesFilters, clientSort } from './data-utils';

export interface TreeShape {
    /** The field that identifies a row. */
    idField: string;
    /** Nested data: the field holding a row's children. */
    childrenField?: string;
    /** Flat data: the field holding the id of a row's parent; empty or unknown makes a root. */
    parentField?: string;
    /** A field that is true on a row whose children are not loaded yet: it shows a toggle anyway. */
    hasChildrenField?: string;
}

export interface TreeView<T> extends TreeShape {
    /** The ids whose children are shown. */
    expanded: ReadonlySet<unknown>;
    /** Children loaded on demand, by parent id; appended to any the data already has. */
    loadedChildren?: ReadonlyMap<unknown, T[]>;
    /** All retained records and parent IDs, including those hidden by a closed branch. */
    onSummary?: (count: number, parents: unknown[]) => void;
    sort?: SortDescriptor[];
    filter?: (FilterDescriptor | CompositeFilter)[];
}

export interface TreeRow<T> {
    row: T;
    id: unknown;
    /** 0 for a root. */
    depth: number;
    /** The parent's id; undefined for a root. */
    parentId: unknown;
    hasChildren: boolean;
    /** Whether its children are shown: expanded by the user, or opened by a filter that matched inside. */
    expanded: boolean;
    /** 1-based place among the visible siblings, and their number (aria-posinset, aria-setsize). */
    posInSet: number;
    setSize: number;
}

interface Node<T> {
    row: T;
    id: unknown;
    children: Node<T>[];
}

type Rec = Record<string, unknown>;

function buildNodes<T>(rows: T[], view: TreeView<T>): Node<T>[] {
    const { idField, childrenField, parentField, loadedChildren } = view;
    const idOf = (row: T) => (row as Rec)[idField];

    if (parentField && !childrenField) {
        const nodes = new Map<unknown, Node<T>>();
        for (const row of rows) nodes.set(idOf(row), { row, id: idOf(row), children: [] });
        const roots: Node<T>[] = [];
        for (const node of nodes.values()) {
            const parentId = (node.row as Rec)[parentField];
            const parent = parentId == null ? undefined : nodes.get(parentId);
            if (parent && parent !== node) parent.children.push(node);
            else roots.push(node);
        }
        if (loadedChildren?.size) attachLoaded(roots, view);
        return roots;
    }

    const toNode = (row: T): Node<T> => {
        const nested = childrenField ? (row as Rec)[childrenField] : undefined;
        return { row, id: idOf(row), children: Array.isArray(nested) ? (nested as T[]).map(toNode) : [] };
    };
    const roots = rows.map(toNode);
    if (loadedChildren?.size) attachLoaded(roots, view);
    return roots;
}

/** Children loaded on demand join the node they were loaded for, wherever it is in the tree. */
function attachLoaded<T>(roots: Node<T>[], view: TreeView<T>): void {
    const loaded = view.loadedChildren!;
    const toNode = (row: T): Node<T> => ({ row, id: (row as Rec)[view.idField], children: [] });
    const walk = (nodes: Node<T>[]) => {
        for (const node of nodes) {
            const extra = loaded.get(node.id);
            if (extra) node.children.push(...extra.map(toNode));
            walk(node.children);
        }
    };
    walk(roots);
}

/**
 * The rows on screen, in order. `expanded` decides which children show; an active filter opens the
 * ancestors of its matches on its own.
 */
export function flattenTree<T>(rows: T[], view: TreeView<T>): TreeRow<T>[] {
    const roots = buildNodes(rows, view);
    const filter = view.filter ?? [];
    const filtering = filter.length > 0;
    const sort = view.sort ?? [];

    // With a filter: the nodes that stay (a match, or an ancestor of one) and the ancestors to open.
    const kept = new Set<Node<T>>();
    const opened = new Set<Node<T>>();
    if (filtering) {
        const visit = (node: Node<T>): boolean => {
            let below = false;
            for (const child of node.children) if (visit(child)) below = true;
            const self = matchesFilters(node.row as Rec, filter);
            if (below) opened.add(node);
            if (self || below) kept.add(node);
            return self || below;
        };
        roots.forEach(visit);
    }

    const isParent = (node: Node<T>) => node.children.length > 0 ||
        (!!view.hasChildrenField && (node.row as Rec)[view.hasChildrenField] === true);
    // Reuse the filtered graph for totals and expand-all. No second index,
    // filter pass or TreeRow allocation for the collapsed descendants.
    if (view.onSummary) {
        let count = 0;
        const parents: unknown[] = [];
        const summarize = (nodes: Node<T>[]) => {
            for (const node of nodes) {
                if (filtering && !kept.has(node)) continue;
                count++;
                if (isParent(node)) parents.push(node.id);
                if (node.children.length) summarize(node.children);
            }
        };
        summarize(roots);
        view.onSummary(count, parents);
    }

    const order = (nodes: Node<T>[]): Node<T>[] => {
        const shown = filtering ? nodes.filter((n) => kept.has(n)) : nodes;
        if (sort.length === 0) return shown;
        const byRow = new Map(shown.map((n) => [n.row as Rec, n]));
        return clientSort(shown.map((n) => n.row as Rec), sort).map((r) => byRow.get(r)!);
    };

    const out: TreeRow<T>[] = [];
    const emit = (nodes: Node<T>[], depth: number, parentId: unknown) => {
        const siblings = order(nodes);
        siblings.forEach((node, i) => {
            const hasChildren = isParent(node);
            const expanded = hasChildren && (view.expanded.has(node.id) || opened.has(node));
            out.push({
                row: node.row, id: node.id, depth, parentId, hasChildren, expanded,
                posInSet: i + 1, setSize: siblings.length,
            });
            if (expanded) emit(node.children, depth + 1, node.id);
        });
    };
    emit(roots, 0, undefined);
    return out;
}
