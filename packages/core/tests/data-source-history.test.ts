// A data source that records its edits into an undo stack (#1706): undo goes back through the same
// change tracking, so the change set says the truth at every step, a value restored to its original
// reads as unchanged, and an edit already saved is taken back by a new edit that a sync sends.
import { describe, it, expect, vi } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { createHistory } from '../src/data/history';
import type { IDataTransport, DataRequest, DataResponse } from '../src/data/transport';

interface Row extends Record<string, unknown> { id: number; name: string }

const ROWS: Row[] = [
    { id: 1, name: 'Alpha' }, { id: 2, name: 'Bravo' }, { id: 3, name: 'Charlie' },
];

it('undoes a saved ancestor edit outside the filtered local view without adding or removing it', async () => {
    const source = createDataSource({ data: ROWS, pageSize: 0, history: true });
    source.setFilter([{ field: 'name', operator: 'eq', value: 'Bravo' }]);
    await vi.waitFor(() => expect(source.data()).toHaveLength(1));
    source.patch(1, { name: 'Renamed' });
    await source.sync();
    const names = () => source.localRows?.()?.map(r => r.name);
    expect(names()).toEqual(['Renamed', 'Bravo', 'Charlie']);
    source.history!.undo();
    expect(names()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(source.changes().updated).toEqual([ROWS[0]]);
    source.history!.redo();
    expect(names()).toEqual(['Renamed', 'Bravo', 'Charlie']);
    expect(source.data()).toEqual([ROWS[1]]);
    source.dispose();
});

function transportOf() {
    const rows = ROWS.map(r => ({ ...r }));
    return {
        rows,
        read: vi.fn(async (req: DataRequest): Promise<DataResponse<Row>> => ({
            data: rows.slice((req.page - 1) * req.pageSize, req.page * req.pageSize).map(r => ({ ...r })),
            total: rows.length,
        })),
        create: vi.fn(async (item: Row) => item),
        update: vi.fn(async (item: Row) => {
            const i = rows.findIndex(r => r.id === item.id);
            if (i >= 0) rows[i] = { ...item };
            return item;
        }),
        destroy: vi.fn(async () => {}),
    } satisfies IDataTransport<Row> & { rows: Row[] };
}

async function loaded(history: boolean | ReturnType<typeof createHistory> = true, transport = transportOf()) {
    const ds = createDataSource<Row>({ transport, pageSize: 10, history });
    await vi.waitFor(() => expect(ds.data()).toHaveLength(3));
    return ds;
}

const names = (ds: { data: () => Row[] }): string[] => ds.data().map(r => r.name);
const summary = (ds: { changes: () => { added: Row[]; updated: Row[]; removed: Row[] } }) => {
    const cs = ds.changes();
    return {
        added: cs.added.map(r => r.name),
        updated: cs.updated.map(r => r.name),
        removed: cs.removed.map(r => r.name),
    };
};

describe('an edit made while a sync is in flight', () => {
    // Not about history, found by it: two quick undos in a grid that saves each edit. A grid in cell
    // mode syncs on every commit, so Tab-Tab through two cells is the same race.
    it('a caller queued behind an existing sync waits for its own transport', async () => {
        const transport = transportOf();
        let release!: () => void;
        const held = new Promise<void>(resolve => { release = resolve; });
        transport.update.mockImplementationOnce(async row => { await held; return row; });
        const ds = await loaded(false, transport);
        ds.patch(1, { name: 'first' });
        const first = ds.sync();
        ds.patch(2, { name: 'second' });
        const acknowledged = vi.fn();
        const second = ds.sync().then(acknowledged);
        await Promise.resolve();
        const early = acknowledged.mock.calls.length;
        release();
        await Promise.all([first, second]);
        expect(early).toBe(0);
        expect(acknowledged).toHaveBeenCalledOnce();
        expect(transport.rows[1].name).toBe('second');
    });

    it('is kept and sent by the next sync, not dropped by the one in flight', async () => {
        const transport = transportOf();
        const ds = await loaded(false, transport);
        ds.patch(1, { name: 'A1' });
        const first = ds.sync();
        ds.patch(2, { name: 'B1' });
        const second = ds.sync();   // queued behind the first, as a grid's next commit does
        await first;
        await second;
        await vi.waitFor(() => expect(transport.update).toHaveBeenCalledTimes(2));
        expect(transport.rows.map(r => r.name)).toEqual(['A1', 'B1', 'Charlie']);
        expect(ds.hasChanges()).toBe(false);
    });

    it('is kept when the sync in flight fails', async () => {
        const transport = transportOf();
        let fail = true;
        transport.update.mockImplementation(async (item: Row) => {
            if (fail && item.id === 1) throw new Error('refused');
            const i = transport.rows.findIndex(r => r.id === item.id);
            transport.rows[i] = { ...item };
            return item;
        });
        const ds = await loaded(false, transport);
        ds.patch(1, { name: 'A1' });
        const first = ds.sync();
        ds.patch(2, { name: 'B1' });
        await first;
        fail = false;
        expect(summary(ds).updated.sort()).toEqual(['A1', 'B1']);
    });

    it('is kept by an optimistic source too', async () => {
        const transport = transportOf();
        const ds = createDataSource<Row>({ transport, pageSize: 10, optimistic: true });
        await vi.waitFor(() => expect(ds.data()).toHaveLength(3));
        transport.update.mockImplementationOnce(async () => { throw new Error('refused'); });
        ds.patch(1, { name: 'A1' });
        const first = ds.sync();
        ds.patch(2, { name: 'B1' });
        await first;
        expect(summary(ds).updated.sort()).toEqual(['A1', 'B1']);
    });
});

describe('a data source with `history`', () => {
    it('has no history unless asked for one', async () => {
        const ds = await loaded(false);
        expect(ds.history).toBeNull();
    });

    it('uses the History it is given, so two editors can share one stack', async () => {
        const shared = createHistory();
        const ds = await loaded(shared);
        expect(ds.history).toBe(shared);
        ds.patch(1, { name: 'A1' });
        expect(shared.canUndo()).toBe(true);
    });

    it('undoing unsaved edits after a server push reveals the current server row', async () => {
        const ds = await loaded();
        ds.patch(1, { name: 'first' });
        ds.patch(1, { name: 'second' });
        for (const name of ['server-1', 'server-2']) {
            expect(ds.applyServerChange({ type: 'updated', item: { id: 1, name } })).toBe('shadowed');
        }
        ds.history!.undo();
        expect(ds.getById(1)?.name).toBe('first');
        ds.history!.undo();
        expect(ds.getById(1)?.name).toBe('server-2');
        expect(ds.hasChanges()).toBe(false);
        ds.history!.redo();
        expect(ds.getById(1)?.name).toBe('first');
        ds.history!.redo();
        expect(ds.getById(1)?.name).toBe('second');
        ds.cancelChanges();
        expect(ds.getById(1)?.name).toBe('server-2');
    });

    it('redo after a push computes a patch against the new server value', async () => {
        const transport = transportOf();
        const patch = vi.fn(async (_id: unknown, _changes: Partial<Row>) => {});
        const ds = await loaded(true, Object.assign(transport, { patch }));
        ds.patch(1, { name: 'Alpha' });
        ds.history!.undo();
        ds.applyServerChange({ type: 'updated', item: { id: 1, name: 'first' } });
        ds.history!.redo();
        await ds.sync();
        expect(patch).toHaveBeenCalledWith(1, { name: 'Alpha' });
        expect(transport.update).not.toHaveBeenCalled();
    });

    it('records three edits, and the change set matches each step back and forth', async () => {
        const ds = await loaded();
        ds.patch(1, { name: 'A1' });
        ds.patch(2, { name: 'B1' });
        ds.patch(1, { name: 'A2' });
        expect(summary(ds).updated).toEqual(['A2', 'B1']);

        ds.history!.undo();
        expect(names(ds)).toEqual(['A1', 'B1', 'Charlie']);
        expect(summary(ds).updated).toEqual(['A1', 'B1']);

        ds.history!.undo();
        expect(names(ds)).toEqual(['A1', 'Bravo', 'Charlie']);
        expect(summary(ds).updated).toEqual(['A1']);

        ds.history!.redo();
        expect(names(ds)).toEqual(['A1', 'B1', 'Charlie']);
        expect(summary(ds).updated).toEqual(['A1', 'B1']);
    });

    it('a value restored to its original reads as unchanged, not as changed twice', async () => {
        const ds = await loaded();
        ds.patch(2, { name: 'B1' });
        ds.history!.undo();
        expect(ds.hasChanges()).toBe(false);
        expect(summary(ds)).toEqual({ added: [], updated: [], removed: [] });
    });

    it('undoes an add and a remove, and redoes them', async () => {
        const ds = await loaded();
        ds.add({ id: 9, name: 'Nine' });
        ds.remove(ds.getById(3)!);
        expect(summary(ds)).toEqual({ added: ['Nine'], updated: [], removed: ['Charlie'] });

        ds.history!.undo();
        expect(summary(ds)).toEqual({ added: ['Nine'], updated: [], removed: [] });
        expect(names(ds)).toContain('Charlie');
        ds.history!.undo();
        expect(ds.hasChanges()).toBe(false);
        expect(names(ds)).toEqual(['Alpha', 'Bravo', 'Charlie']);

        ds.history!.redo();
        ds.history!.redo();
        expect(summary(ds)).toEqual({ added: ['Nine'], updated: [], removed: ['Charlie'] });
    });

    it('undoing the removal of an edited row brings the edit back with it', async () => {
        const ds = await loaded();
        ds.patch(3, { name: 'C1' });
        ds.remove(ds.getById(3)!);
        ds.history!.undo();
        expect(summary(ds).updated).toEqual(['C1']);
        expect(summary(ds).removed).toEqual([]);
    });

    it('an edit already saved is taken back by a new edit, which the next sync sends', async () => {
        const transport = transportOf();
        const ds = await loaded(true, transport);
        ds.patch(1, { name: 'A1' });
        await ds.sync();
        expect(ds.hasChanges()).toBe(false);
        expect(transport.rows[0].name).toBe('A1');

        ds.history!.undo();
        expect(names(ds)[0]).toBe('Alpha');
        expect(summary(ds).updated).toEqual(['Alpha']);
        await ds.sync();
        expect(transport.rows[0].name).toBe('Alpha');
    });

    it('cancelChanges forgets the history: what was discarded is not brought back by an undo', async () => {
        const ds = await loaded();
        ds.patch(1, { name: 'A1' });
        ds.cancelChanges();
        expect(ds.history!.canUndo()).toBe(false);
    });
});

it('redo off page keeps the original row for a PATCH-only transport', async () => {
    const patch = vi.fn(async (id: unknown, changes: Partial<Row>) => ({ ...ROWS.find(r => r.id === id)!, ...changes }));
    const ds = createDataSource<Row>({ transport: { read: transportOf().read, patch }, pageSize: 1, history: true });
    await ds.refresh();
    ds.patch(1, { name: 'Updated' });
    ds.setPage(2);
    await ds.refresh();
    expect(names(ds)).toEqual(['Bravo']);
    ds.history!.undo();
    ds.history!.redo();
    await ds.sync();
    expect(patch).toHaveBeenCalledWith(1, { name: 'Updated' });
    ds.dispose();
});
