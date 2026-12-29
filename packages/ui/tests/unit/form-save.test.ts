// pdx-form's save runs through the form's own submit, so a save the server refuses puts its field
// errors on the fields (#1888).
//
// A server's field errors reached a form's fields only through `form.handleSubmit(save)`, where core
// reads them (`applyServerErrors`, #280). pdx-form submitted another way: it dispatched `pdx-submit`
// for the app to save in, or called `source.sync()`, and a rejection never reached the fields. The
// `save` prop, and the `source` path, now run through `handleSubmit`.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createDataSource, createForm } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/form/pdx-form.pdx';

type FormEl = HTMLElement & { form: unknown; save: unknown; source: unknown };

/** A 422 the way the HTTP client rejects it: the parsed problem details on `data`. */
const taken = () => Object.assign(new Error('422'), { status: 422, data: { errors: { Email: ['Taken'] } } });

async function mount(setup: (el: FormEl) => void) {
    const form = createForm<{ email: string }>({ initialValues: { email: 'ada@example.com' } });
    const el = document.createElement('pdx-form') as FormEl;
    const submits: unknown[] = [];
    const failures: unknown[] = [];
    el.addEventListener('pdx-submit', (e) => submits.push((e as CustomEvent).detail));
    el.addEventListener('pdx-submit-error', (e) => failures.push((e as CustomEvent).detail));
    el.form = form;
    setup(el);
    document.body.appendChild(el);
    await tick(30);
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    return { form, el, submit, submits, failures };
}

describe('pdx-form save (#1888)', () => {
    beforeEach(cleanup);

    it("a save that rejects with the server's field errors puts them on the fields", async () => {
        const save = vi.fn(() => Promise.reject(taken()));
        const { form, submit, submits, failures } = await mount((el) => { el.save = save; });
        submit();
        await vi.waitFor(() => expect(form.errors().email).toBe('Taken'));
        expect(save).toHaveBeenCalledWith({ email: 'ada@example.com' });
        expect(form.valid()).toBe(false);
        expect(submits, 'a refused save is no submit').toEqual([]);
        expect(failures).toHaveLength(1);
    });

    it('acknowledges a persisted edit even if the subsequent read fails', async () => {
        const offline = new Error('refresh failed');
        const update = vi.fn(async (row: { email: string }) => row);
        const ds = createDataSource<{ email: string }>({
            autoLoad: false, idField: 'email', transport: { update, read: async () => { throw offline; } },
        });
        try {
            const { submit, submits, failures } = await mount(el => { el.source = ds; });
            submit();
            await vi.waitFor(() => expect(submits.length + failures.length).toBe(1));
            expect(update).toHaveBeenCalledTimes(1);
            expect(ds.error()).toBe(offline);
            expect(ds.hasChanges()).toBe(false);
            expect(failures).toEqual([]);
            expect(submits).toHaveLength(1);
        } finally { ds.dispose(); }
    });

    it('a save that resolves fires pdx-submit after it, with the values, saved', async () => {
        let resolve!: () => void;
        const save = vi.fn(() => new Promise<void>((r) => { resolve = r; }));
        const { form, submit, submits } = await mount((el) => { el.save = save; });
        submit();
        await vi.waitFor(() => expect(save).toHaveBeenCalled());
        expect(form.submitting()).toBe(true);
        expect(submits, 'not before the save resolves').toEqual([]);
        resolve();
        await vi.waitFor(() => expect(submits).toEqual([{ values: { email: 'ada@example.com' }, saved: true }]));
        expect(form.dirty()).toBe(false);
    });

    it("with a source, a sync that rejects puts the server's field errors on the fields", async () => {
        const ds = createDataSource({ data: [{ id: 1, email: 'ada@example.com' }], pageSize: 0 });
        vi.spyOn(ds, 'sync').mockImplementation(() => Promise.reject(taken()));
        const { form, submit, submits, failures } = await mount((el) => { el.source = ds; });
        submit();
        await vi.waitFor(() => expect(form.errors().email).toBe('Taken'));
        expect(submits).toEqual([]);
        expect(failures).toHaveLength(1);
    });

    it('control — a submit its rules refuse runs no save, and fires nothing', async () => {
        const save = vi.fn(() => Promise.resolve());
        const form = createForm<{ email: string }>({ initialValues: { email: '' }, validate: (v) => (v.email ? {} : { email: 'Required' }) });
        const el = document.createElement('pdx-form') as FormEl;
        const submits: unknown[] = [];
        el.addEventListener('pdx-submit', (e) => submits.push((e as CustomEvent).detail));
        el.form = form;
        el.save = save;
        document.body.appendChild(el);
        await tick(30);
        el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        await vi.waitFor(() => expect(form.errors().email).toBe('Required'));
        await tick(30);
        expect(save).not.toHaveBeenCalled();
        expect(submits).toEqual([]);
    });

    it('control — without save or source, a valid submit still hands the values to pdx-submit', async () => {
        const { submit, submits } = await mount(() => {});
        submit();
        await vi.waitFor(() => expect(submits).toEqual([{ values: { email: 'ada@example.com' } }]));
    });
});
