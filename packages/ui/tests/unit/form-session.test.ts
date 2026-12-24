import { beforeEach, expect, it, vi } from 'vitest';
import { createDataSource, createFormFromSchema, formField, type FormSchema } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/auto-form/full';
import '../../src/edit-drawer/full';

beforeEach(cleanup);

function pause() {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const check = vi.fn(async () => { await pending; return undefined; });
    return { check, release };
}

const schema: FormSchema = { fields: [
    { type: 'text', name: 'name', default: 'initial' },
    { type: 'checkbox', name: 'active' },
    { type: 'text', name: 'extra', visibleWhen: { field: 'name', value: 'yes' } },
] };

async function mount(recordId = '1', validate = async (): Promise<undefined> => undefined) {
    const source = createDataSource({ data: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], pageSize: 0 });
    const el = Object.assign(document.createElement('pdx-auto-form'), {
        source, recordId, schema: { fields: [{ type: 'text', name: 'name', asyncValidator: validate }] },
    });
    document.body.append(el);
    await tick(50);
    const save = el.querySelector<HTMLElement>('[data-part="submit"]')!;
    const sent = vi.fn();
    el.addEventListener('pdx-submit', sent);
    const model = (el as typeof el & { form: ReturnType<typeof createFormFromSchema> }).form;
    formField(model, 'name')!.onChange('Edited');
    return { el, source, save, sent };
}

it.each(['switch', 'remove', 'reset'])('invalidates pending auto-form save on %s', async mode => {
    const { check, release } = pause();
    const { el, source, save, sent } = await mount('1', check);
    save.click();
    expect(check).toHaveBeenCalled();
    if (mode === 'switch') el.recordId = '2';
    if (mode === 'remove') el.remove();
    if (mode === 'reset') el.querySelector<HTMLElement>('[data-part="reset"]')!.click();
    release();
    await tick();
    expect(source.getById(2)?.name).toBe('B');
    expect(source.getById(1)?.name).toBe('A');
    expect(sent).not.toHaveBeenCalled();
});

it('does not acknowledge a missing record', async () => {
    const { save, sent } = await mount('999');
    save.click();
    await tick();
    expect(sent).not.toHaveBeenCalled();
});

it('retries a failed create without adding a second record', async () => {
    const { el, save, source, sent } = await mount('');
    const failed = vi.fn();
    el.addEventListener('pdx-submit-error', failed);
    const add = vi.spyOn(source, 'add');
    vi.spyOn(source, 'sync').mockRejectedValueOnce(new Error('offline'));
    save.click();
    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
    expect(sent).not.toHaveBeenCalled();
    save.click();
    await vi.waitFor(() => expect(sent).toHaveBeenCalledOnce());
    expect(add).toHaveBeenCalledOnce();
});

it('waits for sync and ignores duplicate saves while pending', async () => {
    const { save, source, sent } = await mount();
    const { check, release } = pause();
    const sync = vi.spyOn(source, 'sync').mockImplementation(check);
    save.click();
    await tick();
    save.click();
    await tick();
    expect(sync).toHaveBeenCalledTimes(1);
    expect(sent).not.toHaveBeenCalled();
    release();
    await tick();
    expect(sent).toHaveBeenCalledTimes(1);
});

it('cancels the drawer save before the validator answers', async () => {
    const { check, release } = pause();
    const el = Object.assign(document.createElement('pdx-edit-drawer'), {
        open: true, schema: { fields: [{ type: 'text', name: 'name', asyncValidator: check }] },
    });
    document.body.append(el);
    await tick(70);
    const save = vi.fn();
    el.addEventListener('pdx-save', save);
    document.querySelector<HTMLElement>('button[data-part="save"]')!.click();
    expect(check).toHaveBeenCalled();
    document.querySelector<HTMLElement>('button[data-part="cancel"]')!.click();
    release();
    await tick();
    expect(save).not.toHaveBeenCalled();
});

async function template() {
    const form = createFormFromSchema(schema);
    const el = Object.assign(document.createElement('pdx-form-template'), { form, schema: schema as FormSchema | null });
    document.body.append(el);
    await tick(50);
    return { form, el };
}

it('keeps the mounted values in sync with setValues and reset', async () => {
    const { el, form } = await template();
    const input = el.querySelector('pdx-input') as HTMLElement & { value: string };
    const box = el.querySelector('pdx-checkbox') as HTMLElement & { checked: boolean };
    form.setValues({ name: 'yes', active: true });
    await tick();
    expect([input.value, box.checked]).toEqual(['yes', true]);
    form.reset();
    await tick();
    expect([input.value, box.checked]).toEqual(['initial', false]);
});

it('updates visibility and clears a removed schema', async () => {
    const { el, form } = await template();
    const extra = el.querySelector<HTMLElement>('[name="extra"]')!;
    expect(extra.hidden).toBe(true);
    form.setValues({ name: 'yes' });
    await tick();
    expect(extra.hidden).toBe(false);
    el.schema = null;
    await tick();
    expect(el.querySelector('pdx-input')).toBeNull();
});

it('detaches subscriptions without disposing the external form', async () => {
    const { el, form } = await template();
    const field = el.querySelector<HTMLElement>('pdx-form-field')!;
    el.remove();
    await tick();
    formField(form, 'name')!.onBlur();
    await tick();
    expect(field.hasAttribute('touched')).toBe(false);
    expect(formField(form, 'name')!.touched()).toBe(true);
});

it('validates only the current step and discards a stale answer', async () => {
    const { check, release } = pause();
    const later = vi.fn(async () => undefined);
    const wizard: FormSchema = {
        layout: 'wizard', sections: [{ name: 'one', label: 'One' }, { name: 'two', label: 'Two' }],
        fields: [
            { name: 'first', type: 'text', section: 'one', required: true, default: 'ok', asyncValidator: check },
            { name: 'last', type: 'text', section: 'two', asyncValidator: later },
        ],
    };
    const form = createFormFromSchema(wizard);
    const el = Object.assign(document.createElement('pdx-form-template'), { schema: wizard, form });
    document.body.append(el);
    await tick(70);
    const moved = (el as typeof el & { next(): Promise<boolean> }).next();
    expect(check).toHaveBeenCalled();
    form.setValues({ first: '' });
    release();
    expect(await moved).toBe(false);
    expect(later).not.toHaveBeenCalled();
});

it('preserves the input when editing a list item', async () => {
    const list: FormSchema = { fields: [{ type: 'list', name: 'rows', minItems: 1, itemFields: [{ name: 'name', type: 'text' }] }] };
    const form = createFormFromSchema(list);
    const el = Object.assign(document.createElement('pdx-form-template'), { schema: list, form });
    document.body.append(el);
    await tick(60);
    const input = el.querySelector('pdx-input');
    expect(input).toBeTruthy();
    formField(form, 'rows.0.name')!.onChange('A');
    await tick();
    expect(el.querySelector('pdx-input') === input).toBe(true);
});

it('ignores an initial option response after a newer search', async () => {
    const { check, release } = pause();
    const optionsSource = async (q: string) => {
        if (!q) await check();
        return [{ label: q || 'old', value: q || 'old' }];
    };
    const el = Object.assign(document.createElement('pdx-form-template'), {
        schema: { fields: [{ type: 'select', name: 'city', optionsSource }] },
    });
    document.body.append(el);
    await tick(50);
    const select = el.querySelector('pdx-select') as HTMLElement & { options: { label: string }[] };
    select.dispatchEvent(new CustomEvent('pdx-search', { detail: { query: 'Rome' } }));
    await vi.waitFor(() => expect(select.options[0]?.label).toBe('Rome'));
    release();
    await tick();
    expect(select.options[0]?.label).toBe('Rome');
});

it('uses the schema validator for newly added list fields', async () => {
    const list: FormSchema = { fields: [{
        type: 'list', name: 'items', itemFields: [{
            name: 'code', type: 'text', validators: [{ type: 'custom', validate: () => 'Invalid code' }],
        }],
    }] };
    const form = createFormFromSchema(list);
    const el = Object.assign(document.createElement('pdx-form-template'), { schema: list, form });
    document.body.append(el);
    await tick(50);
    el.querySelector<HTMLButtonElement>('.pdx-field-list-header button')!.click();
    expect(await form.validate()).toBe(false);
    expect(formField(form, 'items.0.code')?.error()).toBe('Invalid code');
});
