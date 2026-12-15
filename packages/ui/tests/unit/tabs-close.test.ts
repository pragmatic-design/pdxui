// Closable tabs (#1931). The close mark sat inside the tab as role="button" with a tabindex: an
// interactive control nested in another, which axe reports as nested-interactive, and whose name ran
// into the tab's ("app.pdx Close"). A named close button cannot sit beside the tab either: a tablist
// owns tabs and nothing else (aria-required-children). As the APG tabs pattern has it, the mark is a
// target for the pointer, hidden from the tree, and the keyboard closes a tab with Delete or from the
// tab's context menu, where a screen reader finds "Close" by name.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/tabs/pdx-tabs.pdx';

/** The context menu opens from a lazily loaded module: wait for it. */
async function menuOpen(): Promise<HTMLElement> {
    for (let i = 0; i < 40; i++) {
        const menu = document.querySelector<HTMLElement>('[role="menu"]');
        if (menu) return menu;
        await tick(10);
    }
    throw new Error('no menu opened');
}

describe('pdx-tabs closable tabs (#1931)', () => {
    beforeEach(cleanup);

    async function mount(value = 'b'): Promise<{ el: HTMLElement; closed: string[] }> {
        const el = document.createElement('pdx-tabs');
        el.setAttribute('value', value);
        el.innerHTML = `
            <div role="tablist">
                <button data-tab="a">index.ts <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span></button>
                <button data-tab="b">app.pdx <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span></button>
                <button data-tab="c">README.md</button>
                <button data-tab="d">styles.css <span data-tab-close>&times;</span></button>
            </div>
            <div data-tab-panel="a">A</div>
            <div data-tab-panel="b">B</div>
            <div data-tab-panel="c">C</div>
            <div data-tab-panel="d">D</div>`;
        const closed: string[] = [];
        el.addEventListener('pdx-close', (e) => closed.push((e as CustomEvent<{ value: string }>).detail.value));
        document.body.appendChild(el);
        await tick(50);
        return { el, closed };
    }
    const tab = (el: HTMLElement, v: string) => el.querySelector<HTMLElement>(`[data-tab="${v}"]`);
    const values = (el: HTMLElement) => Array.from(el.querySelectorAll('[data-tab]')).map(t => t.getAttribute('data-tab'));
    const key = (target: HTMLElement, k: string, init: KeyboardEventInit = {}) =>
        target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

    it('makes the close mark a hidden pointer target, not a control inside the tab', async () => {
        const { el } = await mount();
        for (const mark of el.querySelectorAll('[data-tab-close]')) {
            expect(mark.getAttribute('aria-hidden')).toBe('true');
            expect(mark.hasAttribute('role')).toBe(false);
            expect(mark.hasAttribute('tabindex')).toBe(false);
            expect(mark.hasAttribute('aria-label')).toBe(false);
        }
    });

    it('a closable tab says Delete closes it and that it has a menu; one without a mark says neither', async () => {
        const { el } = await mount();
        expect(tab(el, 'b')!.getAttribute('aria-keyshortcuts')).toContain('Delete');
        expect(tab(el, 'b')!.getAttribute('aria-haspopup')).toBe('menu');
        expect(tab(el, 'c')!.hasAttribute('aria-keyshortcuts')).toBe(false);
        expect(tab(el, 'c')!.hasAttribute('aria-haspopup')).toBe(false);
    });

    it('a click on the mark still closes its tab and its panel', async () => {
        const { el, closed } = await mount();
        tab(el, 'a')!.querySelector<HTMLElement>('[data-tab-close]')!.click();
        await tick();
        expect(values(el)).toEqual(['b', 'c', 'd']);
        expect(el.querySelector('[data-tab-panel="a"]')).toBeNull();
        expect(closed).toEqual(['a']);
    });

    it('Delete on a focused tab closes it and moves the focus to the next tab', async () => {
        const { el, closed } = await mount('b');
        tab(el, 'b')!.focus();
        key(tab(el, 'b')!, 'Delete');
        await tick();
        expect(values(el)).toEqual(['a', 'c', 'd']);
        expect(closed).toEqual(['b']);
        expect(document.activeElement).toBe(tab(el, 'c'));
        expect(tab(el, 'c')!.getAttribute('aria-selected')).toBe('true');
    });

    it('Delete on the last tab moves the focus to the one before it', async () => {
        const { el, closed } = await mount('d');
        tab(el, 'd')!.focus();
        key(tab(el, 'd')!, 'Delete');
        await tick();
        expect(closed).toEqual(['d']);
        expect(document.activeElement).toBe(tab(el, 'c'));
    });

    it('Delete on a tab that cannot be closed does nothing', async () => {
        const { el, closed } = await mount('c');
        tab(el, 'c')!.focus();
        key(tab(el, 'c')!, 'Delete');
        await tick();
        expect(values(el)).toEqual(['a', 'b', 'c', 'd']);
        expect(closed).toEqual([]);
    });

    it('Shift+F10 opens a menu named after the tab, with Close, Close other tabs and Close tabs after this one', async () => {
        const { el } = await mount('b');
        tab(el, 'b')!.focus();
        key(tab(el, 'b')!, 'F10', { shiftKey: true });
        const menu = await menuOpen();
        expect(menu.getAttribute('aria-label')).toBe('app.pdx');
        const items = Array.from(menu.querySelectorAll('[role="menuitem"]')).map(i => i.textContent);
        expect(items).toEqual(['Close', 'Close other tabs', 'Close tabs after this one']);
        expect(tab(el, 'b')!.getAttribute('aria-expanded')).toBe('true');
    });

    it('"Close other tabs" closes every other tab that can be closed, and keeps the rest', async () => {
        const { el, closed } = await mount('b');
        tab(el, 'b')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        const menu = await menuOpen();
        (menu.querySelectorAll<HTMLElement>('[role="menuitem"]')[1]).click();
        await tick();
        expect(values(el)).toEqual(['b', 'c']);
        expect(closed).toEqual(['a', 'd']);
    });

    it('"Close tabs after this one" closes the closable tabs after it, and "Close" closes the tab itself', async () => {
        const { el, closed } = await mount('a');
        tab(el, 'a')!.focus();
        key(tab(el, 'a')!, 'ContextMenu');
        let menu = await menuOpen();
        (menu.querySelectorAll<HTMLElement>('[role="menuitem"]')[2]).click();
        await tick();
        expect(values(el)).toEqual(['a', 'c']);
        expect(closed).toEqual(['b', 'd']);

        tab(el, 'a')!.focus();
        key(tab(el, 'a')!, 'F10', { shiftKey: true });
        menu = await menuOpen();
        (menu.querySelectorAll<HTMLElement>('[role="menuitem"]')[0]).click();
        await tick();
        expect(values(el)).toEqual(['c']);
        expect(document.activeElement).toBe(tab(el, 'c'));
    });

    it('a closable tab the application adds later is wired the same way', async () => {
        const { el } = await mount();
        const added = document.createElement('button');
        added.setAttribute('data-tab', 'e');
        added.innerHTML = 'new.ts <span data-tab-close role="button" tabindex="0">&times;</span>';
        el.querySelector('[role="tablist"]')!.appendChild(added);
        await tick(20);
        const mark = added.querySelector('[data-tab-close]')!;
        expect(mark.getAttribute('aria-hidden')).toBe('true');
        expect(mark.hasAttribute('tabindex')).toBe(false);
        expect(added.getAttribute('aria-keyshortcuts')).toContain('Delete');
    });
});
