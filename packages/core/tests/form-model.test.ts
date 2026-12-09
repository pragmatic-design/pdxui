// A model declared `{ form }` (#135): the serialization of its value, and the descriptor's form of it.
// What a native <form> does with it — FormData, reset, validity, a disabled fieldset — needs
// ElementInternals, which happy-dom does not have: packages/showcase/tests/form-model.spec.ts, in Chromium.

import { describe, it, expect, vi } from 'vitest';
import { toFormValue, isUnsupportedFormValue, wireFormModel } from '../src/form/form-model';
import { model } from '../src/component/component-descriptor';
import { PROP_SPEC } from '../src/component/prop-spec';
import { signal, effect } from '../src/reactivity/signal';

const entries = (v: unknown): [string, string][] =>
    [...(v as FormData).entries()].map(([k, x]) => [k, typeof x === 'string' ? x : (x as File).name]);

describe('toFormValue — the model\'s value as the form submits it', () => {
    it('a string as is, a number as its string', () => {
        expect(toFormValue('typed', 'n', 'on')).toBe('typed');
        expect(toFormValue('', 'n', 'on')).toBe('');
        expect(toFormValue(42, 'n', 'on')).toBe('42');
        expect(toFormValue(0, 'n', 'on')).toBe('0');
    });

    it('a boolean as a native checkbox: the checked value when true, no entry when false', () => {
        expect(toFormValue(true, 'agree', 'on')).toBe('on');
        expect(toFormValue(true, 'agree', 'yes')).toBe('yes');
        expect(toFormValue(false, 'agree', 'yes')).toBeNull();
    });

    it('null and undefined: no entry', () => {
        expect(toFormValue(null, 'n', 'on')).toBeNull();
        expect(toFormValue(undefined, 'n', 'on')).toBeNull();
    });

    it('an array: one entry per item under the name, as a native multi-select', () => {
        expect(entries(toFormValue(['a', 'b', 3], 'tags', 'on'))).toEqual([['tags', 'a'], ['tags', 'b'], ['tags', '3']]);
        expect(entries(toFormValue([], 'tags', 'on'))).toEqual([]);
    });

    it('an array with no name submits nothing, as a nameless control does', () => {
        expect(toFormValue(['a'], null, 'on')).toBeNull();
        expect(toFormValue(['a'], '', 'on')).toBeNull();
    });

    it('a File as the file, and files under the name', () => {
        const f = new File(['x'], 'cv.pdf');
        expect(toFormValue(f, 'cv', 'on')).toBe(f);
        expect(entries(toFormValue([f, new File(['y'], 'b.txt')], 'docs', 'on'))).toEqual([['docs', 'cv.pdf'], ['docs', 'b.txt']]);
    });

    it('a value with no rule — a plain object — is unsupported, not stringified', () => {
        expect(isUnsupportedFormValue(toFormValue({ a: 1 }, 'n', 'on'))).toBe(true);
        expect(isUnsupportedFormValue(toFormValue('x', 'n', 'on'))).toBe(false);
    });
});

describe('ctx.formMissing — the component says when its value is missing (#1039)', () => {
    /** A form model wired to a fake element that records its validity: no ElementInternals needed. */
    function wire(initial: unknown, required = true) {
        const flags: Array<Record<string, boolean>> = [];
        const el = {
            parentElement: null,
            attr: () => signal<string | null>('field'),
            setFormValue: () => {},
            setValidity: (f: Record<string, boolean> = {}) => { flags.push(f); },
        };
        const ctx: Record<string, unknown> = { value: signal(initial), required: signal(required) };
        wireFormModel(el, (fn) => { effect(fn); }, ctx, 'value', ['value', 'required'], 'x-field');
        return { ctx, last: () => flags[flags.length - 1] };
    }

    it('without it, an object is never missing: the old rule', () => {
        const { last } = wire({ en: '' });
        expect(last()).toEqual({});
    });

    it('with it, required is valueMissing while the function says so, and valid when it does not', () => {
        const { ctx, last } = wire({ en: 'Hi' });
        const value = ctx.value as ReturnType<typeof signal<Record<string, string>>>;
        (ctx.formMissing as (get: () => boolean) => void)(() => !value().it);
        expect(last()).toEqual({ valueMissing: true });
        value.set({ en: 'Hi', it: 'Ciao' });
        expect(last()).toEqual({});
    });

    it('a component that is not required is valid whatever the function says', () => {
        const { ctx, last } = wire({ en: 'Hi' }, false);
        (ctx.formMissing as (get: () => boolean) => void)(() => true);
        expect(last()).toEqual({});
    });
});

describe('the warning for a value with no serialization waits for the setup (#1788)', () => {
    /** An object model wired to a fake element; what it submitted, and every warning about it. */
    function wire() {
        const submitted: unknown[] = [];
        const el = {
            parentElement: null,
            attr: () => signal<string | null>('m'),
            setFormValue: (v: unknown) => { submitted.push(v); },
            setValidity: () => {},
        };
        const ctx: Record<string, unknown> = { value: signal<Record<string, string>>({ en: 'Hi' }) };
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const callbacks = wireFormModel(el, (fn) => { effect(fn); }, ctx, 'value', ['value'], 'x-object');
        const warnings = () => warn.mock.calls.filter((c) => String(c[0]).includes('no form serialization')).length;
        return { ctx, callbacks, submitted, warnings, restore: () => warn.mockRestore() };
    }

    it('a setup that serializes the object: no warning, and the form gets its string', () => {
        const { ctx, callbacks, submitted, warnings, restore } = wire();
        try {
            const value = ctx.value as ReturnType<typeof signal<Record<string, string>>>;
            (ctx.formValue as (get: () => unknown) => void)(() => JSON.stringify(value()));
            callbacks.settle();
            expect(warnings()).toBe(0);
            expect(submitted[submitted.length - 1]).toBe('{"en":"Hi"}');
        } finally { restore(); }
    });

    it('a setup that does not: once it has run, one warning, and nothing submitted', () => {
        const { ctx, callbacks, submitted, warnings, restore } = wire();
        try {
            expect(warnings(), 'before the setup has run').toBe(0);
            callbacks.settle();
            (ctx.value as ReturnType<typeof signal<Record<string, string>>>).set({ en: 'Hello' });
            expect(warnings()).toBe(1);
            expect(submitted[submitted.length - 1]).toBeNull();
        } finally { restore(); }
    });
});

describe('model(d, { form: true })', () => {
    it('carries the form wiring; without it the model does not', () => {
        expect(model<string>('', { form: true })).toEqual({ type: String, default: '', model: true, form: wireFormModel, [PROP_SPEC]: true });
        expect(model<string>('')).toEqual({ type: String, default: '', model: true, [PROP_SPEC]: true });
        expect(model<string>('', { form: false })).toEqual({ type: String, default: '', model: true, [PROP_SPEC]: true });
    });
});
