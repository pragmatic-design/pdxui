// A layout's page goes in the layout's own slot, not in a slot of a component inside it (#1957).
//
// The outlet placed the page with `layout.querySelector('slot')`, which does not stop at a component
// boundary: a layout that draws a component with a slot of its own BEFORE its default slot — an app
// shell with a rail — put the page in the rail. Only a slot the layout itself drew, outside any
// nested component, takes the page, as core's projection reads slots.
import { describe, it, expect, beforeAll } from 'vitest';

customElements.define('pdx-own-rail', class extends HTMLElement {
    connectedCallback() {
        if (!this.querySelector('slot')) this.appendChild(document.createElement('slot'));
    }
});

/** A hand-written layout: a component with its own slot first, then its default slot in <main>. */
customElements.define('pdx-own-layout', class extends HTMLElement {
    connectedCallback() {
        if (this.querySelector('main')) return;
        const rail = document.createElement('pdx-own-rail');
        const main = document.createElement('main');
        main.appendChild(document.createElement('slot'));
        this.prepend(rail, main);
    }
});
customElements.define('pdx-own-page', class extends HTMLElement {});

(globalThis as Record<string, unknown>).__pdx_routes = [
    { path: '/', tag: 'pdx-own-page', layouts: ['pdx-own-layout'] },
];

import '../src/runtime';
import '../src/outlet';

const tick = () => new Promise((r) => setTimeout(r, 0));

beforeAll(async () => {
    history.replaceState(null, '', '/');
    document.body.appendChild(document.createElement('pdx-router-outlet'));
    await tick();
    await tick();
});

describe('a layout with a nested component that has a slot', () => {
    it('holds the page in its own slot, in <main>', () => {
        const page = document.querySelector('pdx-own-page');
        expect(page, 'the page did not render').not.toBeNull();
        expect(page!.closest('main'), 'the page is not in the layout\'s main').not.toBeNull();
    });

    it('and not in the nested component\'s slot', () => {
        expect(document.querySelector('pdx-own-rail pdx-own-page'), 'the page went into the rail').toBeNull();
    });
});
