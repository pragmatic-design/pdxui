// A lazy page of the route table loads through the table's `pageModules`, with no `file` on the route.
//
// The table used to carry `file` beside the literal `import()`, and the outlet took the lazy branch
// only when `file` was there. In a build that string was the page's ABSOLUTE path on the machine that
// built it, shipped in every bundle, for an import the literal one already does.

import { describe, it, expect, beforeAll, vi } from 'vitest';

customElements.define('pdx-tl-home', class extends HTMLElement {});

let release!: () => void;
const pending = new Promise<void>(resolve => { release = resolve; });
const load = vi.fn(async () => {
    await pending;
    if (!customElements.get('pdx-tl-page')) customElements.define('pdx-tl-page', class extends HTMLElement {
        connectedCallback() { document.title = 'Loaded page'; }
    });
});

let finish!: () => void;
const slow = new Promise<void>(resolve => { finish = resolve; });

(globalThis as Record<string, unknown>).__pdx_route_table = {
    routes: [
        { path: '/', tag: 'pdx-tl-home', title: 'Home' },
        { path: '/slow', tag: 'pdx-tl-slow', lazy: true },
        { path: '/lazy', tag: 'pdx-tl-page', lazy: true },
    ],
    pageModules: { '/lazy': load, '/slow': () => slow },
};

import { navigate } from '../src/runtime';
import '../src/outlet';

describe('a lazy route of the table, without a file', () => {
    beforeAll(async () => {
        history.replaceState(null, '', '/');
        document.body.appendChild(document.createElement('pdx-router-outlet'));
        await new Promise((r) => setTimeout(r, 0));
        document.title = 'Previous page';
        navigate('/lazy');
        await vi.waitFor(() => expect(document.querySelector('.pdx-route-loading')).not.toBeNull());
        release();
        await vi.waitFor(() => {
            expect(document.querySelector('pdx-router-outlet pdx-tl-page')).not.toBeNull();
        });
    });

    it('announces the title after mounting the page, once the placeholder is gone', () => {
        expect(document.querySelector('[aria-live]')?.textContent).toBe('Loaded page');
    });

    it('is loaded through its page module', () => {
        expect(load).toHaveBeenCalledTimes(1);
    });

    it('is mounted once the module has registered it', () => {
        const page = document.querySelector('pdx-router-outlet pdx-tl-page');
        expect(page, 'the page element').not.toBeNull();
        expect(document.querySelector('pdx-router-outlet .pdx-route-loading'), 'the placeholder stayed').toBeNull();
    });

    it('announces an immediate page that supersedes a pending one', async () => {
        navigate('/slow');
        await vi.waitFor(() => expect(document.querySelector('.pdx-route-loading')).not.toBeNull());
        navigate('/');
        await vi.waitFor(() => expect(document.querySelector('pdx-tl-home')).not.toBeNull());
        finish();
        await vi.waitFor(() => expect(document.querySelector('[aria-live]')?.textContent).toBe('Home'));
    });
});
