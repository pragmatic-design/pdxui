// Grid tree — hierarchical rows in pdx-data-grid (#1670).
//
// The rows on screen come from core's flattenTree; this module keeps what the grid adds to it: which
// rows are expanded (persisted with the grid's stateKey), the children loaded on demand, the indent
// and toggle drawn in the tree column, the treegrid ARIA on each row, and the keys that open and
// close a row.

import { signal, flattenTree, DEV } from '@pdxui/core';
import type { TreeRow, SortDescriptor, FilterDescriptor, CompositeFilter, ReadonlySignal } from '@pdxui/core';
import type { GridContext } from './grid-context';
import { GRID_WIDGET } from './grid-context';
import { t } from './grid-i18n';

type Rec = Record<string, unknown>;

export interface GridTreeConfig {
    idField: string;
    /** Nested data: the field with a row's children. */
    childrenField: string;
    /** Flat data: the field with a row's parent id. */
    parentField: string;
    /** A field true on a row whose children are loaded on demand. */
    hasChildrenField: string;
    /** The column that draws the indent and the toggle. */
    column: string;
    loadChildren: ((row: Rec) => Promise<Rec[]>) | null;
    /** The grid's stateKey: the expanded rows are kept under it. Empty: not kept. */
    stateKey: string;
    initialExpanded: unknown[] | null;
    /** A row was opened or closed by the user or the API. */
    onToggle: (id: unknown, open: boolean) => void;
}

export interface GridTree {
    /** The column that draws the indent and the toggle. */
    column: string;
    /** The tree facts of each row on screen, by id. */
    info: Map<unknown, TreeRow<Rec>>;
    /** Changes whenever the rows on screen change shape: an expand, a collapse, children arriving. */
    version: ReadonlySignal<number>;
    /** The rows on screen, from the data, the sort and the filter. */
    compute(rows: Rec[], sort: SortDescriptor[], filter: (FilterDescriptor | CompositeFilter)[]): Rec[];
    /** Open or close a row; `open` omitted flips it. */
    toggle(id: unknown, open?: boolean): void;
    expandAll(): void;
    collapseAll(): void;
    /** The ids of the expanded rows. */
    expandedIds(): unknown[];
    /** The records the tree holds, at every level, that the filter keeps. */
    count(): number;
}

/** Whether the grid is in tree mode: one of the two data shapes is named. */
export function isTreeConfigured(childrenField: string, parentField: string): boolean {
    return !!childrenField || !!parentField;
}

function storageKey(stateKey: string): string {
    return `pdx-grid-${stateKey}-tree`;
}

function readExpanded(stateKey: string): unknown[] | null {
    if (!stateKey || typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem(storageKey(stateKey));
    if (!saved) return null;
    try {
        const ids = JSON.parse(saved);
        return Array.isArray(ids) ? ids : null;
    } catch (err) {
        if (DEV) console.warn(`[pdx-data-grid] the expanded rows kept under "${stateKey}" are not JSON and were ignored.`, err);
        return null;
    }
}

function writeExpanded(stateKey: string, ids: unknown[]): void {
    if (!stateKey || typeof localStorage === 'undefined') return;
    try {
        localStorage.setItem(storageKey(stateKey), JSON.stringify(ids));
    } catch (err) {
        if (DEV) console.warn(`[pdx-data-grid] the expanded rows could not be kept under "${stateKey}".`, err);
    }
}

export function createGridTree(cfg: GridTreeConfig): GridTree {
    const expanded = new Set<unknown>(readExpanded(cfg.stateKey) ?? cfg.initialExpanded ?? []);
    const loaded = new Map<unknown, Rec[]>();
    const loading = new Set<unknown>();
    const version = signal(0);
    const info = new Map<unknown, TreeRow<Rec>>();
    /** Every row with children seen by the last compute, for expandAll. */
    let parents: unknown[] = [];
    /** Every record the last compute kept, at every level, for the footer's count. */
    let records = 0;

    const bump = () => version.set((v) => v + 1);
    const persist = () => writeExpanded(cfg.stateKey, [...expanded]);

    function compute(rows: Rec[], sort: SortDescriptor[], filter: (FilterDescriptor | CompositeFilter)[]): Rec[] {
        const visible = flattenTree<Rec>(rows, {
            idField: cfg.idField,
            childrenField: cfg.childrenField || undefined,
            parentField: cfg.parentField || undefined,
            hasChildrenField: cfg.hasChildrenField || undefined,
            expanded, loadedChildren: loaded, sort, filter,
        });
        info.clear();
        for (const r of visible) info.set(r.id, r);
        // Every row the data holds, open or not: expanding all opens nested parents too, and the
        // footer counts every record the filter keeps.
        const all = flattenTree<Rec>(rows, {
            idField: cfg.idField,
            childrenField: cfg.childrenField || undefined,
            parentField: cfg.parentField || undefined,
            hasChildrenField: cfg.hasChildrenField || undefined,
            expanded: { has: () => true } as unknown as ReadonlySet<unknown>,
            loadedChildren: loaded, filter,
        });
        parents = all.filter((r) => r.hasChildren).map((r) => r.id);
        records = all.length;
        return visible.map((r) => r.row);
    }

    function load(id: unknown): void {
        const row = info.get(id)?.row;
        if (!row || !cfg.loadChildren || loaded.has(id) || loading.has(id)) return;
        // Only a row whose children are not in the data asks for them.
        const nested = cfg.childrenField ? row[cfg.childrenField] : undefined;
        if (Array.isArray(nested) && nested.length > 0) return;
        if (!cfg.hasChildrenField || row[cfg.hasChildrenField] !== true) return;
        loading.add(id);
        cfg.loadChildren(row).then(
            (children) => { loaded.set(id, children ?? []); loading.delete(id); bump(); },
            (err) => {
                loading.delete(id);
                expanded.delete(id);
                persist();
                if (DEV) console.warn('[pdx-data-grid] loadChildren rejected; the row was closed again.', err);
                bump();
            },
        );
    }

    function toggle(id: unknown, open?: boolean): void {
        const isOpen = expanded.has(id) || !!info.get(id)?.expanded;
        const next = open ?? !isOpen;
        if (next === isOpen && expanded.has(id) === next) return;
        if (next) expanded.add(id);
        else expanded.delete(id);
        persist();
        if (next) load(id);
        cfg.onToggle(id, next);
        bump();
    }

    return {
        column: cfg.column,
        info,
        version,
        compute,
        toggle,
        expandAll() {
            for (const id of parents) expanded.add(id);
            persist();
            bump();
        },
        collapseAll() {
            expanded.clear();
            persist();
            bump();
        },
        expandedIds: () => [...expanded],
        count: () => records,
    };
}

/**
 * The tree column's cell: an indent for the row's level and, for a row with children, the toggle.
 * The toggle is the cell's one control (GRID_WIDGET), so the roving tab stop lands on it and Enter
 * or Space presses it; the row itself carries aria-expanded (treegrid pattern).
 */
export function decorateTreeCell(gc: GridContext, td: HTMLElement, row: TreeRow<Rec>): void {
    const lead = document.createElement('span');
    lead.className = 'pdx-dg-tree-lead';
    lead.style.setProperty('--pdx-dg-tree-depth', String(row.depth));
    if (row.hasChildren) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'pdx-dg-tree-toggle';
        toggle.dataset.part = 'tree-toggle';
        toggle.setAttribute(GRID_WIDGET, '');
        toggle.tabIndex = -1;
        toggle.setAttribute('aria-label', t(row.expanded ? 'tree.collapse' : 'tree.expand'));
        const chevron = document.createElement('span');
        chevron.className = 'pdx-disclosure';
        chevron.setAttribute('aria-hidden', 'true');
        toggle.setAttribute('aria-expanded', String(row.expanded));
        toggle.appendChild(chevron);
        toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            gc.tree?.toggle(row.id);
        });
        lead.appendChild(toggle);
    } else {
        const spacer = document.createElement('span');
        spacer.className = 'pdx-dg-tree-spacer';
        spacer.setAttribute('aria-hidden', 'true');
        lead.appendChild(spacer);
    }
    td.classList.add('pdx-dg-td-tree');
    td.insertBefore(lead, td.firstChild);
}

/** The treegrid row attributes: level, place among siblings, and expanded when it has children. */
export function applyTreeRowAria(rowEl: HTMLElement, row: TreeRow<Rec>): void {
    rowEl.setAttribute('aria-level', String(row.depth + 1));
    rowEl.setAttribute('aria-posinset', String(row.posInSet));
    rowEl.setAttribute('aria-setsize', String(row.setSize));
    if (row.hasChildren) rowEl.setAttribute('aria-expanded', String(row.expanded));
    else rowEl.removeAttribute('aria-expanded');
}

/** What a key did on the tree column: used in place, a move to the parent row, or nothing. */
export type TreeKeyResult = { kind: 'handled' } | { kind: 'parent'; id: unknown } | { kind: 'pass' };

/**
 * Right and Left on a cell of the tree column, treegrid style: Right opens a closed row, Left closes
 * an open one or moves to the parent. `pass` leaves the key to the grid's own arrow handling.
 */
export function treeKey(gc: GridContext, key: string, rowId: unknown, field: string): TreeKeyResult {
    const tree = gc.tree;
    const row = tree && field === tree.column ? tree.info.get(rowId) : undefined;
    if (!tree || !row) return { kind: 'pass' };
    if (key === 'ArrowRight' && row.hasChildren && !row.expanded) {
        tree.toggle(rowId, true);
        return { kind: 'handled' };
    }
    if (key === 'ArrowLeft') {
        if (row.hasChildren && row.expanded) {
            tree.toggle(rowId, false);
            return { kind: 'handled' };
        }
        if (row.parentId !== undefined) return { kind: 'parent', id: row.parentId };
    }
    return { kind: 'pass' };
}
