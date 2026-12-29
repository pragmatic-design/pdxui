// pdx-navigation-menu (#1701): a horizontal navigation whose items open panels of links, on the
// WAI-ARIA disclosure navigation pattern. A click opens, another item switches, Escape closes and
// gives the focus back, Down moves into the panel, and hover opens and closes with intent.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setLocationSource, setNavigator } from '@pdxui/core';
import { cleanup, tick } from './helpers';

import '../../src/navigation-menu/pdx-navigation-menu.pdx';
import { inSafeTriangle } from '../../src/navigation-menu/safe-triangle';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await tick(10); await frame(); await frame(); };

type Menu = HTMLElement & Record<string, any>;

/** A panel of links, as an app's `@snippet panel() { … }` would render it. */
function links(...names: string[]): () => Node {
    return () => {
        const box = document.createElement('div');
        for (const n of names) {
            const a = document.createElement('a');
            a.href = `#/${n.toLowerCase()}`;
            a.textContent = n;
            box.appendChild(a);
        }
        return box;
    };
}

async function mount(): Promise<Menu> {
    const menu = document.createElement('pdx-navigation-menu') as Menu;
    menu.setAttribute('label', 'Main');
    const entries: [string, (() => Node) | null, string?][] = [
        ['Products', links('Analytics', 'Billing')],
        ['Company', links('About', 'Careers')],
        ['Docs', null, '/docs'],
    ];
    for (const [label, panel, href] of entries) {
        const item = document.createElement('pdx-navigation-menu-item') as Menu;
        item.setAttribute('label', label);
        if (href) item.setAttribute('href', href);
        if (panel) item.panel = panel;
        menu.appendChild(item);
    }
    document.body.appendChild(menu);
    await settle();
    return menu;
}

const item = (menu: Element, label: string) =>
    [...menu.querySelectorAll('pdx-navigation-menu-item')].find((i) => i.getAttribute('label') === label) as Menu;
const trigger = (menu: Element, label: string) => item(menu, label).querySelector('[data-part="trigger"]') as HTMLButtonElement;
const content = (menu: Element, label: string) => item(menu, label).querySelector('[data-part="content"]') as HTMLElement;
const isOpen = (menu: Element, label: string) =>
    trigger(menu, label).getAttribute('aria-expanded') === 'true' && !content(menu, label).hidden;
const key = (target: Element, k: string) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const pointer = (target: Element, type: string, x = 0, y = 0) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y }));

describe('pdx-navigation-menu (#1701)', () => {
    beforeEach(() => cleanup());
    afterEach(() => { vi.useRealTimers(); setLocationSource(null); setNavigator(null); });

    it('respects cancelled link activations before handing the URL to the router', async () => {
        const navigate = vi.fn();
        setNavigator(navigate);
        const menu = await mount();
        const link = menu.querySelector<HTMLAnchorElement>('a[href="/docs"]')!;
        menu.addEventListener('click', event => event.preventDefault(), { once: true, capture: true });
        link.click();
        expect(navigate).not.toHaveBeenCalled();
        link.click();
        expect(navigate).toHaveBeenCalledExactlyOnceWith('/docs');
    });

    it('a trigger names its panel: aria-controls, aria-expanded, a hidden region until opened', async () => {
        const menu = await mount();
        const t = trigger(menu, 'Products');
        expect(t.tagName).toBe('BUTTON');
        expect(t.getAttribute('aria-expanded')).toBe('false');
        expect(t.getAttribute('aria-controls')).toBe(content(menu, 'Products').id);
        expect(content(menu, 'Products').hidden).toBe(true);
        expect(menu.querySelector('nav')!.getAttribute('aria-label')).toBe('Main');
    });

    it('a click opens a panel, writes the model, and a second item switches', async () => {
        const menu = await mount();
        const changes: string[] = [];
        menu.addEventListener('value-change', (e) => changes.push((e as CustomEvent).detail.value));
        trigger(menu, 'Products').click();
        await settle();
        expect(isOpen(menu, 'Products')).toBe(true);
        expect(menu.value).toBe('Products');
        trigger(menu, 'Company').click();
        await settle();
        expect(isOpen(menu, 'Company')).toBe(true);
        expect(isOpen(menu, 'Products')).toBe(false);
        expect(changes).toEqual(['Products', 'Company']);
    });

    it('a click on the open trigger closes it', async () => {
        const menu = await mount();
        trigger(menu, 'Products').click();
        await settle();
        trigger(menu, 'Products').click();
        await settle();
        expect(isOpen(menu, 'Products')).toBe(false);
        expect(menu.value).toBe('');
    });

    it('Escape inside a panel closes it and gives the focus back to its trigger', async () => {
        const menu = await mount();
        trigger(menu, 'Products').click();
        await settle();
        const first = content(menu, 'Products').querySelector('a')!;
        first.focus();
        key(first, 'Escape');
        await settle();
        expect(isOpen(menu, 'Products')).toBe(false);
        expect(document.activeElement).toBe(trigger(menu, 'Products'));
    });

    it('Down, Enter and Space open a panel and move into it', async () => {
        const menu = await mount();
        for (const k of ['ArrowDown', 'Enter', ' ']) {
            const t = trigger(menu, 'Company');
            t.focus();
            key(t, k);
            await settle();
            expect(isOpen(menu, 'Company')).toBe(true);
            expect(document.activeElement).toBe(content(menu, 'Company').querySelector('a'));
            key(document.activeElement!, 'Escape');
            await settle();
        }
    });

    it('Left and Right move between the items of the bar, and wrap', async () => {
        const menu = await mount();
        const docs = item(menu, 'Docs').querySelector('a')!;
        trigger(menu, 'Products').focus();
        key(trigger(menu, 'Products'), 'ArrowRight');
        expect(document.activeElement).toBe(trigger(menu, 'Company'));
        key(trigger(menu, 'Company'), 'ArrowRight');
        expect(document.activeElement).toBe(docs);
        key(docs, 'ArrowRight');
        expect(document.activeElement).toBe(trigger(menu, 'Products'));
        key(trigger(menu, 'Products'), 'ArrowLeft');
        expect(document.activeElement).toBe(docs);
    });

    it('hover opens after the open delay and closes after the close delay', async () => {
        const menu = await mount();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover');
        vi.advanceTimersByTime(149);
        expect(menu.value).toBe('');
        vi.advanceTimersByTime(1);
        expect(menu.value).toBe('Products');
        pointer(trigger(menu, 'Products'), 'pointerout');
        vi.advanceTimersByTime(299);
        expect(menu.value).toBe('Products');
        vi.advanceTimersByTime(1);
        expect(menu.value).toBe('');
    });

    it('a pointer that leaves before the open delay opens nothing', async () => {
        const menu = await mount();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover');
        vi.advanceTimersByTime(100);
        pointer(trigger(menu, 'Products'), 'pointerout');
        vi.advanceTimersByTime(500);
        expect(menu.value).toBe('');
    });

    it('once a panel is open, hovering another item switches at once, and the panel keeps it open', async () => {
        const menu = await mount();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover');
        vi.advanceTimersByTime(150);
        pointer(trigger(menu, 'Products'), 'pointerout');
        pointer(trigger(menu, 'Company'), 'pointerover');
        expect(menu.value).toBe('Company');
        pointer(trigger(menu, 'Company'), 'pointerout');
        pointer(content(menu, 'Company'), 'pointerover');
        vi.advanceTimersByTime(1000);
        expect(menu.value).toBe('Company');
    });

    it('inside the safe triangle toward the open panel, a crossed item waits before switching', async () => {
        const menu = await mount();
        const panel = content(menu, 'Products');
        panel.getBoundingClientRect = () => ({ left: 0, right: 400, top: 40, bottom: 240, width: 400, height: 200, x: 0, y: 40, toJSON: () => ({}) });
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover', 40, 20);
        vi.advanceTimersByTime(150);
        // It leaves Products at (60, 30), heading down-right for the panel, and crosses Company at (90, 36).
        pointer(trigger(menu, 'Products'), 'pointerout', 60, 30);
        pointer(trigger(menu, 'Company'), 'pointerover', 90, 36);
        expect(menu.value).toBe('Products');
        // It reaches the panel: Company never opens.
        pointer(trigger(menu, 'Company'), 'pointerout', 92, 39);
        pointer(panel, 'pointerover', 95, 45);
        vi.advanceTimersByTime(1000);
        expect(menu.value).toBe('Products');
        // Out of the triangle, straight along the bar: Company opens at once.
        pointer(panel, 'pointerout', 95, 38);
        pointer(trigger(menu, 'Company'), 'pointerover', 150, 10);
        expect(menu.value).toBe('Company');
    });

    it('leaving the trigger straight into the next one, at the same point, switches at once', async () => {
        const menu = await mount();
        const panel = content(menu, 'Products');
        panel.getBoundingClientRect = () => ({ left: 0, right: 400, top: 40, bottom: 240, width: 400, height: 200, x: 0, y: 40, toJSON: () => ({}) });
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover', 40, 20);
        vi.advanceTimersByTime(150);
        pointer(trigger(menu, 'Products'), 'pointerout', 82, 20);
        pointer(trigger(menu, 'Company'), 'pointerover', 82, 20);
        expect(menu.value).toBe('Company');
    });

    it('a pointer that stops on a crossed item switches after the open delay', async () => {
        const menu = await mount();
        const panel = content(menu, 'Products');
        panel.getBoundingClientRect = () => ({ left: 0, right: 400, top: 40, bottom: 240, width: 400, height: 200, x: 0, y: 40, toJSON: () => ({}) });
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        pointer(trigger(menu, 'Products'), 'pointerover', 40, 20);
        vi.advanceTimersByTime(150);
        pointer(trigger(menu, 'Products'), 'pointerout', 60, 30);
        pointer(trigger(menu, 'Company'), 'pointerover', 90, 36);
        vi.advanceTimersByTime(150);
        expect(menu.value).toBe('Company');
    });

    it('a click outside closes, and so does the focus leaving the menu', async () => {
        const menu = await mount();
        const outside = document.createElement('button');
        document.body.appendChild(outside);
        trigger(menu, 'Products').click();
        await settle();
        outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await settle();
        expect(menu.value).toBe('');
        trigger(menu, 'Products').click();
        await settle();
        const first = content(menu, 'Products').querySelector('a')!;
        first.focus();
        outside.focus();
        await settle();
        expect(menu.value).toBe('');
    });

    it('setting the model opens that item; a link in a panel closes the menu when followed', async () => {
        const menu = await mount();
        menu.value = 'Company';
        await settle();
        expect(isOpen(menu, 'Company')).toBe(true);
        content(menu, 'Company').querySelector('a')!.click();
        await settle();
        expect(menu.value).toBe('');
    });

    it('an item without a panel is a link, aria-current="page" on the page in front of you', async () => {
        setLocationSource(() => '/docs');
        const menu = await mount();
        const docs = item(menu, 'Docs');
        const a = docs.querySelector('[data-part="link"]') as HTMLAnchorElement;
        expect(a.tagName).toBe('A');
        expect(a.getAttribute('href')).toBe('/docs');
        expect(a.getAttribute('aria-current')).toBe('page');
        expect(docs.querySelector('[data-part="trigger"]')).toBeNull();
        expect(trigger(menu, 'Products').getAttribute('aria-current')).toBeNull();
    });

    it('a link to a fragment of this page is not the current page', async () => {
        setLocationSource(() => location.pathname);
        const menu = document.createElement('pdx-navigation-menu') as Menu;
        const item = document.createElement('pdx-navigation-menu-item');
        item.setAttribute('label', 'Pricing');
        item.setAttribute('href', '#pricing');
        menu.appendChild(item);
        document.body.appendChild(menu);
        await settle();
        expect(item.querySelector('[data-part="link"]')!.getAttribute('aria-current')).toBeNull();
    });

    it('the bar is a list of the items', async () => {
        const menu = await mount();
        const list = menu.querySelector('[data-part="list"]')!;
        expect(list.getAttribute('role')).toBe('list');
        expect([...menu.querySelectorAll('pdx-navigation-menu-item')].every((i) => i.getAttribute('role') === 'listitem')).toBe(true);
    });
});

describe('inSafeTriangle', () => {
    const panel = { left: 0, right: 400, top: 40 };
    it('holds a point between the apex and the panel', () => {
        expect(inSafeTriangle({ x: 60, y: 30 }, { x: 90, y: 36 }, panel)).toBe(true);
    });
    it('does not hold a point beside it or above the apex', () => {
        expect(inSafeTriangle({ x: 60, y: 30 }, { x: 150, y: 10 }, panel)).toBe(false);
        expect(inSafeTriangle({ x: 60, y: 30 }, { x: 500, y: 39 }, panel)).toBe(false);
    });
    it('does not hold the apex itself: a pointer that left the trigger into the next item has not moved yet', () => {
        expect(inSafeTriangle({ x: 60, y: 30 }, { x: 60, y: 30 }, panel)).toBe(false);
    });
    it('holds nothing when the apex is on the panel edge', () => {
        expect(inSafeTriangle({ x: 60, y: 40 }, { x: 60, y: 40 }, panel)).toBe(false);
    });
});
