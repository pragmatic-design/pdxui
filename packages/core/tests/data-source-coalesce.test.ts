// A DataSource asks once for a query changed by several setters in a row (#1957). With
// `debounceMs: 0` each setter read at once: `setFilter` then `setSort` sent two requests, the first
// for a query nobody wanted, and a slow first answer could be the one the grid showed.

import { describe, it, expect, vi } from 'vitest';
import { createDataSource } from '../src/data/data-source';
import type { DataRequest, IDataTransport } from '../src/data/transport';

interface Row extends Record<string, unknown> { id: number; name: string }

function recording(): { transport: IDataTransport<Row>; reads: DataRequest[] } {
    const reads: DataRequest[] = [];
    return {
        reads,
        transport: { read: vi.fn(async (r: DataRequest) => { reads.push(structuredClone(r)); return { data: [], total: 0 }; }) },
    };
}

/** Let a microtask-scheduled read start, and the transport's answer settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('DataSource: setters in a row read once', () => {
    it('setFilter then setSort send one request, for the query both made', async () => {
        const { transport, reads } = recording();
        const source = createDataSource<Row>({ transport, autoLoad: false });
        source.setFilter([{ field: 'name', operator: 'contains', value: 'a' }]);
        source.setSort([{ field: 'name', dir: 'desc' }]);
        await settle();
        expect(reads.length).toBe(1);
        expect(reads[0].filter).toEqual([{ field: 'name', operator: 'contains', value: 'a' }]);
        expect(reads[0].sort).toEqual([{ field: 'name', dir: 'desc' }]);
    });

    it('a setter alone still reads, and is loading from the call', async () => {
        const { transport, reads } = recording();
        const source = createDataSource<Row>({ transport, autoLoad: false });
        source.setPage(2);
        expect(source.isLoading()).toBe(true);
        await settle();
        expect(reads.length).toBe(1);
        expect(reads[0].page).toBe(2);
    });
});
