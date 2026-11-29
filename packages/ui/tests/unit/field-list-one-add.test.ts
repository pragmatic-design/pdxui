// One Add button, and a quiet remove (#1518).
//
// Every list drew two "+ Add" buttons, one in its header and one under its rows, which did the same
// thing and read as two actions. Now there is one: under the rows by default, in the header with
// `add-position="top"` (for a long list). The remove button is a ghost icon, not a danger button.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createForm } from '@pdxui/core';
import '../../src/field-list/pdx-field-list.pdx';
import { cleanup } from './helpers';

type List = HTMLElement & Record<string, unknown>;

async function mountList(rows: number, attrs: Record<string, string> = {}): Promise<List> {
    const form = createForm({ initialValues: { lines: Array.from({ length: rows }, (_, i) => ({ product: `p${i}` })) } });
    const list = document.createElement('pdx-field-list') as List;
    list.setAttribute('name', 'lines');
    list.setAttribute('label', 'Lines');
    for (const [k, v] of Object.entries(attrs)) list.setAttribute(k, v);
    list.form = form;
    list.itemFields = [{ name: 'product', type: 'text', label: 'Product' }];
    document.body.appendChild(list);
    await vi.waitFor(() => expect(list.querySelector('.pdx-field-list')).not.toBeNull());
    await vi.waitFor(() => expect(list.querySelectorAll('.pdx-field-list-row')).toHaveLength(rows));
    return list;
}

const adds = (list: HTMLElement) => [...list.querySelectorAll<HTMLButtonElement>('[data-part="add"]')];

describe('pdx-field-list: one Add button', () => {
    beforeEach(() => cleanup());

    it('draws exactly one, under the rows, by default', async () => {
        const list = await mountList(2);
        expect(adds(list)).toHaveLength(1);
        expect(adds(list)[0].closest('[data-part="footer"]')).not.toBeNull();
    });

    it('draws it under the empty message too, for a list with no rows', async () => {
        const list = await mountList(0);
        expect(adds(list)).toHaveLength(1);
        expect(adds(list)[0].closest('[data-part="footer"]')).not.toBeNull();
    });

    it('draws exactly one, in the header, with add-position="top"', async () => {
        const list = await mountList(2, { 'add-position': 'top' });
        expect(adds(list)).toHaveLength(1);
        expect(adds(list)[0].closest('[data-part="header"]')).not.toBeNull();
    });

    it('control — none once maxItems is reached', async () => {
        const list = await mountList(2, { 'max-items': '2' });
        expect(adds(list)).toHaveLength(0);
    });
});

describe('pdx-field-list: a quiet remove', () => {
    beforeEach(() => cleanup());

    it('is a ghost button, not a danger one, and keeps its name', async () => {
        const list = await mountList(2);
        const remove = list.querySelector<HTMLButtonElement>('.pdx-field-list-row button[aria-label="Remove"]')!;
        expect(remove).not.toBeNull();
        expect(remove.classList.contains('pdx-danger')).toBe(false);
        expect(remove.classList.contains('pdx-field-list-remove')).toBe(true);
    });
});
