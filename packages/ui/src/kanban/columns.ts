/** Optional board management. The card field always holds a stable key, never the editable title. */
export interface KanbanColumn {
    key: string;
    label: string;
    limit?: number;
}

export type ColumnChange =
    | { type: 'add'; column: KanbanColumn }
    | { type: 'rename'; key: string; label: string }
    | { type: 'move'; key: string; index: number }
    | { type: 'close'; key: string };

export type ColumnResult =
    | { ok: true; columns: KanbanColumn[] }
    | { ok: false; reason: 'denied' | 'invalid' | 'occupied' | 'last' | 'unchanged' };

/**
 * Prepare an immutable change before sending it to the store. A close needs an
 * authoritative count (including cards outside the visible page). Missing counts
 * fail closed. The server must also check permissions and occupancy at write time.
 */
export function changeKanbanColumns(
    columns: readonly KanbanColumn[],
    change: ColumnChange,
    policy: { allowed: boolean; count: (key: string) => number | undefined },
): ColumnResult {
    if (!policy.allowed) return { ok: false, reason: 'denied' };
    const invalid = { ok: false, reason: 'invalid' } as const;
    if (change.type === 'add') {
        const { key, label, limit } = change.column;
        if (!key || /\s/.test(key) || !label.trim() || columns.some(c => c.key === key)) return invalid;
        if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) return invalid;
        return { ok: true, columns: [...columns, { ...change.column, label: label.trim() }] };
    }
    const at = columns.findIndex(c => c.key === change.key);
    const column = columns[at];
    if (!column) return invalid;
    const unchanged = { ok: false, reason: 'unchanged' } as const;
    const next = columns.slice();
    switch (change.type) {
        case 'close':
            if (columns.length === 1) return { ok: false, reason: 'last' };
            if (policy.count(change.key) !== 0) return { ok: false, reason: 'occupied' };
            next.splice(at, 1);
            break;
        case 'move':
            if (!Number.isInteger(change.index) || change.index < 0 || change.index >= next.length) return invalid;
            if (change.index === at) return unchanged;
            next.splice(at, 1);
            next.splice(change.index, 0, column);
            break;
        case 'rename': {
            const label = change.label.trim();
            if (!label) return invalid;
            if (column.label === label) return unchanged;
            next[at] = { ...column, label };
            break;
        }
    }
    return { ok: true, columns: next };
}
