import { afterEach, expect, it, vi } from 'vitest';
import { createForm, signal, __pdx_debug } from '../src/index';

afterEach(() => {
    vi.useRealTimers();
    __pdx_debug.clear();
});

it('dispose releases a validator’s external signal even without an enclosing component', () => {
    __pdx_debug.setLevel(2);
    const allowed = signal(false, { name: 'allowed' });
    const form = createForm({ initialValues: { a: '' }, validate: () => allowed() ? {} : { a: 'no' } });
    expect(form.valid()).toBe(false);
    expect(__pdx_debug.subscribers(allowed).length).toBeGreaterThan(0);
    form.dispose();
    form.dispose();
    allowed.set(true);
    expect(form.valid()).toBe(true);
    expect(__pdx_debug.subscribers(allowed)).toHaveLength(0);
});

it('a field reset cancels only its own pending validation and write', async () => {
    vi.useFakeTimers();
    const check = vi.fn(async () => 'obsolete');
    const save = vi.fn();
    const form = createForm({
        initialValues: { a: 'initial', b: '' }, validateOn: 'onChange',
        asyncValidators: { a: check }, asyncDebounceMs: 1, saveMode: 'immediate',
    });
    form.onFieldSave(save);
    form.a.onChange('changed');
    form.b.onChange('kept');
    form.a.reset();
    await vi.runAllTimersAsync();
    expect(check).not.toHaveBeenCalled();
    expect(save.mock.calls).toEqual([['b', 'kept']]);
    expect(form.a.error()).toBeUndefined();
    form.dispose();
});

it('an older check cannot return after A→B→reset(A), and a queued save is dropped', async () => {
    vi.useFakeTimers();
    let answer!: (error: string) => void;
    let finish!: () => void;
    const save = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const form = createForm({
        initialValues: { a: 'a' }, validateOn: 'onChange', saveMode: 'immediate',
        asyncDebounceMs: 0, asyncValidators: { a: () => new Promise<string>(resolve => { answer = resolve; }) },
    });
    form.onFieldSave(save);
    form.a.onChange('b');
    await vi.runAllTimersAsync();
    form.a.onChange('a');
    await vi.runAllTimersAsync();
    form.a.reset();
    answer('stale');
    finish();
    await vi.runAllTimersAsync();
    expect(form.a.error()).toBeUndefined();
    expect(save).toHaveBeenCalledOnce();
    form.dispose();
});

it('a synchronous error supersedes the pending async validator', async () => {
    vi.useFakeTimers();
    const check = vi.fn(async () => undefined);
    const form = createForm({
        initialValues: { a: '' }, validateOn: 'onChange', validators: { a: [v => v ? undefined : 'empty'] },
        asyncValidators: { a: check },
    });
    form.a.onChange('ok');
    form.a.onChange('');
    await vi.runAllTimersAsync();
    expect(check).not.toHaveBeenCalled();
    expect(form.a.error()).toBe('empty');
    form.dispose();
});
