// pdx-bulk-actions reports what an action did (#1917).
//
// An action may carry a `run(ids)` handler that returns, or resolves to, one outcome per item:
// `{ id, ok, reason? }`. The bar then says how many succeeded, lists the failed items with their
// reason, and offers "Retry failed", which runs the handler again on the failed ids only. The result
// is a status, or an alert when something failed. A handler that returns nothing keeps the bar as it
// was: no result.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { tick } from './helpers';
import '../../src/bulk-actions/pdx-bulk-actions.pdx';
import type { BulkAction } from '../../src/bulk-actions/bulk-actions-types';

type Bar = HTMLElement & { count: number; ids: unknown[]; actions: BulkAction[] };

async function mount(actions: BulkAction[], ids: unknown[] = [1, 2, 3]): Promise<Bar> {
    const el = document.createElement('pdx-bulk-actions') as Bar;
    el.count = ids.length;
    el.ids = ids;
    el.actions = actions;
    document.body.appendChild(el);
    await tick(20);
    return el;
}

afterEach(() => { document.body.innerHTML = ''; });

const result = (el: Element) => el.querySelector<HTMLElement>('[data-part="result"]');
const shown = (part: HTMLElement | null) => part !== null && !part.hidden;
// The result is drawn by a chunk the first reporting run imports: in a loaded suite, transforming it
// takes longer than any fixed wait, so the test waits for the result itself.
const resultDrawn = (el: Element) => vi.waitFor(() => expect(shown(result(el)), 'no result after the action').toBe(true));
const press = async (el: Element, label: string) => {
    const button = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim() === label);
    expect(button, `no "${label}" button`).toBeTruthy();
    button!.click();
    await tick(20);
};

describe('pdx-bulk-actions result', () => {
    it('one failure of three: 2 succeeded, the failed item with its reason, and Retry failed', async () => {
        const el = await mount([{
            key: 'archive', label: 'Archive',
            run: (ids) => ids.map((id) => (id === 2 ? { id, ok: false, reason: 'Locked by Ada' } : { id, ok: true })),
        }]);

        await press(el, 'Archive');
        await resultDrawn(el);

        expect(result(el)!.getAttribute('role'), 'a failure is an alert').toBe('alert');
        expect(result(el)!.textContent).toContain('2 succeeded');
        expect(result(el)!.textContent).toContain('2: Locked by Ada');
        expect(result(el)!.querySelector('[data-part="retry"]')?.textContent?.trim()).toBe('Retry failed');
    });

    it('Retry failed runs the handler with the failed ids only', async () => {
        const calls: unknown[][] = [];
        const el = await mount([{
            key: 'archive', label: 'Archive',
            run: async (ids) => {
                calls.push(ids);
                return ids.map((id) => ({ id, ok: calls.length > 1 || id !== 2, reason: 'Locked' }));
            },
        }]);

        await press(el, 'Archive');
        await resultDrawn(el);
        await press(el, 'Retry failed');

        expect(calls).toEqual([[1, 2, 3], [2]]);
        expect(result(el)!.getAttribute('role'), 'everything succeeded: a status').toBe('status');
        expect(result(el)!.textContent).toContain('1 succeeded');
        expect(result(el)!.querySelector('[data-part="retry"]'), 'nothing left to retry').toBeNull();
    });

    it('the action is still announced with pdx-action', async () => {
        const el = await mount([{ key: 'archive', label: 'Archive', run: (ids) => ids.map((id) => ({ id, ok: true })) }]);
        const keys: string[] = [];
        el.addEventListener('pdx-action', (e) => keys.push((e as CustomEvent<{ key: string }>).detail.key));

        await press(el, 'Archive');

        expect(keys).toEqual(['archive']);
    });

    it('control: a handler that returns nothing shows no result', async () => {
        let ran = 0;
        const el = await mount([{ key: 'archive', label: 'Archive', run: () => { ran++; } }]);

        await press(el, 'Archive');

        expect(ran).toBe(1);
        expect(shown(result(el))).toBe(false);
    });
});
