// `form.valid()` is the rules applied to the current values, always (#1513).
//
// It was computed from the messages the fields had shown, and a field shows one only once it has
// validated: on blur, on change or at submit, by `validateOn`. So an untouched form with its required
// fields empty read valid, and `:disabled="!form.valid()"` left the submit button enabled on exactly
// the form it is there for. What is SHOWN is unchanged: a pristine form shows no message.

import { describe, it, expect } from 'vitest';
import { createForm, FORM_INTERNALS } from '../src/form/form';
import type { FormInternals } from '../src/form/form';
import { required, minLength } from '../src/form/validators';
import type { StandardSchema } from '../src/form/validators';

describe('form.valid() reads the rules, not what has been shown', () => {
    it('is false for an untouched form whose required field is empty', () => {
        const form = createForm({ initialValues: { name: '' }, validators: { name: [required()] } });
        expect(form.valid()).toBe(false);
    });

    it('turns true when the field is filled, with no blur and no validate()', () => {
        const form = createForm({ initialValues: { name: '' }, validators: { name: [required()] } });
        expect(form.valid()).toBe(false);
        form.name.onChange('Ada');
        expect(form.valid()).toBe(true);
        form.name.onChange('');
        expect(form.valid()).toBe(false);
    });

    it('leaves the display alone: under onBlur no message shows before the blur', () => {
        const form = createForm({
            initialValues: { name: '' },
            validators: { name: [required(), minLength(3)] },
            validateOn: 'onBlur',
        });
        form.name.onChange('Ad');
        expect(form.valid()).toBe(false);
        expect(form.name.error()).toBeUndefined();
        expect(form.errors()).toEqual({});
        form.name.onBlur();
        expect(form.name.error()).toBeDefined();
    });

    it('is false while a form-level rule fails, before any submit', () => {
        const form = createForm({
            initialValues: { start: 5, end: 2 },
            validate: (v) => (v.end < v.start ? { end: 'Ends before it starts' } : {}),
        });
        expect(form.valid()).toBe(false);
        form.end.onChange(9);
        expect(form.valid()).toBe(true);
    });

    it('is false while a schema refuses the values, before any submit', () => {
        const schema: StandardSchema<{ code: string }> = {
            '~standard': {
                version: 1,
                vendor: 'test',
                validate: (v) => ((v as { code: string }).code === '' ? { issues: [{ message: 'Required', path: ['code'] }] } : { value: v as { code: string } }),
            },
        };
        const form = createForm({ initialValues: { code: '' }, schema });
        expect(form.valid()).toBe(false);
        form.code.onChange('X1');
        expect(form.valid()).toBe(true);
    });

    it('counts a required field a field list added later', () => {
        const form = createForm({ initialValues: { title: 'x' } });
        expect(form.valid()).toBe(true);
        (form as unknown as Record<symbol, FormInternals>)[FORM_INTERNALS].addField('lines.0.qty', '', [required()]);
        expect(form.valid()).toBe(false);
    });

    it('counts an async rule as passing until it answers, and its answer about the current value', async () => {
        const form = createForm({
            initialValues: { user: 'taken' },
            asyncValidators: { user: async (v: string) => (v === 'taken' ? 'Already taken' : undefined) },
        });
        expect(form.valid()).toBe(true);
        expect(await form.validate()).toBe(false);
        expect(form.valid()).toBe(false);
        form.user.onChange('free');
        expect(form.valid()).toBe(true);
    });
});
