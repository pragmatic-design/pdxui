// A virtual listbox whose container keeps the focus and names the active option with
// aria-activedescendant (#1721), the pattern pdx-listbox follows. The container the author made a tab
// stop owns the focus: the options take no roving tabindex — the one at 0 was a second tab stop inside
// the list — and the option aria-activedescendant names stays rendered while the container has focus,
// as a focused row does, so the attribute never names an element that is not there.
//
// happy-dom lays nothing out: the container's height and each row's are given here, and the scroll
// offset is written and the scroll event fired as a browser would.

import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { html } from '../src/renderer/template';
import { eachVirtual } from '../src/renderer/virtual-list';
import { collectDisposers } from '../src/reactivity/signal';

const VIEWPORT = 200;
const ROW = 20;

const settle = async (): Promise<void> => {
    for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
};

beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('role') === 'listbox' ? VIEWPORT : 0; },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('role') === 'option' ? ROW : 0; },
    });
});

const hosts: HTMLElement[] = [];
afterEach(() => {
    for (const h of hosts.splice(0)) h.remove();
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
});

const items = Array.from({ length: 1000 }, (_, i) => `o${i}`);

/** A virtual listbox of 1,000 options; `ownFocus` makes the container the tab stop, as pdx-listbox does. */
function mount(ownFocus: boolean): HTMLElement {
    const box = document.createElement('div');
    box.setAttribute('role', 'listbox');
    if (ownFocus) box.tabIndex = 0;
    document.body.appendChild(box);
    hosts.push(box);
    collectDisposers(() => {
        box.appendChild(eachVirtual(() => items, (r) => r, (r: string) => html`<div role="option" id=${r}>${r}</div>`, { estimate: ROW }));
    });
    return box;
}

const options = (box: HTMLElement) => Array.from(box.querySelectorAll<HTMLElement>('[role="option"]'));
function scrollTo(box: HTMLElement, top: number): void {
    box.scrollTop = top;
    box.dispatchEvent(new Event('scroll'));
}

describe('a virtual listbox whose container owns the focus (#1721)', () => {
    it('gives the options no tabindex, and still their place in the set', async () => {
        const box = mount(true);
        await settle();
        expect(options(box).length).toBeGreaterThan(0);
        expect(options(box).length).toBeLessThan(100);
        expect(options(box).filter((o) => o.hasAttribute('tabindex')).map((o) => o.id), 'an option became a tab stop').toEqual([]);
        expect(options(box)[0].getAttribute('aria-setsize')).toBe('1000');
        expect(options(box)[0].getAttribute('aria-posinset')).toBe('1');
    });

    it('control — without a tab stop of its own, the options keep the roving tabindex', async () => {
        const box = mount(false);
        await settle();
        expect(options(box)[0].getAttribute('tabindex')).toBe('0');
        expect(options(box)[1].getAttribute('tabindex')).toBe('-1');
    });

    it('keeps the option aria-activedescendant names while the container has focus', async () => {
        const box = mount(true);
        await settle();
        box.focus();
        box.setAttribute('aria-activedescendant', 'o2');
        scrollTo(box, 500 * ROW);
        await settle();
        expect(options(box).some((o) => o.id === 'o500'), 'the window moved').toBe(true);
        expect(document.getElementById('o2'), 'the active option left with the window').not.toBeNull();
    });

    it('lets the active option go once the container loses focus', async () => {
        const box = mount(true);
        await settle();
        box.focus();
        box.setAttribute('aria-activedescendant', 'o2');
        scrollTo(box, 500 * ROW);
        await settle();
        box.blur();
        await settle();
        scrollTo(box, 600 * ROW);
        await settle();
        expect(document.getElementById('o2')).toBeNull();
    });
});
