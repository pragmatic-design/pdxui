// @pdxui/pragmatic's adapters under the components that read them (#1882), end to end against the
// pragmatic package's route mock, which answers as the backend's generated handlers do and refuses a
// parameter the route does not read:
// - the attachments panel on `pragmaticAttachments` lists, uploads, downloads and deletes;
// - a pdx-autocomplete on `pragmaticAutocomplete` sends `search` and `limit`;
// - `$t` shows a string served by the translations route once the locale is `it`.
//
// The adapters and the mock are the pragmatic package's source, imported by path as the data grid's
// transport suite does; ui does not depend on the package.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { $t, createHttpClient, createI18nLoader, initI18n, setLocale } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import { record } from './blocks/auth-helpers';
import { pragmaticAttachments, pragmaticAutocomplete, pragmaticTranslations } from '../../../pragmatic/src/traits';
import { ATTACHMENTS, attachmentsRoute, autocompleteRoute, translationsRoute, type AttachmentDto } from '../../../pragmatic/tests/pragmatic-trait-mock';
import '../../../blocks/attachments-panel/attachments-panel.pdx';
import '../../src/autocomplete/pdx-autocomplete.pdx';

const ORIGIN = 'https://app.example.test';
const LIST = '/api/support/tickets/7/attachments';
let sent: string[] = [];
let rows: AttachmentDto[] = [];
let route: ReturnType<typeof attachmentsRoute>;

/** Every request, fetch or XMLHttpRequest, answered by the mock and kept as `METHOD path?query`. */
async function answer(method: string, input: string, body?: unknown): Promise<Response> {
    const url = new URL(input, ORIGIN);
    sent.push(`${method} ${url.pathname}${url.search}`);
    const res = await route(method, url, body) ?? autocompleteRoute(url) ?? translationsRoute(url);
    if (!res) throw new Error(`no route for ${method} ${url.pathname}`);
    return res;
}

class MockXhr {
    upload = { onprogress: null };
    status = 0; statusText = ''; responseText = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private method = ''; private url = '';
    open(method: string, url: string) { this.method = method; this.url = url; }
    setRequestHeader() {}
    getResponseHeader() { return null; }
    send(body: unknown) {
        void answer(this.method, this.url, body).then(async (res) => {
            this.status = res.status;
            this.responseText = await res.text();
            this.onload?.();
        });
    }
    abort() {}
}

beforeEach(() => {
    cleanup();
    sent = [];
    rows = ATTACHMENTS.map((r) => ({ ...r }));
    route = attachmentsRoute(LIST, rows);
    vi.stubGlobal('fetch', vi.fn((input: string, init?: RequestInit) => answer(String(init?.method ?? 'GET'), input, init?.body)));
    vi.stubGlobal('XMLHttpRequest', MockXhr);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

async function settle(): Promise<void> {
    for (let i = 0; i < 6; i++) await tick();
}

describe('the attachments panel on pragmaticAttachments', () => {
    async function panel(): Promise<HTMLElement> {
        const el = document.createElement('pdx-attachments-panel');
        Object.assign(el, pragmaticAttachments({ baseUrl: '/api', boundary: 'support', segment: 'tickets', id: 7 }));
        document.body.appendChild(el);
        await settle();
        return el;
    }
    const names = (el: Element) => [...el.querySelectorAll('.attachment')].map((li) => li.getAttribute('data-name'));

    it('lists the files of the backend\'s page', async () => {
        const el = await panel();
        expect(sent).toEqual([`GET ${LIST}?pageSize=200`]);
        expect(names(el)).toEqual(['notes.pdf', 'photo.png']);
        expect(el.querySelector('.attachment')?.textContent).toContain('1.5 kB');
    });

    it('uploads a chosen file in the field "file", then lists it', async () => {
        const el = await panel();
        const file = new File(['a note'], 'handover.txt', { type: 'text/plain' });
        el.querySelector('pdx-file-upload')!.dispatchEvent(new CustomEvent('pdx-select', { detail: { files: [file] } }));
        await vi.waitFor(() => expect(names(el)).toEqual(['notes.pdf', 'photo.png', 'handover.txt']));
        expect(sent).toEqual([`GET ${LIST}?pageSize=200`, `POST ${LIST}`, `GET ${LIST}?pageSize=200`]);
    });

    it('downloads a file\'s content under the name the backend sends', async () => {
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }));
        const el = await panel();
        const downloaded = record<{ name: string }>(el, 'pdx-downloaded');
        (el.querySelector('.attachment[data-name="photo.png"] .attachment-download') as HTMLElement).click();
        await vi.waitFor(() => expect(downloaded.map((d) => d.name)).toEqual(['photo.png']));
        expect(sent).toContain(`GET ${LIST}/a2/content`);
    });

    it('deletes a file once confirmed, then lists what is left', async () => {
        const el = await panel();
        const confirm = el.querySelector('.attachment[data-name="notes.pdf"] pdx-popconfirm') as HTMLElement & { action: () => Promise<unknown> };
        await confirm.action();
        await settle();
        expect(sent).toEqual([`GET ${LIST}?pageSize=200`, `DELETE ${LIST}/a1`, `GET ${LIST}?pageSize=200`]);
        expect(names(el)).toEqual(['photo.png']);
    });
});

describe('a pdx-autocomplete on pragmaticAutocomplete', () => {
    it('sends what is typed as search, with the limit, and lists the backend\'s values', async () => {
        const client = createHttpClient({ baseUrl: ORIGIN, retry: false });
        const { source } = pragmaticAutocomplete({ entities: 'customers', property: 'name', limit: 2, client });
        const ac = document.createElement('pdx-autocomplete') as HTMLElement & { source: unknown; remote: boolean; debounce: number };
        ac.remote = true;
        ac.debounce = 0;
        ac.source = source;
        document.body.appendChild(ac);
        await settle();
        const input = ac.querySelector('input') as HTMLInputElement;
        input.focus();
        input.value = 'ad';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await vi.waitFor(() => expect([...ac.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim()))
            .toEqual(['Ada Lovelace', 'Adele Goldberg']));
        expect(sent).toEqual(['GET /customers/autocomplete/name?search=ad&limit=2']);
    });
});

describe('$t on pragmaticTranslations', () => {
    afterEach(() => initI18n({ locales: ['en'], default: 'en' }));

    it('shows a string the translations route serves, after setLocale(\'it\')', async () => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        const loader = createI18nLoader({ mode: 'custom', fetcher: pragmaticTranslations({ prefix: 'orders.' }) });
        setLocale('it');
        await vi.waitFor(() => expect($t('orders.title')).toBe('Ordini'));
        expect(sent).toContain('GET /api/i18n/it?prefix=orders.');
        loader.dispose();
    });
});
