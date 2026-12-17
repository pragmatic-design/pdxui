// A route's guard is asked again when the permissions change (#1957).
//
// Guards ran only inside a navigation: a page whose permission was revoked stayed on screen, and a
// 403 stayed after the permission was granted, until the visitor navigated. The outlet bridges the
// guards to core's permissions, which are reactive, so it watches the answers of the guards the
// shown route was let through by — or refused by — and resolves the current address again when one
// of them changes.
import { describe, it, expect, beforeAll } from 'vitest';
import { setPermissions } from '@pdxui/core';

customElements.define('pdx-gp-home', class extends HTMLElement {});
customElements.define('pdx-gp-admin', class extends HTMLElement {});

(globalThis as Record<string, unknown>).__pdx_routes = [
    { path: '/', tag: 'pdx-gp-home' },
    { path: '/admin', tag: 'pdx-gp-admin', guard: 'admin' },
];

import { navigate, currentNavError, onBeforeNavigate } from '../src/runtime';
import '../src/outlet';

const settle = () => new Promise((r) => setTimeout(r, 20));
const admin = () => document.querySelector('pdx-router-outlet pdx-gp-admin');
const errorCode = () => document.querySelector('pdx-router-outlet [role="alert"] h1')?.textContent ?? null;

beforeAll(async () => {
    setPermissions(['admin']);
    history.replaceState(null, '', '/');
    document.body.appendChild(document.createElement('pdx-router-outlet'));
    await settle();
    navigate('/admin');
    await settle();
});

describe('the permissions change while a guarded page is shown', () => {
    it('the control: the page shows while the permission is granted', () => {
        expect(admin(), 'the admin page did not render').not.toBeNull();
    });

    it('revoked, the page gives way to the 403', async () => {
        setPermissions([]);
        await settle();
        expect(admin(), 'the admin page stayed after its permission was revoked').toBeNull();
        expect(currentNavError()).toBe('403');
        expect(errorCode()).toBe('403');
    });

    it('granted again, the 403 gives way to the page', async () => {
        setPermissions(['admin']);
        await settle();
        expect(currentNavError()).toBeNull();
        expect(admin(), 'the 403 stayed after the permission was granted').not.toBeNull();
    });

    it('the address does not move', () => {
        expect(location.pathname).toBe('/admin');
    });

    // The session ending: the app drops the permissions and navigates away in the same tick — to its
    // sign-in, say. The navigation in flight is the app's, and asking the guards again must not
    // replace it with one back to the page being left. Its before-hook answers late, as an async one
    // does, so it is still in flight when the permissions change.
    it('dropped while the app navigates away, the app\'s navigation wins', async () => {
        const off = onBeforeNavigate((_from, to) => to !== '/' || new Promise<boolean>((r) => setTimeout(() => r(true), 5)));
        try {
            setPermissions([]);
            navigate('/');
            await settle();
            expect(location.pathname, 'the retry replaced the app\'s navigation').toBe('/');
            expect(document.querySelector('pdx-router-outlet pdx-gp-home'), 'the page navigated to did not render').not.toBeNull();
            expect(currentNavError()).toBeNull();
        } finally {
            off();
        }
    });
});
