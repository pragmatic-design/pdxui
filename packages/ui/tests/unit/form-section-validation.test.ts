import { expect, it, vi } from 'vitest';
import { createForm, required } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/form/pdx-form.pdx';
import '../../src/form-section/pdx-form-section.pdx';

it.each(['onLeave', 'onSubmit', 'blocking'])('honours %s when the owner changes steps', async (policy) => {
    const form = createForm({ initialValues: { email: '' }, validators: { email: [required()] } });
    const host = Object.assign(document.createElement('pdx-form'), { form });
    const group = document.createElement('pdx-form-section') as HTMLElement & { active: boolean; canLeave(): Promise<boolean> };
    Object.assign(group, {
        active: false, fields: 'email', validate: policy,
    });
    host.appendChild(group);
    document.body.appendChild(host);
    try {
        await tick();
        expect(form.email.touched()).toBe(false);
        group.active = true;
        await tick();
        if (policy === 'onLeave') {
            group.active = false;
            await tick();
            expect(form.email.touched()).toBe(true);
        } else {
            expect(await group.canLeave()).toBe(policy === 'onSubmit');
            expect(group.active).toBe(true);
            expect(form.email.touched()).toBe(policy === 'blocking');
            form.email.onChange('person@example.test');
            expect(await group.canLeave()).toBe(true);
            group.active = false;
            await tick();
            expect(form.email.touched()).toBe(policy === 'blocking');
        }
    } finally {
        cleanup();
        form.dispose();
    }
});

it('validates a named group without touching other sections or scheduling a blur save', async () => {
    const saved = vi.fn();
    const form = createForm({
        initialValues: { contact: { email: '' }, city: '' },
        validators: { 'contact.email': [required()], city: [required()] },
        saveMode: 'onBlur', saveDebounce: 0,
    });
    form.onFieldSave(saved);
    const host = Object.assign(document.createElement('pdx-form'), { form });
    const group = document.createElement('pdx-form-section') as HTMLElement & { validateSection(): Promise<boolean> };
    group.setAttribute('fields', 'contact');
    host.appendChild(group);
    document.body.appendChild(host);
    try {
        await tick();
        expect(await group.validateSection()).toBe(false);
        expect(form['contact.email'].touched()).toBe(true);
        expect(form.city.touched()).toBe(false);
        form['contact.email'].onChange('person@example.test');
        group.setAttribute('fields', 'contact.email');
        await tick();
        expect(await group.validateSection()).toBe(true);
        await tick();
        expect(saved).not.toHaveBeenCalled();
    } finally {
        cleanup();
        form.dispose();
    }
});
