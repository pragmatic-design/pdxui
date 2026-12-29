import { test, expect } from './fixture';
import { createMemoryStore } from '../src/data/memory-store';

const create = () => createMemoryStore({
    seed: () => [{ id: 1, state: 'open', owner: 'A' }],
    create: (_, id) => ({ id, state: 'open', owner: 'A' }),
    refusal: 'refused', bulkRefusal: 'refused',
});

test('a stale update reports a missing record instead of a refused delete', () => {
    const store = create();
    expect(() => store.updateRow({ id: 2, state: 'closed', owner: 'A' })).toThrow('This record no longer exists.');
});

test('undo restores only fields that still belong to this operation', async () => {
    const store = create();
    const first = await store.bulkUpdate([1], { state: 'closed', owner: 'B' });
    await store.bulkUpdate([1], { state: 'waiting' });
    await first.undo();
    expect(store.byId(1)).toEqual({ id: 1, state: 'waiting', owner: 'A' });
    await first.undo();
    expect(store.byId(1)?.state).toBe('waiting');
});

test('returning to the same value does not make an older operation its owner', async () => {
    const store = create();
    const first = await store.bulkUpdate([1], { state: 'closed' });
    store.updateRow({ id: 1, state: 'waiting', owner: 'B' });
    store.updateRow({ id: 1, state: 'closed', owner: 'B' });
    await first.undo();
    expect(store.byId(1)).toEqual({ id: 1, state: 'closed', owner: 'B' });
});

test('a later update to an unrelated field allows the original undo', async () => {
    const store = create();
    const first = await store.bulkUpdate([1], { state: 'closed' });
    store.updateRow({ id: 1, state: 'closed', owner: 'B' });
    await first.undo();
    expect(store.byId(1)).toEqual({ id: 1, state: 'open', owner: 'B' });
});

test('a cancelled create does not add a record after its screen has gone', async () => {
    const store = create();
    const controller = new AbortController();
    const creating = store.transport.create({}, controller.signal);
    controller.abort();
    await expect(creating).rejects.toMatchObject({ name: 'AbortError' });
    expect(store.count()).toBe(1);
});

test('grouping a page still counts all matching rows from its own snapshot', async () => {
    const store = create();
    store.createRow({});
    const read = store.transport.read({ page: 1, pageSize: 1, sort: [], filter: [], group: [{ field: 'state' }] });
    store.createRow({});
    const page = await read;
    expect(page.data).toHaveLength(1);
    expect(page.total).toBe(2);
    expect(page.groups?.map(g => [g.value, g.items.length])).toEqual([['open', 2]]);
});
