// How a data source records its edits into a History (#1706).
//
// An edit is recorded as the tracked entry its row had before and the one it has after. Undo puts
// the earlier entry back, so the change set reads exactly as it did: a value taken back to the one
// the server sent is no change at all, not an update that happens to match. The removal of an edited
// row brings the edit back with the row.
//
// That holds while the entry the step left is still there. Once a sync has saved it, the tracked
// entry is gone and the server holds the new value; putting the old entry back would show the old
// value over a server that still has the new one. So the step is then taken back the only way left:
// as a new edit, through the source's own add, update and remove, which the next sync sends.

import type { History } from './history';

/** What the recorder needs of the source: its tracked entries by id, the row the view shows, its writes. */
export interface TrackedAccess<E, T> {
    get(id: unknown): E | undefined;
    /** Set the row's tracked entry, or drop it with `undefined`. */
    put(id: unknown, entry: E | undefined): void;
    row(id: unknown): T | undefined;
    add(item: T): void;
    update(item: T): void;
    remove(item: T): void;
}

/** Run `write`, an edit to the row `id`, and push the step that takes it back and forth. */
export function recordTrackedEdit<E, T>(
    history: History,
    access: TrackedAccess<E, T>,
    id: unknown,
    write: () => void,
): void {
    const prev = access.get(id);
    const before = access.row(id);
    write();
    const next = access.get(id);
    if (prev === next) return;
    const after = access.row(id);

    /** Move the row from the entry `from` to `to`, whose rows the view showed as `fromRow` and `toRow`. */
    function move(to: E | undefined, from: E | undefined, toRow: T | undefined, fromRow: T | undefined): void {
        if (access.get(id) === from) {
            access.put(id, to);
            return;
        }
        // Saved since: take it back by a new edit.
        if (toRow === undefined) {
            const shown = access.row(id) ?? fromRow;
            if (shown !== undefined) access.remove(shown);
        } else if (access.row(id) === undefined) {
            access.add(toRow);
        } else {
            access.update(toRow);
        }
    }

    history.push({
        undo: () => move(prev, next, before, after),
        redo: () => move(next, prev, after, before),
    });
}
