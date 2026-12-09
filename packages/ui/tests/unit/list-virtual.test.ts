// pdx-list renders only the rows in view when `virtual` is set (#1705).
//
// A list of 5,000 contacts put 5,000 rows in the DOM: #285 made the ones off screen cheap to paint with
// `content-visibility`, which does not make the DOM smaller. `virtual` hands the rows to the runtime of
// `@for … @virtual` (eachVirtual), with the list's own element as the scroll container.
//
// happy-dom lays nothing out, so the list's box is given a height here; the scroll offset is written
// and the scroll event fired as a browser would. Geometry in a browser is the certification's.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/list/pdx-list.pdx';

const VIEWPORT = 400;
const ROW = 40;

const contacts = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: `Contact ${i}` }));

/**
 * The list's scroll box is VIEWPORT px high and a row ROW px, which the virtualizer measures; every other
 * element keeps happy-dom's zero.
 */
beforeEach(() => {
    cleanup();
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('data-part') === 'list' ? VIEWPORT : 0; },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('data-part') === 'item' ? ROW : 0; },
    });
});
afterEach(() => {
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
});

const rows = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[data-part="item"]'));
const ids = (el: HTMLElement) => rows(el).map(r => r.getAttribute('data-list-id'));

async function mount(props: Record<string, unknown>): Promise<HTMLElement> {
    const el = document.createElement('pdx-list');
    Object.assign(el, props);
    document.body.appendChild(el);
    await vi.waitFor(() => expect(rows(el).length).toBeGreaterThan(0), { timeout: 5000 });
    await tick();
    return el;
}

describe('pdx-list virtual', () => {
    it('with 5,000 items renders under 100 rows, from the first', async () => {
        const el = await mount({ items: contacts, virtual: true, itemHeight: ROW });
        expect(rows(el).length).toBeLessThan(100);
        expect(ids(el)[0]).toBe('0');
        // The rows not rendered are still in the set: each row says the total and its place.
        expect(rows(el)[0].getAttribute('aria-setsize')).toBe('5000');
        expect(rows(el)[0].getAttribute('aria-posinset')).toBe('1');
    });

    it('scrolling shows the rows at the new offset, and lets go of the first ones', async () => {
        const el = await mount({ items: contacts, virtual: true, itemHeight: ROW });
        const list = el.querySelector<HTMLElement>('[data-part="list"]')!;
        list.scrollTop = 1000 * ROW;
        list.dispatchEvent(new Event('scroll'));
        await vi.waitFor(() => expect(ids(el)).toContain('1000'), { timeout: 5000 });
        expect(ids(el)).not.toContain('0');
        expect(rows(el).length).toBeLessThan(100);
        const at = rows(el).find(r => r.getAttribute('data-list-id') === '1000')!;
        expect(at.textContent).toBe('Contact 1000');
        expect(at.getAttribute('aria-posinset')).toBe('1001');
    });

    it('with an item snippet: the snippet draws the rows of the window', async () => {
        const el = await mount({
            items: contacts, virtual: true, itemHeight: ROW,
            item: (c: { name: string }) => { const b = document.createElement('b'); b.textContent = c.name; return b; },
        });
        expect(rows(el).length).toBeLessThan(100);
        expect(rows(el)[0].querySelector('b')?.textContent).toBe('Contact 0');
    });

    it('without `virtual` every item is a row, as before', async () => {
        const el = await mount({ items: contacts.slice(0, 300) });
        expect(rows(el).length).toBe(300);
    });
});
