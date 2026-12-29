import { test, expect } from './fixture';
import { createForm, formField } from '@pdxui/core';
import { createAutosave } from '../src/data/autosave';

function setup(write: () => Promise<void>) {
    let record = { name: 'A', city: 'Rome' };
    const accepted: string[] = [];
    const form = createForm<Record<string, unknown>>({ initialValues: record });
    const save = createAutosave({
        form, messages: 'sites', fields: Object.keys(record), read: () => record,
        async write(next) { await write(); record = next; },
        after(name) { accepted.push(name); },
    });
    const change = (name: string, value: string) => formField(form, name)?.onChange(value);
    save.load();
    return { change, save, accepted, read: () => record };
}

test('a rejected write cannot approve leaving or run the success hook', async () => {
    const { change, save, accepted } = setup(async () => { throw new Error('conflict'); });
    change('name', 'B');
    expect(await save.flush()).toBe(false);
    expect(accepted).toEqual([]);
    expect(save.state()).toBe('refused');
    expect(await save.saveChanged()).toBe(false);
});

test('saving another field preserves a refusal until that field is resolved', async () => {
    let first = true;
    const { change, save, accepted } = setup(async () => {
        if (first) { first = false; throw new Error('conflict'); }
    });
    change('name', 'B');
    await save.saveField('name');
    change('city', 'Bari');
    await save.saveField('city');
    expect(save.state()).toBe('refused');
    expect(accepted).toEqual(['city']);
    expect(await save.flush()).toBe(true);
    expect(save.state()).toBe('saved');
});

for (const leave of ['flush', 'saveChanged'] as const) {
    test(leave + ' handles a revert while the first write is pending', async () => {
        let start!: () => void;
        let release!: () => void;
        const started = new Promise<void>(resolve => { start = resolve; });
        const pending = new Promise<void>(resolve => { release = resolve; });
        const { change, save, read } = setup(() => { start(); return pending; });
        change('name', 'B');
        const writing = save.saveField('name');
        await started;
        change('name', 'A');
        const leaving = save[leave]();
        release();
        await Promise.all([leaving, writing]);
        expect(read().name).toBe('A');
    });
}

test('loading a new record retires pending status, callbacks and queued edits', async () => {
    let start!: () => void;
    let release!: () => void;
    const started = new Promise<void>(resolve => { start = resolve; });
    const pending = new Promise<void>(resolve => { release = resolve; });
    const { change, save, accepted } = setup(() => { start(); return pending; });
    change('name', 'B');
    const writing = save.saveField('name');
    await started;
    const queued = save.saveField('city');
    save.load();
    change('city', 'Milan');
    release();
    await Promise.all([writing, queued]);
    expect(accepted).toEqual([]);
    expect(save.savedAt()).toBeNull();
    expect(save.state()).toBe('');
});
