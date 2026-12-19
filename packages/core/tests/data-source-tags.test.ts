// A DataSource refreshes on the cache tags it names (#1957). `mutation({ invalidate: ['orders'] })`
// refreshed the `@fetch` resources tagged `orders` and left a grid's DataSource on the rows from
// before the write: a page had to call `refresh()` by hand after every save.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import { invalidate, invalidateAll } from '../src/reactivity/cache';
import { collectScope, suspendScope, resumeScope } from '../src/reactivity/signal';
import type { DataRequest, IDataTransport } from '../src/data/transport';

interface Row extends Record<string, unknown> { id: number }

function counting(): { transport: IDataTransport<Row>; reads: () => number } {
    let n = 0;
    return { reads: () => n, transport: { read: vi.fn(async (_r: DataRequest) => { n++; return { data: [{ id: n }], total: 1 }; }) } };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const disposers: (() => void)[] = [];
afterEach(() => { while (disposers.length) disposers.pop()!(); });

describe('createDataSource({ tags })', () => {
    it('reads again when one of its tags is invalidated, and not for another tag', async () => {
        const { transport, reads } = counting();
        const source = createDataSource<Row>({ transport, tags: ['orders'] });
        disposers.push(() => source.dispose());
        await settle();
        expect(reads()).toBe(1);

        invalidate(['customers']);
        await settle();
        expect(reads(), 'another tag reloaded the source').toBe(1);

        invalidate(['orders']);
        await settle();
        expect(reads()).toBe(2);
        expect(source.data()).toEqual([{ id: 2 }]);

        // Again: the second invalidation reaches it as the first did.
        invalidate(['invoices', 'orders']);
        await settle();
        expect(reads()).toBe(3);

        invalidateAll();
        await settle();
        expect(reads()).toBe(4);
    });

    it('frozen with its page, it reads once on resume, not while frozen', async () => {
        const { transport, reads } = counting();
        const [source, , scope] = collectScope(() => createDataSource<Row>({ transport, tags: ['orders'] }));
        disposers.push(() => source.dispose());
        await settle();
        expect(reads()).toBe(1);

        suspendScope(scope);
        invalidate(['orders']);
        invalidate(['orders']);
        await settle();
        expect(reads(), 'a frozen page read').toBe(1);

        resumeScope(scope);
        await settle();
        expect(reads()).toBe(2);
    });

    it('stops listening when disposed', async () => {
        const { transport, reads } = counting();
        const source = createDataSource<Row>({ transport, tags: ['orders'] });
        await settle();
        source.dispose();
        invalidate(['orders']);
        await settle();
        expect(reads()).toBe(1);
    });
});
