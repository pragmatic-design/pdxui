// The focus a page's own field asked for stays there.
//
// The outlet moves the focus to the page it shows, for assistive technology and for the next Tab. It
// does so in a frame, so that the browser does not lay the new page out twice. A field with
// `autofocus` takes the focus in a frame too, asked for as the page mounted: before the outlet's. The
// outlet must then leave the focus where it is, or a search field that asked for the focus loses it
// to its own page.
// Its own file: the outlet's one-shot autoInitRouter reads the routes on connect.

import { describe, it, expect, beforeAll } from 'vitest';

(globalThis as Record<string, unknown>).__pdx_routes = [
    { path: '/', tag: 'pdx-plainpage' },
    { path: '/search', tag: 'pdx-searchpage' },
];

class PlainPage extends HTMLElement {}
customElements.define('pdx-plainpage', PlainPage);

/** A page whose field takes the focus in the frame after it mounts, as `<pdx-input autofocus>` does. */
class SearchPage extends HTMLElement {
    connectedCallback(): void {
        const field = document.createElement('input');
        field.setAttribute('data-test', 'search');
        this.appendChild(field);
        requestAnimationFrame(() => field.focus());
    }
}
customElements.define('pdx-searchpage', SearchPage);

import { navigate } from '../src/runtime';
import '../src/outlet';

/** Past the frames a navigation asks for. */
const settled = async (): Promise<void> => {
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => setTimeout(r, 0));
};

describe('the focus after a navigation', () => {
    beforeAll(async () => {
        history.replaceState(null, '', '/');
        document.body.appendChild(document.createElement('pdx-router-outlet'));
        await settled();
    });

    it('stays on the field of the page that asked for it', async () => {
        navigate('/search');
        await settled();
        expect((document.activeElement as HTMLElement).getAttribute('data-test')).toBe('search');
    });

    it('goes to the page when nothing in it asked for the focus', async () => {
        navigate('/');
        await settled();
        expect(document.activeElement).toBeInstanceOf(PlainPage);
    });
});
