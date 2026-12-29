// The record a `record-id` attribute names, in a DataSource. Shared by pdx-form and pdx-auto-form.

import { effect, untracked, type DataSource, type Form } from '@pdxui/core';

/**
 * The record whose id `id` names. An attribute is a string and `getById` compares strictly, so
 * `record-id="1"` alone would never find `{ id: 1 }`: the form would stay empty and Save would update
 * a record it never loaded. The id as written first,
 * then as the number it spells. The key is the DataSource's own `idField`.
 *
 * `getById` does not subscribe: a caller inside a reactive scope reads `ds.data()` itself to re-run
 * when the records change.
 */
export function findRecord<T>(ds: DataSource<T>, id: string): T | undefined {
    const asWritten = ds.getById(id);
    if (asWritten !== undefined) return asWritten;
    const asNumber = Number(id);
    return id.trim() !== '' && Number.isFinite(asNumber) ? ds.getById(asNumber) : undefined;
}

/** Bind only while this record is mounted. A busy flag can change on save, too.
 * Only published data may reset a pristine form, never the loading transition. */
export function bindRecord(root: HTMLElement, form: Form<Record<string, unknown>>,
    source: DataSource<Record<string, unknown>>, id: string, skeleton: () => boolean) {
    const stop = effect(() => {
        source.data();
        const row = findRecord(source, id);
        if (row && !form.dirty.peek() && !form.submitting.peek()) untracked(() => form.reset(row));
    });
    function clear() {
        root.removeAttribute('aria-busy');
        root.removeAttribute('data-loading');
        root.removeAttribute('inert');
        delete root.dataset.pdxBusy;
    }
    const indicator = effect(() => {
        if (!skeleton() || !source.isLoading()) return clear();
        source.data();
        const initial = !findRecord(source, id) && !form.dirty() && !form.submitting();
        root.dataset.pdxBusy = 'own';
        root.dataset.loading = initial ? 'skeleton' : 'refresh';
        root.setAttribute('aria-busy', 'true');
        root.toggleAttribute('inert', initial);
    });
    return () => { stop(); indicator(); clear(); };
}
