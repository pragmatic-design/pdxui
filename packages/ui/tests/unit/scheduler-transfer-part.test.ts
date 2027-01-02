// The part that writes and reads a scheduler's files is one for the page (scheduler/transfer-part.ts).
//
// A scheduler whose bar offers an export asks for that part while the browser is idle. With a part of
// its own, each scheduler asked again, the part never being «already in» for the next one, and a
// request waiting for idle holds the scheduler it was made for: a hundred mounted and removed before
// the browser was idle were a hundred kept until it was, which a retention scenario counted on CI.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup } from './helpers';

vi.mock('../../src/shared/lazy-tags', async (original) => {
    const actual = await original<typeof import('../../src/shared/lazy-tags')>();
    return { ...actual, prefetchModule: vi.fn(actual.prefetchModule) };
});

import '../../src/scheduler/pdx-scheduler.pdx';
import { prefetchModule, settlePrefetches } from '../../src/shared/lazy-tags';
import { transferPart } from '../../src/scheduler/transfer-part';

async function mounted(): Promise<HTMLElement> {
    const el = document.createElement('pdx-scheduler');
    Object.assign(el, { events: [] });
    document.body.appendChild(el);
    await vi.waitFor(() => { expect(el.querySelector('[data-part="root"]')).not.toBeNull(); });
    return el;
}

describe('pdx-scheduler and the part that writes its files', () => {
    beforeEach(cleanup);

    it('the first scheduler asks for it at idle, and the next one asks for nothing', async () => {
        await mounted();
        expect(vi.mocked(prefetchModule).mock.calls.length, 'a scheduler with an export menu asks for its parts at idle').toBeGreaterThan(0);
        await settlePrefetches();
        expect(transferPart.loaded, 'the idle request loaded the shared part').not.toBeNull();

        const asked = vi.mocked(prefetchModule).mock.calls.length;
        await mounted();
        expect(vi.mocked(prefetchModule).mock.calls.length, 'a second scheduler queued a request for a part that is in').toBe(asked);
    });

    it('an export finds the same part', async () => {
        const el = await mounted() as HTMLElement & { exportCsv(save?: boolean): Promise<Blob> };
        const file = await el.exportCsv(false);
        expect(file.size).toBeGreaterThan(0);
        expect(transferPart.loaded).not.toBeNull();
    });
});
