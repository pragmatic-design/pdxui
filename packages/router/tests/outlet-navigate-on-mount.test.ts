// A page that navigates away as it mounts leaves only the page it went to (#1957).
//
// A start page that sends the visitor on — `navigate('/home')` from its
// `onMount` — starts the second navigation while the outlet is still inside the first one's
// activation: the page connects, and so mounts, during `appendChild`. The second activation then
// deactivated what the outlet held BEFORE the start page, and the first one, resuming, recorded the
// start page as the active element next to the page the visitor went to. Both stayed in the outlet.
import { describe, it, expect, beforeAll } from 'vitest';

(globalThis as Record<string, unknown>).__pdx_routes = [
    { path: '/', tag: 'pdx-nom-start' },
    { path: '/home', tag: 'pdx-nom-home' },
];

import { navigate, currentPath } from '../src/runtime';
import '../src/outlet';

customElements.define('pdx-nom-start', class extends HTMLElement {
    // A PDX page's onMount runs as it connects, which is here.
    connectedCallback() { navigate('/home'); }
});
customElements.define('pdx-nom-home', class extends HTMLElement {});

const tick = () => new Promise((r) => setTimeout(r, 0));

beforeAll(async () => {
    history.replaceState(null, '', '/');
    document.body.appendChild(document.createElement('pdx-router-outlet'));
    for (let i = 0; i < 5; i++) await tick();
});

describe('a navigation started while a page activates', () => {
    it('the address is the page the start page sent the visitor to', () => {
        expect(currentPath()).toBe('/home');
    });

    it('the outlet holds that page', () => {
        expect(document.querySelector('pdx-router-outlet pdx-nom-home'), 'the target page did not render').not.toBeNull();
    });

    it('and not the start page beside it', () => {
        expect(document.querySelector('pdx-router-outlet pdx-nom-start'), 'the start page stayed in the outlet').toBeNull();
    });
});
