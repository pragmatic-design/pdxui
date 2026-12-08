// The attachments panel block (#1695): the list is the server's, read from `listUrl` and read again
// after a delete; Delete asks first, then sends DELETE to `deleteUrl(file)` and announces
// `pdx-deleted`. The upload's transfer, through XMLHttpRequest, is held in a browser by the showcase's
// attachments spec, which uses this block on its ticket page.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { initI18n, loadTranslations } from '@pdxui/core';
import { cleanup, tick } from '../helpers';
import { record } from './auth-helpers';

import '../../../../blocks/attachments-panel/attachments-panel.pdx';

interface File { id: number; name: string; size: number }

/** A server of `files` at /files: GET lists them, DELETE /files/:id removes one. Every request is kept. */
function server(files: File[]) {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        requests.push(`${method} ${url}`);
        if (method === 'DELETE') {
            const id = Number(url.split('/').pop());
            files = files.filter((f) => f.id !== id);
            return new Response('{}', { status: 200 });
        }
        return new Response(JSON.stringify(files), { status: 200 });
    }));
    return requests;
}

async function panel(props: Record<string, unknown>): Promise<HTMLElement> {
    const el = document.createElement('pdx-attachments-panel');
    Object.assign(el, props);
    document.body.appendChild(el);
    for (let i = 0; i < 4; i++) await tick();
    return el;
}

const names = (el: Element) => [...el.querySelectorAll('.attachment')].map((li) => li.getAttribute('data-name'));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('attachments-panel', () => {
    it('shows the files the server lists at listUrl', async () => {
        const requests = server([{ id: 1, name: 'notes.pdf', size: 1500 }, { id: 2, name: 'photo.png', size: 320_000 }]);
        const el = await panel({ listUrl: '/files' });
        expect(requests).toEqual(['GET /files']);
        expect(names(el)).toEqual(['notes.pdf', 'photo.png']);
        expect(el.querySelector('.attachment')?.textContent).toContain('1.5 kB');
    });

    it('says so when there are none', async () => {
        server([]);
        const el = await panel({ listUrl: '/files' });
        expect(el.querySelector('.attachments-empty')?.textContent).toContain('No files yet.');
    });

    it('offers Download and Delete only when it is told where they go', async () => {
        server([{ id: 1, name: 'notes.pdf', size: 10 }]);
        const el = await panel({ listUrl: '/files' });
        expect(el.querySelector('.attachment-download')).toBeNull();
        expect(el.querySelector('pdx-popconfirm')).toBeNull();
    });

    it('a confirmed delete sends DELETE, announces pdx-deleted and reads the list again', async () => {
        const requests = server([{ id: 1, name: 'notes.pdf', size: 10 }, { id: 2, name: 'photo.png', size: 20 }]);
        const el = await panel({ listUrl: '/files', deleteUrl: (f: File) => `/files/${f.id}` });
        const deleted = record<{ file: File }>(el, 'pdx-deleted');
        const confirm = el.querySelector('.attachment[data-name="notes.pdf"] pdx-popconfirm') as HTMLElement & { action: () => Promise<unknown> };
        await confirm.action();
        await tick();
        expect(requests).toEqual(['GET /files', 'DELETE /files/1', 'GET /files']);
        expect(deleted.map((d) => d.file.name)).toEqual(['notes.pdf']);
        expect(names(el)).toEqual(['photo.png']);
    });

    it('a chosen file is sent to uploadUrl(file), as the body when field is empty, then the list is read again', async () => {
        const requests = server([]);
        const sent: { method: string; url: string; body: unknown }[] = [];
        class FakeXhr {
            upload = { onprogress: null };
            status = 201; statusText = 'Created'; responseText = '{"id":9}';
            onload: (() => void) | null = null;
            private method = ''; private url = '';
            open(method: string, url: string) { this.method = method; this.url = url; }
            setRequestHeader() {}
            send(body: unknown) { sent.push({ method: this.method, url: this.url, body }); queueMicrotask(() => this.onload?.()); }
            abort() {}
        }
        vi.stubGlobal('XMLHttpRequest', FakeXhr);
        const el = await panel({ listUrl: '/files', field: '', uploadUrl: (f: { name: string }) => `/files?name=${f.name}` });
        const uploaded = record<{ file: unknown }>(el, 'pdx-uploaded');
        const file = new File(['a note'], 'handover.txt', { type: 'text/plain' });
        el.querySelector('pdx-file-upload')!.dispatchEvent(new CustomEvent('pdx-select', { detail: { files: [file] } }));
        for (let i = 0; i < 4; i++) await tick();
        expect(sent.map((s) => [s.method, s.url, s.body === file])).toEqual([['POST', '/files?name=handover.txt', true]]);
        expect(uploaded).toEqual([{ file: { id: 9 } }]);
        expect(requests).toEqual(['GET /files', 'GET /files']);
    });

    it('speaks the app\'s language, the file\'s name put into the translated question', async () => {
        server([{ id: 1, name: 'notes.pdf', size: 10 }]);
        initI18n({ locales: ['it'], default: 'it' });
        loadTranslations('it', { blocks: { 'attachments-panel': { delete: 'Elimina', confirm: 'Eliminare {name}?' } } });
        const el = await panel({ listUrl: '/files', deleteUrl: (f: File) => `/files/${f.id}` });
        const confirm = el.querySelector('pdx-popconfirm') as HTMLElement & { title: string; confirmLabel: string };
        expect(confirm.title).toBe('Eliminare notes.pdf?');
        expect(confirm.confirmLabel).toBe('Elimina');
        initI18n({ locales: ['en'], default: 'en' });
    });

    it('a delete the server refuses is reported, and nothing is announced', async () => {
        server([{ id: 1, name: 'notes.pdf', size: 10 }]);
        const el = await panel({ listUrl: '/files', deleteUrl: (f: File) => `/files/${f.id}` });
        vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 403 })));
        const deleted = record(el, 'pdx-deleted');
        const confirm = el.querySelector('pdx-popconfirm') as HTMLElement & { action: () => Promise<unknown> };
        await confirm.action();
        await tick();
        expect(deleted).toEqual([]);
        expect(el.querySelector('[role="alert"]')?.textContent).toContain('notes.pdf could not be deleted (403)');
    });
});
