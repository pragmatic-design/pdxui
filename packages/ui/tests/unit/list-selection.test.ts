// pdx-list selects its items when `selection` is set (#1705): a listbox of options, a `selected` model of
// ids, and a click, Space, Shift and Ctrl+A choosing them.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/list/pdx-list.pdx';

type List = HTMLElement & { selected: unknown[]; selection: string };

const people = [
    { id: 'a', name: 'Ada' },
    { id: 'b', name: 'Bob' },
    { id: 'c', name: 'Cy' },
    { id: 'd', name: 'Dee' },
    { id: 'e', name: 'Eve' },
];

const options = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[role="option"]'));
const option = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-list-id="${id}"]`)!;
const selectedIds = (el: HTMLElement) => options(el).filter(o => o.getAttribute('aria-selected') === 'true').map(o => o.getAttribute('data-list-id'));

function click(target: HTMLElement, init: MouseEventInit = {}): void {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
}
function key(target: HTMLElement, k: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(e);
    return e;
}

/**
 * The clicks and keys are a chunk the list imports once `selection` is set. Importing the same module
 * waits for the one the list started, whose `then` was registered first; the tick runs it.
 */
async function controllerLoaded(): Promise<void> {
    await import('../../src/list/list-selection');
    await tick();
}

async function mount(props: Record<string, unknown>): Promise<{ el: List; changes: unknown[][] }> {
    const el = document.createElement('pdx-list') as List;
    Object.assign(el, { items: people, ...props });
    const changes: unknown[][] = [];
    el.addEventListener('selected-change', (e) => changes.push((e as CustomEvent<{ value: unknown[] }>).detail.value));
    document.body.appendChild(el);
    await vi.waitFor(() => expect(el.querySelectorAll('[data-part="item"]').length).toBe(people.length), { timeout: 5000 });
    await controllerLoaded();
    return { el, changes };
}

describe('pdx-list selection: the listbox', () => {
    beforeEach(cleanup);

    it('`multiple` makes the list a multi-select listbox of options, each with its box', async () => {
        const { el } = await mount({ selection: 'multiple' });
        const list = el.querySelector('[data-part="list"]')!;
        expect(list.getAttribute('role')).toBe('listbox');
        expect(list.getAttribute('aria-multiselectable')).toBe('true');
        expect(options(el)).toHaveLength(5);
        expect(options(el).every(o => o.getAttribute('aria-selected') === 'false')).toBe(true);
        const box = option(el, 'a').querySelector('[data-part="check"]');
        expect(box?.getAttribute('aria-hidden')).toBe('true');
    });

    it('`single` is a listbox without aria-multiselectable, and no boxes', async () => {
        const { el } = await mount({ selection: 'single' });
        const list = el.querySelector('[data-part="list"]')!;
        expect(list.getAttribute('role')).toBe('listbox');
        expect(list.hasAttribute('aria-multiselectable')).toBe(false);
        expect(el.querySelector('[data-part="check"]')).toBeNull();
    });

    it('without `selection` the list stays a list of items', async () => {
        const { el } = await mount({});
        expect(el.querySelector('[data-part="list"]')!.getAttribute('role')).toBe('list');
        expect(options(el)).toHaveLength(0);
        expect(el.querySelector('[role="listitem"]')!.hasAttribute('aria-selected')).toBe(false);
    });
});

describe('pdx-list selection: multiple', () => {
    beforeEach(cleanup);

    it('a click toggles an option, and selected-change says the ids', async () => {
        const { el, changes } = await mount({ selection: 'multiple' });
        click(option(el, 'b'));
        click(option(el, 'd'));
        await tick();
        expect(el.selected).toEqual(['b', 'd']);
        expect(changes).toEqual([['b'], ['b', 'd']]);
        expect(selectedIds(el)).toEqual(['b', 'd']);
        click(option(el, 'b'));
        await tick();
        expect(el.selected).toEqual(['d']);
        expect(selectedIds(el)).toEqual(['d']);
    });

    it('Space on the focused option toggles it, and does not scroll', async () => {
        const { el } = await mount({ selection: 'multiple' });
        const e = key(option(el, 'c'), ' ');
        await tick();
        expect(e.defaultPrevented).toBe(true);
        expect(el.selected).toEqual(['c']);
        key(option(el, 'c'), ' ');
        await tick();
        expect(el.selected).toEqual([]);
    });

    it('Shift+click selects the range from the last option chosen', async () => {
        const { el } = await mount({ selection: 'multiple' });
        click(option(el, 'b'));
        click(option(el, 'e'), { shiftKey: true });
        await tick();
        expect(el.selected).toEqual(['b', 'c', 'd', 'e']);
        expect(selectedIds(el)).toEqual(['b', 'c', 'd', 'e']);
    });

    it('Shift+Space extends the range the same way', async () => {
        const { el } = await mount({ selection: 'multiple' });
        key(option(el, 'd'), ' ');
        key(option(el, 'a'), ' ', { shiftKey: true });
        await tick();
        expect(el.selected).toEqual(['a', 'b', 'c', 'd']);
    });

    it('Ctrl+A selects every option', async () => {
        const { el } = await mount({ selection: 'multiple' });
        const e = key(option(el, 'a'), 'a', { ctrlKey: true });
        await tick();
        expect(e.defaultPrevented).toBe(true);
        expect(el.selected).toEqual(['a', 'b', 'c', 'd', 'e']);
    });

    it('a `selected` the application writes is drawn, and the next click starts from it', async () => {
        const { el } = await mount({ selection: 'multiple' });
        el.selected = ['a', 'c'];
        await tick();
        expect(selectedIds(el)).toEqual(['a', 'c']);
        click(option(el, 'e'));
        await tick();
        expect(el.selected).toEqual(['a', 'c', 'e']);
    });

    it('the arrows move the focus between the options, one of them in the tab order', async () => {
        const { el } = await mount({ selection: 'multiple' });
        await vi.waitFor(() => expect(options(el).filter(o => o.getAttribute('tabindex') === '0')).toHaveLength(1));
        const first = option(el, 'a');
        first.focus();
        key(first, 'ArrowDown');
        expect(document.activeElement).toBe(option(el, 'b'));
        expect(option(el, 'b').getAttribute('tabindex')).toBe('0');
        expect(first.getAttribute('tabindex')).toBe('-1');
    });
});

describe('pdx-list selection: single', () => {
    beforeEach(cleanup);

    it('a click selects one option and replaces the last', async () => {
        const { el, changes } = await mount({ selection: 'single' });
        click(option(el, 'b'));
        click(option(el, 'd'));
        await tick();
        expect(el.selected).toEqual(['d']);
        expect(changes).toEqual([['b'], ['d']]);
        expect(selectedIds(el)).toEqual(['d']);
    });

    it('Shift+click is a plain click: a single selection has no range', async () => {
        const { el } = await mount({ selection: 'single' });
        click(option(el, 'b'));
        click(option(el, 'e'), { shiftKey: true });
        await tick();
        expect(el.selected).toEqual(['e']);
    });

    it('Space selects; Enter, in a clickable list, activates without selecting', async () => {
        const { el } = await mount({ selection: 'single', clickable: true });
        let clicked = 0;
        el.addEventListener('pdx-click', () => { clicked++; });
        key(option(el, 'c'), ' ');
        await tick();
        expect(el.selected).toEqual(['c']);
        expect(clicked).toBe(0);
        key(option(el, 'a'), 'Enter');
        await tick();
        expect(clicked).toBe(1);
        expect(el.selected).toEqual(['c']);
    });
});

describe('pdx-list selection: virtual', () => {
    // happy-dom lays nothing out: the list's box and its rows are given the sizes the virtualizer reads.
    beforeEach(() => {
        cleanup();
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
            configurable: true,
            get(this: HTMLElement) { return this.getAttribute('data-part') === 'list' ? 400 : 0; },
        });
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
            configurable: true,
            get(this: HTMLElement) { return this.getAttribute('data-part') === 'item' ? 40 : 0; },
        });
    });
    afterEach(() => {
        delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
        delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    });

    it('the options of the window are selected by click, and keep it when they render again', async () => {
        const { el } = await mount({ selection: 'multiple', virtual: true, itemHeight: 40 });
        expect(el.querySelector('[data-part="list"]')!.getAttribute('role')).toBe('listbox');
        click(option(el, 'b'));
        await tick();
        expect(el.selected).toEqual(['b']);
        expect(option(el, 'b').getAttribute('aria-selected')).toBe('true');
    });
});
