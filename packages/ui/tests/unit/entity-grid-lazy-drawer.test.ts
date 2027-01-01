// pdx-entity-grid loads the drawer a record is edited in when one is first opened, not with itself:
// a `readonly` grid never asks for it, and `openEdit` called before it has arrived opens it on the
// record once it has. Alone in its file, so that nothing else has defined the drawer.

import { it, expect, vi } from 'vitest';
import { tick } from './helpers';
import { settlePrefetches } from '../../src/shared/lazy-tags';
import '../../src/entity-grid/pdx-entity-grid.pdx';

type Host = HTMLElement & Record<string, unknown>;
const COLUMNS = [{ field: 'name', header: 'Name' }];
const PEOPLE = [{ id: 1, name: 'Alice Johnson' }, { id: 2, name: 'Bob Smith' }];
const SCHEMA = { fields: [{ name: 'name', type: 'text', label: 'Name' }] };

async function mount(props: Record<string, unknown> = {}): Promise<Host> {
    const el = document.createElement('pdx-entity-grid') as Host;
    Object.assign(el, { columns: COLUMNS, data: PEOPLE.map((p) => ({ ...p })), schema: SCHEMA }, props);
    document.body.appendChild(el);
    await tick(40);
    return el;
}

it('a readonly grid never loads the drawer', async () => {
    const el = await mount({ readonly: true });
    await settlePrefetches();
    expect(customElements.get('pdx-edit-drawer')).toBeUndefined();
    el.remove();
});

it('openEdit before the drawer has arrived opens it on the record once it has', async () => {
    const el = await mount();
    expect(customElements.get('pdx-edit-drawer')).toBeUndefined();
    (el.openEdit as (row: unknown) => void)(PEOPLE[1]);
    // The drawer's module brings every control: the test environment compiles them on this import.
    await vi.waitFor(() => expect(customElements.get('pdx-edit-drawer')).toBeDefined(), { timeout: 30_000 });
    const drawer = el.querySelector('pdx-edit-drawer') as HTMLElement & { open: boolean; value: unknown };
    await vi.waitFor(() => expect(drawer.open).toBe(true));
    expect(drawer.value).toEqual(PEOPLE[1]);
    el.remove();
}, 60_000);
