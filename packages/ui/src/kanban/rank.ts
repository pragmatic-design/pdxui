import { batch, type DataSource } from '@pdxui/core';
import { rankBetween } from '../shared/rank';

type Row = Record<string, unknown>;

// Missing ranks are tied in input order until a drop needs to split that tie.
function rank(row: Row, field: string): number {
    const n = row[field];
    return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

export function ordered<T extends Row>(rows: readonly T[], field: string): T[] {
    return rows.slice().sort((a, b) => rank(a, field) - rank(b, field));
}

/**
 * Insert between neighbours with a single update. For a filtered local
 * projection, keep unseen cards in the ranking without fetching remote rows.
 * Equal or adjacent floating-point ranks require fresh space in this lane.
 */
export function moveInSource<T extends Row>(
    source: DataSource<T>, item: T, target: string, index: number, visible: T[],
    column: string, field: string,
): T {
    const all = source.localRows?.();
    const filtered = all && all.length !== source.data().length;
    const lane = filtered ? ordered(all.filter(row => String(row[column]) === target), field) : visible;
    const rest = lane.filter(row => row !== item);
    if (filtered) {
        const next = visible.filter(row => row !== item)[index];
        index = next ? rest.indexOf(next) : rest.length;
    }
    const before = rest[index - 1], after = rest[index];
    const value = rankBetween(before && rank(before, field), after && rank(after, field));
    if (value !== undefined) {
        const moved = { ...item, [column]: target, [field]: value };
        source.update(moved);
        return moved;
    }
    const placed = { ...item, [column]: target, [field]: index };
    rest.splice(index, 0, placed);
    function write() {
        for (const [i, row] of rest.entries()) {
            if (i === index) source.update(placed);
            else if (row[field] !== i) source.update({ ...row, [field]: i });
        }
    }
    batch(() => source.history ? source.history.transact(write) : write());
    return placed;
}
