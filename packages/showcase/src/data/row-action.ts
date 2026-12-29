import type { CellRow, DataSource } from '@pdxui/core';
import type { StoredRow } from './memory-store';

/**
 * One menu action for the whole grid. Suppress a repeat only while that same
 * record is being written. Only the last requested result may open an editor.
 */
export function createRowAction<T extends StoredRow, R>(
    source: Pick<DataSource<T>, 'getById' | 'refresh'>,
    write: (row: T, signal: AbortSignal) => Promise<R>,
    open: (result: R) => void,
    refused: (message: string) => void,
    allowed?: (row: T) => boolean,
) {
    const active = new Map<number, AbortController>();
    let latest = 0;
    let disposed = false;
    let scheduled: Promise<void> | undefined;

    function disabled(row: CellRow): boolean {
        if (disposed || active.has(Number(row.id))) return true;
        if (!allowed) return false;
        const record = source.getById(Number(row.id));
        return !record || !allowed(record);
    }

    async function onSelect(row: CellRow): Promise<void> {
        if (disposed || active.has(Number(row.id))) return;
        // The menu can outlive a sort, filter or deletion. Resolve the current record by id.
        const record = source.getById(Number(row.id));
        if (!record || (allowed && !allowed(record))) return;
        const { id } = record;
        const request = ++latest;
        const controller = new AbortController();
        active.set(id, controller);
        try {
            const result = await write(record, controller.signal);
            if (disposed) return;
            // Share only a read that has not started yet. A later write needs a
            // fresh snapshot even if an earlier read is still in flight.
            scheduled ??= Promise.resolve().then(() => {
                scheduled = undefined;
                if (!disposed) return source.refresh();
            });
            await scheduled;
            if (!disposed && request === latest) open(result);
        } catch (error) {
            if (!disposed) refused(error instanceof Error ? error.message : String(error));
        } finally {
            active.delete(id);
        }
    }

    return {
        disabled, onSelect,
        dispose() {
            disposed = true;
            for (const controller of active.values()) controller.abort();
            active.clear();
        },
    };
}
