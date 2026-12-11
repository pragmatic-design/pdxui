// A refused submit, end to end (#1711): the backend's 422 through core's HttpClient with
// pragmaticHttp, into a form. `<pdx-form>` shows a field's `error()` (core's form, rule F5), so a
// message on the field here is the message on screen.
//
// The body is a ValidationError as the backend writes it: `errors` keyed by the wire path (camelCase,
// ValidationError.cs `WireKeyOf`), holding keys, and `messages` beside it when the server resolved them.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createHttpClient, createForm, formField, initI18n, loadTranslations } from '@pdxui/core';
import { resetI18n, clearTranslations } from '@pdxui/core/i18n';
import { pragmaticHttp } from '../src/http';

let body: Record<string, unknown> = {};

beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), {
        status: 422, headers: { 'content-type': 'application/problem+json' },
    })));
});

afterEach(() => {
    vi.unstubAllGlobals();
    resetI18n();
    clearTranslations();
});

const submitEvent = () => new Event('submit', { cancelable: true });

async function submitRefused() {
    const http = createHttpClient({ baseUrl: 'https://api.example.test', middleware: pragmaticHttp() });
    const form = createForm<Record<string, unknown>>({ initialValues: { email: '', name: '', lines: [{ quantity: 0 }] } });
    await form.handleSubmit((values) => http.post('/orders', values))(submitEvent());
    return form;
}

describe('a 422 from the backend shows one message per field', () => {
    it('with the messages the server resolved', async () => {
        body = {
            status: 422, code: 'VALIDATION_ERROR', title: 'Validation Failed',
            errors: { email: ['validation.required'], 'lines[0].quantity': ['validation.min'] },
            messages: { email: ['Email is required'], 'lines[0].quantity': ['At least 1'] },
        };
        const form = await submitRefused();
        expect(formField(form, 'email')!.error()).toBe('Email is required');
        expect(formField(form, 'lines.0.quantity')!.error()).toBe('At least 1');
        expect(formField(form, 'name')!.error()).toBeUndefined();
    });

    it('with keys only, translated by the app', async () => {
        initI18n({ locales: ['en'], default: 'en', detect: false });
        loadTranslations('en', { validation: { required: 'Please fill this in' } });
        body = { status: 422, code: 'VALIDATION_ERROR', errors: { email: ['validation.required'] } };
        const form = await submitRefused();
        expect(formField(form, 'email')!.error()).toBe('Please fill this in');
    });

    it('a path that names no field is the form\'s own error', async () => {
        body = {
            status: 422, code: 'VALIDATION_ERROR',
            errors: { '': ['validation.order_closed'], coupon: ['validation.expired'] },
            messages: { '': ['The order is closed'], coupon: ['The coupon has expired'] },
        };
        const form = await submitRefused();
        expect(form.formError()).toBe('The order is closed\nThe coupon has expired');
    });
});
