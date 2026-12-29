// In-memory transport for DataSource — client-side sort, filter, page, group, CRUD.
// Usage: createDataSource([...]) or createDataSource({ data: [...] })

import type { IDataTransport, DataRequest, DataResponse, ChangeSet } from './transport';
import { matchesFilters, sortRows, clientGroup } from './data-utils';
import type { GroupResult } from './data-utils';

export interface ArrayTransportOptions<T> {
    /** Initial data array. The transport operates on a copy. */
    data: T[];
    /** Field used as unique ID. Default: 'id'. */
    idField?: string;
}

let _autoId = 0;

/**
 * A {@link createDataSource} backend over an in-memory array: sorting, filtering, paging, grouping
 * and CRUD, all client-side.
 *
 * It works on a COPY of the array it is given, so the caller's data is never mutated behind its
 * back. Use it when the whole dataset is already in the browser — a picker's options, a settings
 * table. An unsorted page without filters copies just that page. Sorting and filtering still
 * work on the whole dataset before the page is taken.
 */
export function arrayTransport<T extends Record<string, unknown>>(
    options: ArrayTransportOptions<T>,
): IDataTransport<T> & { replaceData(data: T[]): void; snapshot(): T[] } {
    const idField = options.idField ?? 'id';
    // Work on a mutable copy
    let _items = options.data.slice();

    async function read(request: DataRequest): Promise<DataResponse<T>> {
        // Filtering creates an owned array. Otherwise copy only what we return,
        // unless sorting needs a private copy of the complete dataset first.
        let result = request.filter?.length
            ? _items.filter(item => matchesFilters(item, request.filter))
            : _items;
        const total = result.length;
        const page = !request.all && request.pageSize > 0;
        if (result === _items && (!page || request.sort.length)) result = _items.slice();
        if (request.sort.length) sortRows(result, request.sort);

        // Groups cover the entire result, even when returning one page.
        let groups: GroupResult<T>[] | undefined;
        if (request.group && request.group.length > 0) {
            groups = clientGroup(result, request.group);
        }

        if (page) {
            const start = (request.page - 1) * request.pageSize;
            result = result.slice(start, start + request.pageSize);
        }

        return { data: result, total, groups };
    }

    async function create(item: Partial<T>): Promise<T> {
        const newItem = { ...item } as T;
        if (!(idField in newItem) || newItem[idField] == null) {
            (newItem as Record<string, unknown>)[idField] = `__auto_${++_autoId}`;
        }
        _items.push(newItem);
        return newItem;
    }

    async function update(item: T): Promise<T> {
        const id = item[idField];
        const idx = _items.findIndex(i => i[idField] === id);
        if (idx >= 0) _items[idx] = item;
        return item;
    }

    async function patch(id: unknown, partial: Partial<T>): Promise<T> {
        const idx = _items.findIndex(i => i[idField] === id);
        if (idx < 0) throw new Error(`Item not found: ${id}`);
        _items[idx] = { ..._items[idx], ...partial };
        return _items[idx];
    }

    async function destroy(item: T): Promise<void> {
        const id = item[idField];
        _items = _items.filter(i => i[idField] !== id);
    }

    async function batchSync(changes: ChangeSet<T>): Promise<ChangeSet<T>> {
        const results: ChangeSet<T> = { added: [], updated: [], removed: [] };
        for (const item of changes.removed) { await destroy(item); results.removed.push(item); }
        for (const item of changes.updated) { results.updated.push(await update(item)); }
        for (const item of changes.added) { results.added.push(await create(item)); }
        return results;
    }

    // Swap the backing snapshot without replacing the source (its filters, sort and selection).
    // The source's next read applies those descriptors to the new rows.
    function replaceData(data: T[]): void { _items = data.slice(); }

    return { read, create, update, patch, destroy, batch: batchSync, replaceData, snapshot: () => _items.slice() };
}
