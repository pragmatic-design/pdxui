// pdx-tabs' editing and overflow features (#1702): the "+" button, reordering from the keyboard,
// and the "More tabs" menu for the tabs a narrow strip cannot hold. Geometry is happy-dom's zero,
// so the menu case gives the tabs and the strip their sizes; the browser half is certified.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick, whenUpgraded } from './helpers';
import { menuSplit, reorderStep, placeDropped } from '../../src/tabs/tabs-edit';
import '../../src/tabs/pdx-tabs.pdx';

type Tabs = HTMLElement & { select(v: string): void };

function createTabs(attrs: Record<string, string> = {}, values = ['one', 'two', 'three'], beforeMount?: (el: Tabs) => void): Tabs {
    const el = document.createElement('pdx-tabs') as Tabs;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    const label = (v: string) => v[0].toUpperCase() + v.slice(1);
    el.innerHTML = `
        <div class="pdx-tabs" role="tablist">
            ${values.map(v => `<button class="pdx-tab" data-tab="${v}">${label(v)}</button>`).join('')}
        </div>
        ${values.map(v => `<div data-tab-panel="${v}">Panel ${label(v)}</div>`).join('')}
    `;
    beforeMount?.(el);
    document.body.appendChild(el);
    return el;
}

/**
 * The editing controller is a chunk pdx-tabs imports once `addable`, `reorderable` or `overflow="menu"`
 * is set (#1702), so how long it takes is the module graph's: under CI's load it outlasted a fixed
 * 50 ms (#1798). Importing the same module waits for the one the component started, whose `then` was
 * registered first; the tick runs what that `then` chains.
 */
async function controllerLoaded(): Promise<void> {
    await import('../../src/tabs/tabs-editing');
    await tick();
}

function tabValues(el: HTMLElement): string[] {
    return Array.from(el.querySelectorAll('[data-tab]')).map(t => t.getAttribute('data-tab') ?? '');
}

function key(target: Element, k: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(e);
    return e;
}

/** Gives an element a fixed layout box: happy-dom lays nothing out. */
function sized(node: Element, width: number): void {
    Object.defineProperty(node, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ width, height: 40, top: 0, left: 0, right: width, bottom: 40, x: 0, y: 0, toJSON() {} }),
    });
    Object.defineProperty(node, 'offsetWidth', { configurable: true, get: () => width });
}

describe('pdx-tabs: add', () => {
    beforeEach(cleanup);

    it('`addable` puts a named "+" button after the strip, and its press emits pdx-add', async () => {
        const el = createTabs({ addable: '' });
        await controllerLoaded();
        const add = el.querySelector<HTMLButtonElement>('[data-part="add"]');
        expect(add?.tagName).toBe('BUTTON');
        expect(add?.getAttribute('aria-label')).toBe('Add tab');
        // Not inside the tablist: a tablist owns tabs and nothing else.
        expect(add?.closest('[role="tablist"]')).toBeNull();
        let added = 0;
        el.addEventListener('pdx-add', () => { added++; });
        add?.click();
        expect(added).toBe(1);
    });

    it('without `addable` there is no add button', async () => {
        const el = createTabs();
        await tick(50);
        expect(el.querySelector('[data-part="add"]')).toBeNull();
    });

    it('a tab the app adds after mount is wired as a tab, with its panel', async () => {
        const el = createTabs({ addable: '' });
        await controllerLoaded();
        const tab = document.createElement('button');
        tab.className = 'pdx-tab';
        tab.setAttribute('data-tab', 'four');
        tab.textContent = 'Four';
        el.querySelector('[role="tablist"]')!.appendChild(tab);
        const panel = document.createElement('div');
        panel.setAttribute('data-tab-panel', 'four');
        el.appendChild(panel);
        await tick(20);
        expect(tab.getAttribute('role')).toBe('tab');
        expect(tab.getAttribute('aria-selected')).toBe('false');
        expect(tab.getAttribute('aria-controls')).toBe(panel.id);
        expect(panel.getAttribute('role')).toBe('tabpanel');
        el.select('four');
        await tick();
        expect(tab.getAttribute('aria-selected')).toBe('true');
    });
});

describe('pdx-tabs: reorder', () => {
    beforeEach(cleanup);

    it('Ctrl+Shift+Right moves the focused tab one place on, emits pdx-reorder and keeps the focus', async () => {
        const el = createTabs({ reorderable: '' });
        await controllerLoaded();
        const one = el.querySelector<HTMLElement>('[data-tab="one"]')!;
        one.focus();
        const events: Array<{ from: number; to: number; value: string }> = [];
        el.addEventListener('pdx-reorder', (e) => events.push((e as CustomEvent).detail));
        const e = key(one, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        expect(e.defaultPrevented).toBe(true);
        expect(events).toEqual([{ from: 0, to: 1, value: 'one' }]);
        expect(tabValues(el)).toEqual(['two', 'one', 'three']);
        expect(document.activeElement).toBe(one);
        // The move did not also move the focus to the next tab, as a bare arrow would.
        expect(one.getAttribute('aria-selected')).toBe('true');
    });

    it('keeps the focus on the tab when the application moves it again in answer to pdx-reorder', async () => {
        const el = createTabs({ reorderable: '' });
        await controllerLoaded();
        const one = el.querySelector<HTMLElement>('[data-tab="one"]')!;
        one.focus();
        // What a keyed @for does when the app writes the new order: it moves the node itself, after
        // the event, and a moved node loses the focus.
        el.addEventListener('pdx-reorder', () => {
            queueMicrotask(() => { one.parentElement!.insertBefore(one, one.nextElementSibling); });
        });
        key(one, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        await tick();
        expect(document.activeElement).toBe(one);
    });

    it('announces the new position in a live region', async () => {
        const el = createTabs({ reorderable: '' });
        await controllerLoaded();
        const one = el.querySelector<HTMLElement>('[data-tab="one"]')!;
        one.focus();
        key(one, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        key(one, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        const live = el.querySelector('[aria-live]');
        expect(live?.textContent).toBe('One, position 3 of 3.');
        expect(tabValues(el)).toEqual(['two', 'three', 'one']);
    });

    it('Ctrl+Shift+Left on the first tab, and past the last, moves nothing', async () => {
        const el = createTabs({ reorderable: '' });
        await controllerLoaded();
        const events: unknown[] = [];
        el.addEventListener('pdx-reorder', (e) => events.push((e as CustomEvent).detail));
        key(el.querySelector('[data-tab="one"]')!, 'ArrowLeft', { ctrlKey: true, shiftKey: true });
        key(el.querySelector('[data-tab="three"]')!, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        expect(events).toEqual([]);
        expect(tabValues(el)).toEqual(['one', 'two', 'three']);
    });

    it('without `reorderable` Ctrl+Shift+Right does not move a tab', async () => {
        const el = createTabs();
        await tick(50);
        key(el.querySelector('[data-tab="one"]')!, 'ArrowRight', { ctrlKey: true, shiftKey: true });
        expect(tabValues(el)).toEqual(['one', 'two', 'three']);
    });
});

describe('pdx-tabs: overflow="menu"', () => {
    beforeEach(cleanup);

    function narrow(el: Tabs, stripWidth: number): void {
        for (const t of el.querySelectorAll('[data-tab]')) sized(t, 100);
        const strip = el.querySelector('[role="tablist"]')!;
        Object.defineProperty(strip, 'clientWidth', { configurable: true, get: () => stripWidth });
    }

    it('with a narrow strip, the last tabs move into the menu and the active one stays out of it', async () => {
        const values = ['one', 'two', 'three', 'four', 'five'];
        const el = createTabs({ overflow: 'menu', value: 'five' }, values, (t) => narrow(t, 250));
        await controllerLoaded();
        const inMenu = values.filter(v => el.querySelector(`[data-tab="${v}"]`)!.hasAttribute('data-tab-overflow'));
        // 250px holds two tabs of 100: the active one, set aside first, and the first.
        expect(inMenu).toEqual(['two', 'three', 'four']);
        const more = el.querySelector<HTMLElement & { items: Array<{ key: string; label: string }> }>('pdx-dropdown-menu[data-part="more"]');
        await whenUpgraded(more);
        expect(more?.hidden).toBe(false);
        expect(more?.items.map(i => i.key)).toEqual(['two', 'three', 'four']);
        expect(more?.items.map(i => i.label)).toEqual(['Two', 'Three', 'Four']);
        const trigger = more?.querySelector('button');
        expect(trigger?.getAttribute('aria-label')).toBe('More tabs');
        expect(more?.closest('[role="tablist"]')).toBeNull();
    });

    it('choosing a tab from the menu activates it and brings it into the strip', async () => {
        const values = ['one', 'two', 'three', 'four'];
        const el = createTabs({ overflow: 'menu' }, values, (t) => narrow(t, 250));
        await controllerLoaded();
        expect(el.querySelector('[data-tab="four"]')!.hasAttribute('data-tab-overflow')).toBe(true);
        const more = el.querySelector('pdx-dropdown-menu[data-part="more"]')!;
        await whenUpgraded(more);
        more.dispatchEvent(new CustomEvent('pdx-select', { detail: { key: 'four', item: { key: 'four', label: 'Four' } } }));
        await tick();
        const four = el.querySelector('[data-tab="four"]')!;
        expect(four.getAttribute('aria-selected')).toBe('true');
        expect(four.hasAttribute('data-tab-overflow')).toBe(false);
    });

    it('a strip wide enough for every tab keeps them all, and the menu is hidden', async () => {
        const el = createTabs({ overflow: 'menu' }, ['one', 'two', 'three'], (t) => narrow(t, 400));
        await controllerLoaded();
        expect(el.querySelectorAll('[data-tab-overflow]').length).toBe(0);
        expect(el.querySelector<HTMLElement>('pdx-dropdown-menu[data-part="more"]')?.hidden).toBe(true);
    });

    it('the default `overflow` scrolls, and builds no menu', async () => {
        const el = createTabs({}, ['one', 'two', 'three', 'four'], (t) => narrow(t, 250));
        await tick(50);
        expect(el.querySelector('pdx-dropdown-menu')).toBeNull();
        expect(el.querySelectorAll('[data-tab-overflow]').length).toBe(0);
    });
});

describe('menuSplit', () => {
    it('keeps everything when it fits', () => {
        expect([...menuSplit([100, 100], 4, 204, 0)]).toEqual([]);
    });
    it('keeps the first tabs in order, then sends the rest', () => {
        expect([...menuSplit([100, 100, 100, 100], 0, 250, 0)]).toEqual([2, 3]);
    });
    it('sets the active tab aside first', () => {
        expect([...menuSplit([100, 100, 100, 100], 0, 250, 3)]).toEqual([1, 2]);
    });
    it('counts the gap between kept tabs', () => {
        expect([...menuSplit([100, 100, 100], 10, 209, 0)]).toEqual([1, 2]);
    });
    it('does not bring back a narrow tab after one that did not fit', () => {
        expect([...menuSplit([100, 200, 20], 0, 150, 0)]).toEqual([1, 2]);
    });
});

describe('reorderStep', () => {
    const k = (key: string, extra: Partial<KeyboardEvent> = {}) => ({ key, ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, ...extra });
    it('reads the strip\'s own arrows', () => {
        expect(reorderStep(k('ArrowRight'), false, false)).toBe(1);
        expect(reorderStep(k('ArrowLeft'), false, false)).toBe(-1);
        expect(reorderStep(k('ArrowDown'), false, false)).toBe(0);
        expect(reorderStep(k('ArrowDown'), true, false)).toBe(1);
        expect(reorderStep(k('ArrowUp'), true, false)).toBe(-1);
    });
    it('mirrors Left and Right right to left', () => {
        expect(reorderStep(k('ArrowRight'), false, true)).toBe(-1);
    });
    it('needs both Ctrl (or Cmd) and Shift', () => {
        expect(reorderStep(k('ArrowRight', { shiftKey: false }), false, false)).toBe(0);
        expect(reorderStep(k('ArrowRight', { ctrlKey: false }), false, false)).toBe(0);
        expect(reorderStep(k('ArrowRight', { ctrlKey: false, metaKey: true }), false, false)).toBe(1);
    });
});

describe('placeDropped', () => {
    // a, b and c on the strip; h1 and h2, between b and c in the order, are in the menu.
    function strip() {
        const list = document.createElement('div');
        for (const id of ['a', 'b', 'h1', 'h2', 'c']) {
            const t = document.createElement('button');
            t.id = id;
            list.appendChild(t);
        }
        const at = (id: string) => list.querySelector<HTMLElement>('#' + id)!;
        return { order: () => [...list.children].map(n => n.id), at, shown: [at('a'), at('b'), at('c')] };
    }
    it('puts a tab dragged forward right after the strip tab it passed, not after the hidden ones', () => {
        const s = strip();
        placeDropped(s.at('a'), s.shown, 1);
        expect(s.order()).toEqual(['b', 'a', 'h1', 'h2', 'c']);
    });
    it('puts a tab dragged back right before the strip tab it landed in front of', () => {
        const s = strip();
        placeDropped(s.at('c'), s.shown, 1);
        expect(s.order()).toEqual(['a', 'c', 'b', 'h1', 'h2']);
    });
    it('leaves a tab dropped where it was', () => {
        const s = strip();
        placeDropped(s.at('b'), s.shown, 1);
        expect(s.order()).toEqual(['a', 'b', 'h1', 'h2', 'c']);
    });
});
