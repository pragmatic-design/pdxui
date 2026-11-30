// pdx-field-list reads a form set after it mounts (#1545).
//
// The row count was set once, by a `setTimeout(syncItemCount, 0)` at setup: a form written later — by
// a page's effect, or a parent that builds its form after the list exists — never reached it. The list
// drew no rows over a form that held two, and those rows' validators were never registered. The count
// follows the form now: the `form` prop, or the context form found later.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createForm } from '@pdxui/core';
import '../../src/field-list/pdx-field-list.pdx';
import { cleanup, tick } from './helpers';

type List = HTMLElement & Record<string, unknown>;

const rows = (list: HTMLElement) => list.querySelectorAll('.pdx-field-list-row');

async function mountedList(): Promise<List> {
    const list = document.createElement('pdx-field-list') as List;
    list.setAttribute('name', 'items');
    list.itemFields = [{ name: 'product', type: 'text', label: 'Product', required: true }];
    document.body.appendChild(list);
    // Past the mount and the frame the old sync ran in: the list is settled with no form.
    await tick(30);
    expect(rows(list)).toHaveLength(0);
    return list;
}

describe('pdx-field-list: a form set after it mounts (#1545)', () => {
    beforeEach(() => cleanup());

    it('draws the rows the form holds', async () => {
        const list = await mountedList();
        list.form = createForm({ initialValues: { items: [{ product: 'Bolts' }, { product: 'Nuts' }] } });
        await vi.waitFor(() => expect(rows(list)).toHaveLength(2));
    });

    it('registers the row fields\' rules on those rows', async () => {
        const list = await mountedList();
        const form = createForm({ initialValues: { items: [{ product: 'Bolts' }, { product: '' }] } });
        list.form = form;
        await vi.waitFor(() => expect(rows(list)).toHaveLength(2));
        // The second row's product is required and empty: the form is not valid.
        expect(form.valid()).toBe(false);
    });

    it('and a form whose rows are all filled in is valid: the rule reads the row, it does not fail them all', async () => {
        const list = await mountedList();
        const form = createForm({ initialValues: { items: [{ product: 'Bolts' }, { product: 'Nuts' }] } });
        list.form = form;
        await vi.waitFor(() => expect(rows(list)).toHaveLength(2));
        expect(form.valid()).toBe(true);
    });

    it('the control: a form given before the list is attached draws its rows at once', async () => {
        const list = document.createElement('pdx-field-list') as List;
        list.setAttribute('name', 'items');
        list.itemFields = [{ name: 'product', type: 'text', label: 'Product' }];
        list.form = createForm({ initialValues: { items: [{ product: 'Bolts' }, { product: 'Nuts' }] } });
        document.body.appendChild(list);
        await vi.waitFor(() => expect(rows(list)).toHaveLength(2));
    });
});
