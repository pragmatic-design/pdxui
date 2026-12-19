// The DevTools Signals tab lists a signal for as long as the signal lives, and no longer.
//
// The registry holds each record through a WeakRef, so a dropped signal leaves on its own. The record
// itself has to be held by the signal: a record nothing else holds is collected at the first GC, and the
// tab empties while every signal it listed is still on screen. `--expose-gc` comes from the vite config.
import { describe, it, expect, beforeEach } from 'vitest';
import { signal, __pdx_debug } from '../src/index';

const gc = (globalThis as { gc?: () => void }).gc;

/** A WeakRef target stays alive until the current job ends: collect from a later task. */
async function collect(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    gc!();
    await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
    __pdx_debug.setLevel(2);
    __pdx_debug.clear();
});

describe('signals() across a garbage collection', () => {
    it('has a gc() to call', () => {
        expect(typeof gc).toBe('function');
    });

    it('still lists a signal that is alive', async () => {
        const kept = signal(41, { name: 'kept-alive' });
        await collect();

        const found = __pdx_debug.signals().find((s) => s.name === 'kept-alive');
        expect(found, 'the record was collected while its signal lives').toBeDefined();
        kept.set(42);
        expect(__pdx_debug.signals().find((s) => s.name === 'kept-alive')?.value).toBe(42);
    });

    it('drops a signal nothing holds', async () => {
        (() => { signal(0, { name: 'dropped' }); })();
        await collect();

        expect(__pdx_debug.signals().map((s) => s.name)).not.toContain('dropped');
    });
});
