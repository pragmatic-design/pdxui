// pdx-listbox renders only the options in view when `virtual` is set (#1721).
//
// 5,000 options put 5,000 `[role="option"]` in the DOM. Under `virtual` the list is the runtime of
// `@for … @virtual`: the window of options, each saying its place in the set. The focus stays on the
// list, which names the active option with aria-activedescendant: a key that makes an option active
// brings it into the window, so the name points at an element that is there.
//
// happy-dom lays nothing out, so the list's box is given a height and each option one; the scroll
// offset is written and the scroll event fired as a browser would. Geometry in a browser is the
// certification's.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/listbox/pdx-listbox.pdx';

const VIEWPORT = 256;
const ROW = 36;

type Box = HTMLElement & Record<string, any>;

const many = Array.from({ length: 5000 }, (_, i) => ({ value: `v${i}`, label: `Option ${i}`, team: i % 2 ? 'Odd' : 'Even' }));

beforeEach(() => {
    cleanup();
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('role') === 'listbox' ? VIEWPORT : 0; },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get(this: HTMLElement) { return this.getAttribute('role') === 'option' ? ROW : 0; },
    });
    // A browser fires `scroll` after a script writes scrollTop; happy-dom does not.
    const tops = new WeakMap<HTMLElement, number>();
    Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
        configurable: true,
        get(this: HTMLElement) { return tops.get(this) ?? 0; },
        set(this: HTMLElement, v: number) {
            tops.set(this, v);
            queueMicrotask(() => this.dispatchEvent(new Event('scroll')));
        },
    });
});
afterEach(() => {
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
    vi.restoreAllMocks();
});

const list = (el: Element) => el.querySelector('[role="listbox"]') as HTMLElement;
const options = (el: Element) => [...el.querySelectorAll('[role="option"]')] as HTMLElement[];
const key = (el: Element, k: string) => list(el).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

async function mount(props: Record<string, unknown>): Promise<Box> {
    const el = document.createElement('pdx-listbox') as Box;
    el.label = 'Options';
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await vi.waitFor(() => expect(options(el).length).toBeGreaterThan(0), { timeout: 5000 });
    await tick(20);
    return el;
}

/** The element aria-activedescendant names, once a frame has drawn it. */
async function activeOption(el: Box): Promise<HTMLElement> {
    let found: HTMLElement | null = null;
    await vi.waitFor(() => {
        const id = list(el).getAttribute('aria-activedescendant');
        expect(id, 'no active option').toBeTruthy();
        found = document.getElementById(id!);
        expect(found, `aria-activedescendant names "${id}", which is not in the DOM`).not.toBeNull();
    }, { timeout: 2000 });
    return found!;
}

describe('pdx-listbox virtual (#1721)', () => {
    it('with 5,000 items renders under 100 options, each with its place in the set', async () => {
        const el = await mount({ items: many, virtual: true });
        expect(options(el).length).toBeLessThan(100);
        expect(options(el)[0].textContent!.trim()).toBe('Option 0');
        expect(options(el)[0].getAttribute('aria-setsize')).toBe('5000');
        expect(options(el)[0].getAttribute('aria-posinset')).toBe('1');
        // The list keeps the focus: no option is a tab stop of its own.
        expect(options(el).filter(o => o.hasAttribute('tabindex'))).toEqual([]);
    });

    it('control — without virtual, every option is drawn', async () => {
        const el = await mount({ items: many.slice(0, 300) });
        expect(options(el)).toHaveLength(300);
    });

    it('End makes the last option active, and aria-activedescendant names an option in the DOM', async () => {
        const el = await mount({ items: many, virtual: true });
        list(el).focus();
        key(el, 'End');
        const active = await activeOption(el);
        expect(active.textContent!.trim()).toBe('Option 4999');
        expect(active.getAttribute('aria-posinset')).toBe('5000');
        expect(el.value).toBe('v4999');
    });

    it('Home after End brings the first option back into the window', async () => {
        const el = await mount({ items: many, virtual: true });
        list(el).focus();
        key(el, 'End');
        await activeOption(el);
        key(el, 'Home');
        const active = await activeOption(el);
        expect(active.textContent!.trim()).toBe('Option 0');
    });

    it('a click on an option chooses it, as in the full list', async () => {
        const el = await mount({ items: many, virtual: true });
        options(el)[2].click();
        await tick(20);
        expect(el.value).toBe('v2');
        expect(options(el)[2].getAttribute('aria-selected')).toBe('true');
    });

    it('with group-field, the list stays whole and a dev warning says why', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const el = await mount({ items: many.slice(0, 300), virtual: true, groupField: 'team' });
        expect(options(el)).toHaveLength(300);
        expect(el.querySelectorAll('[role="group"]')).toHaveLength(2);
        expect(warn.mock.calls.some(c => String(c[0]).includes('group-field'))).toBe(true);
    });
});
