// The adapters for the routes the backend generates on its own (#1882): a trait's attachments, an
// `[Autocomplete]` property and the translations, against the route mock in pragmatic-trait-mock.ts.
// The components on top of them (the attachments panel, pdx-autocomplete, $t) are held in ui's
// suite, in pragmatic-trait-adapters.test.ts.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createHttpClient } from '@pdxui/core';
import { pragmaticHttp } from '../src/http';
import { pragmaticAttachments, pragmaticAutocomplete, pragmaticTranslations } from '../src/traits';
import { ATTACHMENTS, attachmentsRoute, autocompleteRoute, translationsRoute, type AttachmentDto } from './pragmatic-trait-mock';

const BASE = 'https://api.example.test';
let sent: string[] = [];
let rows: AttachmentDto[] = [];

beforeEach(() => {
    sent = [];
    rows = ATTACHMENTS.map((r) => ({ ...r }));
    const attachments = attachmentsRoute('/api/support/tickets/7/attachments', rows);
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
        const url = new URL(input, BASE);
        const method = String(init?.method ?? 'GET');
        sent.push(`${method} ${url.pathname}${url.search}`);
        const answer = await attachments(method, url, init?.body) ?? autocompleteRoute(url) ?? translationsRoute(url);
        if (!answer) throw new Error(`no route for ${method} ${url.pathname}`);
        return answer;
    }));
});

afterEach(() => vi.unstubAllGlobals());

const client = () => createHttpClient({ baseUrl: BASE, middleware: pragmaticHttp(), retry: false });

describe('pragmaticAttachments', () => {
    const props = () => pragmaticAttachments({ baseUrl: '/api', boundary: 'support', segment: 'tickets', id: 7 });

    it('names the trait\'s routes under baseUrl, with the list asked for its largest page', () => {
        const p = props();
        const file = { id: 'a1', name: 'notes.pdf', size: 1500 };
        expect(p.listUrl).toBe('/api/support/tickets/7/attachments?pageSize=200');
        expect(p.uploadUrl).toBe('/api/support/tickets/7/attachments');
        expect(p.field).toBe('file');
        expect(p.downloadUrl(file)).toBe('/api/support/tickets/7/attachments/a1/content');
        expect(p.deleteUrl(file)).toBe('/api/support/tickets/7/attachments/a1');
    });

    it('encodes the route\'s segments: a key is data, not a path', () => {
        const p = pragmaticAttachments({ baseUrl: '/api', boundary: 'Support', segment: 'tickets', id: 'a/b c' });
        expect(p.uploadUrl).toBe('/api/support/tickets/a%2Fb%20c/attachments');
        expect(p.deleteUrl({ id: 'x/y', name: '', size: 0 })).toBe('/api/support/tickets/a%2Fb%20c/attachments/x%2Fy');
    });

    it('maps the backend\'s page of attachment DTOs to the panel\'s files', async () => {
        const res = await fetch(`${BASE}${props().listUrl}`);
        expect(props().mapList(await res.json())).toEqual([
            { id: 'a1', name: 'notes.pdf', size: 1500, created: '2026-12-01T09:30:00+00:00' },
            { id: 'a2', name: 'photo.png', size: 320_000, created: '2026-12-02T14:00:00+00:00' },
        ]);
        expect(sent).toEqual(['GET /api/support/tickets/7/attachments?pageSize=200']);
    });

    it('reads an answer that is not a page as no files, not as a crash', () => {
        expect(props().mapList(null)).toEqual([]);
        expect(props().mapList({ title: 'Forbidden', status: 403 })).toEqual([]);
    });
});

describe('pragmaticAutocomplete', () => {
    it('cancels the query when its source is disposed', async () => {
        const signals: (AbortSignal | undefined)[] = [];
        const http = createHttpClient({ baseUrl: BASE, onRequest: req => { signals.push(req.signal); } });
        const ac = pragmaticAutocomplete({ entities: 'customers', property: 'name', client: http });
        ac.source.setFilter([{ field: 'label', operator: 'contains', value: 'hop' }]);
        await Promise.resolve();
        ac.source.dispose();
        expect(signals).toHaveLength(1);
        expect(signals[0]?.aborted).toBe(true);
    });

    it('sends search and limit to the property\'s route and maps { id, value } to options', async () => {
        const ac = pragmaticAutocomplete({ entities: 'customers', property: 'name', limit: 2, client: client() });
        await ac.remote.fetch({ search: 'ad' });
        expect(sent).toEqual(['GET /customers/autocomplete/name?search=ad&limit=2']);
        expect(ac.remote.data()).toEqual([{ label: 'Ada Lovelace', value: 1 }, { label: 'Adele Goldberg', value: 4 }]);
    });

    it('leaves the limit to the backend when none is given', async () => {
        const ac = pragmaticAutocomplete({ entities: 'customers', property: 'name', client: client() });
        await ac.remote.fetch({ search: 'grace' });
        expect(sent).toEqual(['GET /customers/autocomplete/name?search=grace']);
    });

    it('takes the route an [Autocomplete(Route = …)] gave the property', async () => {
        const ac = pragmaticAutocomplete({ route: '/customers/autocomplete/name', client: client() });
        await ac.remote.fetch({ search: 'alan' });
        expect(sent).toEqual(['GET /customers/autocomplete/name?search=alan']);
    });

    it('an OptionsSource reads the first options once, with no search, and caches them', async () => {
        const ac = pragmaticAutocomplete({ entities: 'customers', property: 'name', limit: 3, client: client() });
        const first = await ac.options.load();
        await ac.options.load();
        expect(first.map((o) => o.label)).toEqual(['Ada Lovelace', 'Alan Turing', 'Grace Hopper']);
        expect(sent).toEqual(['GET /customers/autocomplete/name?limit=3']);
    });

    it('a DataSource for pdx-autocomplete\'s remote mode sends the filter\'s text as search', async () => {
        const ac = pragmaticAutocomplete({ entities: 'customers', property: 'name', limit: 5, client: client() });
        expect(sent).toEqual([]);
        ac.source.setFilter([{ field: 'label', operator: 'contains', value: 'hop' }]);
        await vi.waitFor(() => expect(ac.source.data().map((o) => o.label)).toEqual(['Grace Hopper']));
        expect(sent).toEqual(['GET /customers/autocomplete/name?search=hop&limit=5']);
    });
});

describe('pragmaticTranslations', () => {
    it('reads a culture\'s dictionary from /api/i18n and answers its translations', async () => {
        const fetcher = pragmaticTranslations();
        expect(await fetcher('it')).toEqual({ 'orders.title': 'Ordini', 'orders.empty': 'Nessun ordine', 'users.title': 'Utenti' });
        expect(sent).toEqual(['GET /api/i18n/it']);
    });

    it('sends the prefix, and reads under another route prefix', async () => {
        const fetcher = pragmaticTranslations({ prefix: 'orders.', routePrefix: '/i18n' });
        await expect(fetcher('it')).rejects.toThrow(/no route/);
        expect(sent).toEqual(['GET /i18n/it?prefix=orders.']);
    });

    it('keeps only the prefixed keys the backend sends back', async () => {
        const fetcher = pragmaticTranslations({ prefix: 'orders.' });
        expect(await fetcher('it')).toEqual({ 'orders.title': 'Ordini', 'orders.empty': 'Nessun ordine' });
    });

    it('a refused read throws with the status, so the loader reports it', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
        await expect(pragmaticTranslations()('xx-!!')).rejects.toThrow(/404/);
    });
});
