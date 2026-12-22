import { it, expect } from 'vitest';
import { createDataSource } from '../src/data/data-source';

it.each(['failure', 'refresh'])('keeps contiguous pages on %s', async mode => {
    const pages: number[] = [];
    const ds = createDataSource<{ id: number }>({ pageSize: 1, autoLoad: false, transport: {
        async read({ page }) {
            pages.push(page);
            if (mode === 'failure' && pages.length === 2) throw Error('offline');
            return { data: page <= 3 ? [{ id: page }] : [], total: 3 };
        },
    } });
    await ds.refresh();
    await ds.loadMore();
    if (mode === 'refresh') await ds.refresh();
    else await ds.loadMore();
    await ds.loadMore();
    await ds.loadMore();
    expect(pages).toEqual([1, 2, 2, 3]);
    expect(ds.data().map(row => row.id)).toEqual([1, 2, 3]);
    expect(ds.hasMore()).toBe(false);
});

it('ends the active load when the transport aborts', async () => {
    const ds = createDataSource({ autoLoad: false, transport: {
        async read() { throw new DOMException('cancel', 'AbortError'); },
    } });
    await ds.refresh();
    expect(ds.isLoading()).toBe(false);
    expect(ds.error()).toBeNull();
});
