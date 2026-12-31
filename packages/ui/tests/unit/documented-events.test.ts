import { expect, it, vi } from 'vitest';
import '../../src/number-input/pdx-number-input.pdx';
import type { GridContext } from '../../src/data-grid/grid-context';
import { openPanel } from '../../src/data-grid/grid-parts';

it('keeps a model change on the control but reports a failed lazy panel to ancestors', async () => {
    const container = document.createElement('section');
    const form = document.createElement('form');
    const field = document.createElement('pdx-number-input');
    form.append(field);
    container.append(form);
    document.body.append(container);
    try {
        const changes: EventTarget[] = [];
        const failures: Event[] = [];
        for (const node of [field, form, container]) {
            node.addEventListener('value-change', () => changes.push(node));
            node.addEventListener('pdx-load-error', event => failures.push(event));
        }
        await vi.waitFor(() => expect(field.querySelector('input')).toBeTruthy());
        const input = field.querySelector('input')!;
        input.value = '42';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(changes).toEqual([field]);

        const error = new Error('module unavailable');
        const open = vi.fn();
        await openPanel({} as GridContext, field, {
            loaded: null, load: async () => { throw error; },
        }, open);
        expect(open).not.toHaveBeenCalled();
        expect(failures).toHaveLength(3);
        expect(new Set(failures).size).toBe(1);
        expect(failures[0].target).toBe(field);
        expect((failures[0] as CustomEvent).detail.error).toBe(error);
    } finally {
        container.remove();
    }
});
