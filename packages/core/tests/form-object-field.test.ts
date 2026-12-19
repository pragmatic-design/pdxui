// A field whose value is an object (#1957): a localized text `{ it, en }`, a range `{ from, to }`.
// Flattening walks into a plain object to find nested fields, and stopped at no field: such a
// value was split into `label.it` / `label.en`, names no field has, and never reached its field.

import { describe, it, expect } from 'vitest';
import { createForm, formField } from '../src/form/form';

describe('a field that holds an object', () => {
    it('setValues gives the field the whole object', () => {
        const form = createForm({ initialValues: { label: null as Record<string, string> | null, code: '' } });
        form.setValues({ label: { it: 'Ciao', en: 'Hello' } });
        expect(formField(form, 'label')!.value()).toEqual({ it: 'Ciao', en: 'Hello' });
        expect(formField(form, 'label')!.dirty()).toBe(true);
        expect(form.getValues()).toEqual({ label: { it: 'Ciao', en: 'Hello' }, code: '' });
    });

    it('reset with values gives the field the whole object, as its clean value', () => {
        const form = createForm({ initialValues: { label: null as Record<string, string> | null } });
        form.reset({ label: { it: 'Ciao', en: 'Hello' } });
        expect(formField(form, 'label')!.value()).toEqual({ it: 'Ciao', en: 'Hello' });
        expect(formField(form, 'label')!.dirty()).toBe(false);
    });

    it('starts as one field when the config names it', () => {
        const form = createForm({
            initialValues: { label: { it: 'Ciao', en: 'Hello' } },
            validators: { label: [(v: { it: string; en: string }) => (v.it ? undefined : 'Italian is required')] },
        });
        expect(formField(form, 'label')!.value()).toEqual({ it: 'Ciao', en: 'Hello' });
        expect(form.getValues()).toEqual({ label: { it: 'Ciao', en: 'Hello' } });
    });

    it('a nested group the config does not name is still flattened into its fields', () => {
        const form = createForm({ initialValues: { customer: { name: 'Jane' } } });
        expect(formField(form, 'customer.name')!.value()).toBe('Jane');
        form.setValues({ customer: { name: 'Ann' } });
        expect(formField(form, 'customer.name')!.value()).toBe('Ann');
    });
});
