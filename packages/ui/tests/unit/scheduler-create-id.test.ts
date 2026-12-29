// pdx-scheduler's default `createId` works where `crypto.randomUUID` does not exist: a page served
// over plain HTTP, which is not a secure context. The default used to be `() => crypto.randomUUID()`,
// which threw there on the first created event; it is now the shared `recordId`.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, mount } from './helpers';
import '../../src/scheduler/pdx-scheduler.pdx';

describe('pdx-scheduler createId', () => {
    afterEach(() => { vi.unstubAllGlobals(); cleanup(); });

    it('creates event IDs on an HTTP origin without randomUUID', async () => {
        const scheduler = await mount<HTMLElement & { createId(): string }>('pdx-scheduler');
        const getRandomValues = crypto.getRandomValues.bind(crypto);
        vi.stubGlobal('crypto', { getRandomValues });
        expect(scheduler.createId()).not.toBe(scheduler.createId());
    });
});
