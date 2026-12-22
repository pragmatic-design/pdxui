import { afterEach, expect, it, vi } from 'vitest';
import { collectDisposers, createForm } from '../src/index';
import { twoWayWriter, twoWayAccessor, parseTwoWay } from '../src/renderer/two-way-value';

afterEach(() => vi.useRealTimers());
const submit = new Event('submit');

it('refuses to submit the old number after a conversion error', async () => {
    const f = createForm({ initialValues: { price: 42 } });
    const write = twoWayWriter(document.createElement('input'), twoWayAccessor(f.price)!, parseTwoWay('value.number').mods);
    write('abc');
    const save = vi.fn();
    await f.handleSubmit(save)(submit);
    expect(save).not.toHaveBeenCalled();
    expect(await f.validate()).toBe(false);
    write('52');
    await f.handleSubmit(save)(submit);
    expect(save).toHaveBeenCalledWith({ price: 52 });
});

it('cancels a pending field write on reset', () => {
    vi.useFakeTimers();
    const f = createForm({ initialValues: { name: 'A' } });
    const [, release] = collectDisposers(() => {
        twoWayWriter(document.createElement('input'), twoWayAccessor(f.name)!, parseTwoWay('value.debounce(300)').mods)('late');
    });
    f.reset({ name: 'B' });
    vi.runAllTimers();
    release();
    expect(f.name.value()).toBe('B');
});

it.each(['field', 'array'])('does not send a changed %s after validation', async kind => {
    const f = createForm({ initialValues: { name: 'A', items: [{ id: 1 }] } });
    const items = f.array('items');
    const send = vi.fn();
    const pending = f.handleSubmit(send)(submit);
    if (kind === 'field') f.setValues({ name: '' });
    else items.append({ id: 2 });
    await pending;
    expect(send).not.toHaveBeenCalled();
});

it('keeps the active record after a pending save finishes', async () => {
    const f = createForm({ initialValues: { name: 'A' } });
    let finish!: () => void;
    let started!: () => void;
    const start = new Promise<void>(resolve => { started = resolve; });
    const pending = f.handleSubmit(() => new Promise<void>(resolve => { finish = resolve; started(); }))(submit);
    await start;
    f.reset({ name: 'B' });
    finish();
    await pending;
    expect(f.dirty()).toBe(false);
    expect(f.submitted()).toBe(false);
    expect(f.state()).toBe('idle');
});

it('resets arrays to saved and explicitly supplied values, including an empty array', async () => {
    const f = createForm({ initialValues: { order: { items: [] as { id: number }[] } } });
    const rows = f.array('order.items');
    rows.append({ id: 1 });
    await f.handleSubmit(() => undefined)(submit);
    f.reset();
    expect(rows.getValues()).toEqual([{ id: 1 }]);
    f.reset({ order: { items: [{ id: 2 }] } });
    expect(rows.getValues()).toEqual([{ id: 2 }]);
    f.reset({ order: { items: [] } });
    expect(f.getValues().order.items).toEqual([]);
    expect(f.dirty()).toBe(false);
});

it('keeps an omitted key, clears an explicit undefined and saves the last deletion', async () => {
    const f = createForm({ initialValues: { name: 'Ada' as string | undefined, order: { items: [{ id: 1 }] } } });
    const rows = f.array('order.items');
    f.reset({ name: 'Bob' });
    f.reset({});
    expect(f.name.value()).toBe('Bob');
    f.reset({ name: undefined });
    expect(f.name.value()).toBeUndefined();
    rows.remove(0);
    expect(f.getValues().order.items).toEqual([]);
    await f.handleSubmit(() => undefined)(submit);
    f.reset();
    expect(rows.getValues()).toEqual([]);
    expect(f.getValues().order.items).toEqual([]);
    expect(f.dirty()).toBe(false);
});

it('opens an array on the most recent record, even if it was never opened before reset', () => {
    const f = createForm({ initialValues: { items: [{ id: 1 }] } });
    f.reset({ items: [{ id: 2 }] });
    expect(f.array('items').getValues()).toEqual([{ id: 2 }]);
    expect(f.dirty()).toBe(false);
});

it('clears server errors and explicit undefined on reset', async () => {
    const f = createForm({ initialValues: { name: undefined as string | undefined } });
    f.setValues({ name: 'changed' });
    await f.handleSubmit(() => { throw { errors: { name: 'bad', '': 'retry' } }; })(submit);
    f.reset();
    expect(f.name.value()).toBeUndefined();
    expect(f.errors()).toEqual({});
    expect(f.formError()).toBeUndefined();
});

it('ends validation on operational failure and allows retry', async () => {
    let fail = true;
    const f = createForm({ initialValues: { name: 'A' }, asyncValidators: { name: async () => {
        if (fail) throw new Error('offline');
        return undefined;
    } } });
    await expect(f.validate()).rejects.toThrow('offline');
    expect(f.state()).toBe('error');
    fail = false;
    expect(await f.validate()).toBe(true);
});

it.each(['overlap', 'reset'])('rejects a stale validation after %s with unchanged value', async kind => {
    const replies: ((value?: string) => void)[] = [];
    const f = createForm({ initialValues: { name: 'A' }, asyncValidators: { name: () =>
        new Promise<string | undefined>(resolve => replies.push(resolve)) } });
    const first = f.validate();
    if (kind === 'reset') f.reset();
    else {
        const second = f.validate();
        replies[1]();
        expect(await second).toBe(true);
    }
    replies[0]('stale');
    await first;
    expect(f.errors()).toEqual({});
});
