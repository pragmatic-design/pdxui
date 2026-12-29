// A refused submit is announced once, by the form, not once per field (#1920).
//
// Each field's error was a `role="alert"`: a submit with ten invalid fields fired ten announcements at
// once, and the reader heard a pile-up before the focus landed anywhere. Now the field errors are read
// through the control's aria-describedby, when the user reaches the field, and the form says one
// summary in a polite status: "2 fields to fix". The focus still goes to the first invalid field.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createForm, minLength, required, initI18n, setLocale, clearComponentStrings } from '@pdxui/core';
import type { Form } from '@pdxui/core';
import { resetI18n } from '@pdxui/core/i18n';
import '../../src/form/pdx-form.pdx';
import '../../src/form-field/pdx-form-field.pdx';
import { uiLocales, installUiLocales } from '../../src/locales/index';
import { cleanup, tick } from './helpers';

type Values = { name: string; email: string; city: string };

function threeFieldForm(): Form<Values> {
    return createForm<Values>({
        initialValues: { name: '', email: '', city: 'Turin' },
        validators: {
            name: [required('Name is required')],
            email: [required('Email is required'), minLength(5, 'Too short')],
            city: [required('City is required')],
        },
    });
}

/** A field with its own input, as an app writes it. */
function field(name: string): HTMLElement {
    const el = document.createElement('pdx-form-field');
    el.setAttribute('name', name);
    el.setAttribute('label', name);
    const input = document.createElement('input');
    input.name = name;
    el.appendChild(input);
    return el;
}

async function mountForm(f: Form<Values>): Promise<HTMLElement> {
    const formEl = document.createElement('pdx-form') as HTMLElement & { form: unknown };
    formEl.form = f;
    for (const n of ['name', 'email', 'city']) formEl.appendChild(field(n));
    document.body.appendChild(formEl);
    await tick(); await tick();
    return formEl;
}

async function submit(formEl: HTMLElement): Promise<void> {
    formEl.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    // validate() resolves, then the frame that moves the focus and writes the summary.
    await tick(50); await tick(50);
}

const status = (formEl: HTMLElement) => formEl.querySelector<HTMLElement>('[role="status"]');

describe('pdx-form — one summary for a refused submit', () => {
    let stopLocales: (() => void) | null = null;
    beforeEach(cleanup);
    afterEach(() => {
        cleanup();
        stopLocales?.();
        stopLocales = null;
        clearComponentStrings();
        resetI18n();
    });

    it('opts into a single navigable list, updated on correction, reset and replacement', async () => {
        const f = threeFieldForm();
        const host = await mountForm(f);
        const summary = () => host.querySelector<HTMLElement>('[data-part="summary"]');
        await submit(host);
        expect(summary()).toBeNull();
        host.setAttribute('summary', 'Fields to correct');
        // Until the optional list loads, the panel only contains the text fallback.
        await customElements.whenDefined('pdx-form-summary');
        await tick();
        expect(summary()?.getAttribute('aria-label')).toBe('Fields to correct');
        const messages = () => Array.from(summary()!.querySelectorAll('button'), b => b.textContent?.trim());
        expect(messages()).toEqual(['Name is required', 'Email is required']);
        expect(host.querySelectorAll('[aria-live]')).toHaveLength(1);
        f.name.onChange('Ada');
        await tick();
        expect(messages()).toEqual(['Email is required']);
        host.querySelector('form')!.reset();
        await tick();
        expect(summary()).toBeNull();
        await submit(host);
        expect(messages()).toHaveLength(2);
        Object.assign(host, { form: threeFieldForm() });
        await tick();
        expect(summary()).toBeNull();
        expect(status(host)?.textContent?.trim()).toBe('');
    });

    it('keeps form-level errors separate and asks the app to reveal an unmounted field', async () => {
        const f = threeFieldForm();
        f.name.onChange('Ada');
        f.email.onChange('ada@example.test');
        const host = await mountForm(f);
        host.querySelector('pdx-form-field[name=email]')!.remove();
        host.setAttribute('summary', 'Check your details');
        Object.assign(host, { save: async () => {
            throw { errors: { Email: ['Address in use'], '': ['Could not save <strong>this record</strong>'] } };
        } });
        const paths: string[] = [];
        host.addEventListener('pdx-reveal', e => paths.push((e as CustomEvent).detail.path));
        await submit(host);
        await customElements.whenDefined('pdx-form-summary');
        await tick();
        const summary = host.querySelector<HTMLElement>('[data-part="summary"]');
        expect(summary?.textContent).toContain('Could not save <strong>this record</strong>');
        expect(summary?.querySelectorAll('button')).toHaveLength(1);
        summary!.querySelector('button')!.click();
        expect(paths).toEqual(['email']);
    });

    it('two invalid fields: no alert among the errors, one summary, the focus on the first', async () => {
        const formEl = await mountForm(threeFieldForm());
        await submit(formEl);

        const errors = formEl.querySelectorAll('[data-part="error"]');
        expect(errors, 'the two errors are not shown: the test measures nothing').toHaveLength(2);
        expect(formEl.querySelectorAll('[role="alert"]'), 'a field error still interrupts as an alert').toHaveLength(0);

        expect(status(formEl), 'the form has no live region of its own').not.toBeNull();
        expect(status(formEl)!.textContent?.trim()).toBe('2 fields to fix');

        const first = formEl.querySelector<HTMLInputElement>('input[name="name"]')!;
        expect(document.activeElement).toBe(first);
    });

    it('the error is still read with its field: the control is described by it', async () => {
        const formEl = await mountForm(threeFieldForm());
        await submit(formEl);
        const input = formEl.querySelector<HTMLInputElement>('input[name="name"]')!;
        const error = formEl.querySelector<HTMLElement>('pdx-form-field[name="name"] [data-part="error"]')!;
        expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    });

    it('one invalid field reads in the singular', async () => {
        const f = threeFieldForm();
        f.email.onChange('someone@example.com');
        const formEl = await mountForm(f);
        await submit(formEl);
        expect(status(formEl)!.textContent?.trim()).toBe('1 field to fix');
    });

    it('a second refused submit says it again: the region is emptied first', async () => {
        const formEl = await mountForm(threeFieldForm());
        await submit(formEl);
        const seen: string[] = [];
        const observer = new MutationObserver(() => seen.push(status(formEl)!.textContent?.trim() ?? ''));
        observer.observe(status(formEl)!, { childList: true, characterData: true, subtree: true });
        await submit(formEl);
        observer.disconnect();
        expect(seen, 'the same text written again is not announced again').toContain('');
        expect(status(formEl)!.textContent?.trim()).toBe('2 fields to fix');
    });

    it('a passing submit and a reset clear the summary', async () => {
        const f = threeFieldForm();
        const formEl = await mountForm(f);
        await submit(formEl);
        expect(status(formEl)!.textContent?.trim()).not.toBe('');

        f.name.onChange('Ada');
        f.email.onChange('ada@example.com');
        await submit(formEl);
        expect(status(formEl)!.textContent?.trim()).toBe('');

        f.name.onChange('');
        await submit(formEl);
        expect(status(formEl)!.textContent?.trim()).toBe('1 field to fix');
        formEl.querySelector('form')!.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
        await tick(50);
        expect(status(formEl)!.textContent?.trim()).toBe('');
    });

    it('the summary follows the locale: Italian', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        stopLocales = installUiLocales();
        setLocale('it');
        await uiLocales.it();
        await Promise.resolve();
        const formEl = await mountForm(threeFieldForm());
        await submit(formEl);
        expect(status(formEl)!.textContent?.trim()).toBe('2 campi da correggere');
    });
});
