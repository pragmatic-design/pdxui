import { afterEach, expect, it, vi } from 'vitest';
import { createLookupSource } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/select/pdx-select.pdx';

afterEach(cleanup);

const saved = { id: 0, name: 'Studio Alba' };
const faro = { id: 5042, name: 'Faro Foods' };

function directory() {
    const search = vi.fn(async (query: string) => query === '5042' ? [faro] : [faro, saved]);
    const byId = vi.fn(async (id: number) => id === 0 ? saved : id === 5042 ? faro : null);
    const lookup = createLookupSource({ key: item => item.id, search, byId });
    return { search, byId, lookup };
}

function mountOrder({ lookup }: ReturnType<typeof directory>) {
    const el = document.createElement('pdx-select') as HTMLElement & {
        lookup: typeof lookup; value: number | null; selectedItem: unknown;
        show(): void; close(): void; clear(): void;
    };
    el.setAttribute('searchable', '');
    el.setAttribute('label-field', 'name');
    el.setAttribute('value-field', 'id');
    el.setAttribute('debounce', '0');
    el.lookup = lookup;
    el.value = 0;
    document.body.appendChild(el);
    return el;
}

it('reads just the saved ID until opening, then keeps the selected record separate from the page', async () => {
    const api = directory();
    const el = mountOrder(api);
    await tick();
    expect(api.byId).toHaveBeenCalledTimes(1);
    expect(el.selectedItem).toBe(saved);
    expect(api.search).not.toHaveBeenCalled();
    el.show();
    await tick();
    const field = el.querySelector('input')!;
    field.value = '5042';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
    const options = [...el.querySelectorAll('[role=option]')];
    expect(options.map(o => o.textContent?.trim())).toEqual(['Faro Foods']);
    expect(el.selectedItem).toBe(saved);
    expect(api.byId).toHaveBeenCalledTimes(1);
    el.close();
    el.value = 404;
    await tick();
    expect(field.value).toBe('');
    expect(api.lookup.missing()).toBe(true);
    expect(el.selectedItem).toBeNull();
    el.clear();
    await tick();
    expect(api.lookup.missing()).toBe(false);
    api.lookup.dispose();
});

it('rebinds an open field without disposing either externally owned directory', async () => {
    const first = directory(), next = directory();
    const el = mountOrder(first);
    el.show();
    await tick();
    el.lookup = next.lookup;
    await tick();
    expect(next.byId).toHaveBeenCalledTimes(1);
    expect(next.search).toHaveBeenCalledTimes(1);
    await first.lookup.resolve(5042);
    expect(el.selectedItem).toBe(saved);
    el.remove();
    await tick();
    await next.lookup.resolve(5042);
    expect(next.lookup.selected()).toBe(faro);
    first.lookup.dispose();
    next.lookup.dispose();
});
