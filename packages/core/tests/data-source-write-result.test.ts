import { expect, it, vi } from 'vitest';
import { createDataSource } from '../src/data/data-source';

it.each([false, true])('separates refused writes from refresh errors (optimistic %s)', async optimistic => {
    const refused = new Error('conflict');
    const offline = new Error('refresh failed');
    const update = vi.fn().mockRejectedValueOnce(refused).mockResolvedValue(undefined);
    const ds = createDataSource<{ id: number }>({
        autoLoad: false, optimistic, transport: { update, read: async () => { throw offline; } },
    });
    try {
        ds.update({ id: 1 });
        await expect(ds.sync({ throwOnWriteError: true })).rejects.toBe(refused);
        expect(ds.hasChanges()).toBe(true);
        await ds.sync({ throwOnWriteError: true });
        expect(ds.error()).toBe(offline);
        expect(ds.hasChanges()).toBe(false);
        await ds.sync({ throwOnWriteError: true });
        expect(update).toHaveBeenCalledTimes(2);
    } finally { ds.dispose(); }
});

it('a later successful pass cannot hide the first refusal from a strict caller', async () => {
    const refused = new Error('conflict');
    const update = vi.fn().mockRejectedValueOnce(refused).mockResolvedValue(undefined);
    const ds = createDataSource<{ id: number }>({
        autoLoad: false, transport: { update, read: async () => ({ data: [], total: 0 }) },
    });
    try {
        ds.update({ id: 1 });
        const first = ds.sync({ throwOnWriteError: true });
        const second = ds.sync();
        await expect(first).rejects.toBe(refused);
        await second;
        expect(update).toHaveBeenCalledTimes(2);
        expect(ds.hasChanges()).toBe(false);
        await ds.sync({ throwOnWriteError: true });
    } finally { ds.dispose(); }
});

it('shares a failed drain with callers that handle errors through the signal', async () => {
    const refused = new Error('write refused');
    const ds = createDataSource<{ id: number }>({
        autoLoad: false, transport: {
            update: async () => { throw refused; },
            read: async () => ({ data: [], total: 0 }),
        },
    });
    try {
        ds.update({ id: 1 });
        const completion = ds.sync();
        const strict = ds.sync({ throwOnWriteError: true });
        await expect(strict).rejects.toBe(refused);
        await expect(completion).resolves.toBeUndefined();
        expect(ds.error()).toBe(refused);
    } finally { ds.dispose(); }
});
