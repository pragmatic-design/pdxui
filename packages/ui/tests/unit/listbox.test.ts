// pdx-listbox (#1673): an inline, form-associated list to pick one or several options from.
// Click and keyboard select, type-ahead finds, a form gets the value, value-change fires once per
// change; groups, a filter and disabled options.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/listbox/pdx-listbox.pdx';

// happy-dom has no ElementInternals: capture what the component hands setFormValue.
if (!(HTMLElement.prototype as unknown as { attachInternals?: unknown }).attachInternals) {
    (HTMLElement.prototype as unknown as { attachInternals: () => unknown }).attachInternals = function (this: HTMLElement) {
        const host = this;
        return {
            setFormValue(v: unknown) { (host as unknown as { __formValue: unknown }).__formValue = v; },
            setValidity() {},
            checkValidity() { return true; },
            reportValidity() { return true; },
            get form() { return null; },
        };
    };
}

/** What a form would submit for the element, as a list of values. */
function submitted(el: HTMLElement, name: string): string[] {
    const v = (el as unknown as { __formValue: unknown }).__formValue;
    if (v == null) return [];
    if (typeof v === 'string') return [v];
    if (v instanceof FormData) return v.getAll(name).map(String);
    return [];
}

type Box = HTMLElement & Record<string, any>;

const PEOPLE = [
    { id: 'a', name: 'Ada', team: 'Core' },
    { id: 'g', name: 'Grace', team: 'Core' },
    { id: 'k', name: 'Katherine', team: 'Data' },
    { id: 'm', name: 'Margaret', team: 'Data', off: true },
];

async function mount(props: Record<string, unknown>): Promise<Box> {
    const el = document.createElement('pdx-listbox') as Box;
    el.label = 'People';
    for (const [k, v] of Object.entries(props)) el[k] = v;
    document.body.appendChild(el);
    await tick(40);
    await tick(20);
    return el;
}

const list = (el: Element) => el.querySelector('[role="listbox"]') as HTMLElement;
const options = (el: Element) => [...el.querySelectorAll('[role="option"]')] as HTMLElement[];
const option = (el: Element, label: string) => options(el).find(o => o.textContent!.includes(label))!;
const key = (el: Element, k: string, opts: KeyboardEventInit = {}) =>
    list(el).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }));
const chosen = (el: Element) => options(el).filter(o => o.getAttribute('aria-selected') === 'true').map(o => o.textContent!.trim());

const base = { items: PEOPLE, labelField: 'name', valueField: 'id', disabledField: 'off', name: 'who' };

beforeEach(cleanup);

describe('pdx-listbox (#1673)', () => {
    it('is a named listbox of options', async () => {
        const el = await mount(base);
        expect(list(el).getAttribute('aria-label')).toBe('People');
        expect(options(el).map(o => o.textContent!.trim())).toEqual(['Ada', 'Grace', 'Katherine', 'Margaret']);
        expect(option(el, 'Margaret').getAttribute('aria-disabled')).toBe('true');
        expect(list(el).hasAttribute('aria-multiselectable')).toBe(false);
    });

    it('single: a click selects, value-change fires once, the form gets the value', async () => {
        const el = await mount(base);
        const changes: unknown[] = [];
        el.addEventListener('value-change', (e) => changes.push((e as CustomEvent).detail.value));
        option(el, 'Grace').click();
        await tick(10);
        expect(el.value).toBe('g');
        expect(chosen(el)).toEqual(['Grace']);
        expect(changes).toEqual(['g']);
        expect(submitted(el, 'who')).toEqual(['g']);
        option(el, 'Margaret').click();
        await tick(10);
        expect(el.value, 'a disabled option is not chosen').toBe('g');
    });

    it('single: the arrows move and select, Home and End jump, skipping disabled options', async () => {
        const el = await mount(base);
        list(el).focus();
        key(el, 'ArrowDown');
        await tick(10);
        expect(el.value).toBe('a');
        key(el, 'ArrowDown');
        await tick(10);
        expect(el.value).toBe('g');
        expect(list(el).getAttribute('aria-activedescendant')).toBe(option(el, 'Grace').id);
        key(el, 'End');
        await tick(10);
        expect(el.value, 'End lands on the last enabled option').toBe('k');
        key(el, 'Home');
        await tick(10);
        expect(el.value).toBe('a');
    });

    it('type-ahead moves to the option whose label starts with what was typed', async () => {
        const el = await mount(base);
        list(el).focus();
        key(el, 'k');
        await tick(10);
        expect(el.value).toBe('k');
    });

    it('multiple: clicks and Space toggle, Ctrl+A selects every enabled option, the form gets each', async () => {
        const el = await mount({ ...base, multiple: true });
        expect(list(el).getAttribute('aria-multiselectable')).toBe('true');
        option(el, 'Ada').click();
        option(el, 'Katherine').click();
        await tick(10);
        expect(el.value).toEqual(['a', 'k']);
        option(el, 'Ada').click();
        await tick(10);
        expect(el.value).toEqual(['k']);
        list(el).focus();
        key(el, 'Home');
        key(el, ' ');
        await tick(10);
        expect(el.value).toEqual(['k', 'a']);
        key(el, 'a', { ctrlKey: true });
        await tick(10);
        expect([...el.value].sort()).toEqual(['a', 'g', 'k']);
        expect(submitted(el, 'who').sort()).toEqual(['a', 'g', 'k']);
    });

    it('groups options under a named group by groupField', async () => {
        const el = await mount({ ...base, groupField: 'team' });
        const groups = [...el.querySelectorAll('[role="group"]')] as HTMLElement[];
        expect(groups).toHaveLength(2);
        const names = groups.map(g => document.getElementById(g.getAttribute('aria-labelledby')!)!.textContent!.trim());
        expect(names).toEqual(['Core', 'Data']);
        expect(groups[1].querySelectorAll('[role="option"]')).toHaveLength(2);
    });

    it('filterable: the search field narrows the options', async () => {
        const el = await mount({ ...base, filterable: true });
        const search = el.querySelector('input[type="search"]') as HTMLInputElement;
        search.value = 'gr';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await tick(20);
        expect(options(el).map(o => o.textContent!.trim())).toEqual(['Grace']);
    });

    it("a DataSource's rows are the options when no items are given", async () => {
        const { createDataSource } = await import('@pdxui/core');
        const source = createDataSource({ data: PEOPLE, pageSize: 0 });
        const el = await mount({ source, labelField: 'name', valueField: 'id' });
        expect(options(el).map(o => o.textContent!.trim())).toEqual(['Ada', 'Grace', 'Katherine', 'Margaret']);
    });

    it('multiple: a value written as an attribute, a JSON array or a comma list, chooses each', async () => {
        for (const written of ['["a","k"]', 'a,k']) {
            cleanup();
            const el = document.createElement('pdx-listbox') as Box;
            el.setAttribute('multiple', '');
            el.setAttribute('value', written);
            el.label = 'People';
            Object.assign(el, { items: PEOPLE, labelField: 'name', valueField: 'id' });
            document.body.appendChild(el);
            await tick(40);
            await tick(20);
            expect(chosen(el), `value="${written}"`).toEqual(['Ada', 'Katherine']);
        }
    });

    it('multiple: numeric ids written in the attribute choose their options', async () => {
        const el = document.createElement('pdx-listbox') as Box;
        el.setAttribute('multiple', '');
        el.setAttribute('value', '1,3');
        el.label = 'Numbers';
        el.items = [{ id: 1, n: 'one' }, { id: 2, n: 'two' }, { id: 3, n: 'three' }];
        el.labelField = 'n';
        el.valueField = 'id';
        document.body.appendChild(el);
        await tick(40);
        await tick(20);
        expect(chosen(el)).toEqual(['one', 'three']);
    });

    it('a value set from outside selects without an event', async () => {
        const el = await mount(base);
        let count = 0;
        el.addEventListener('value-change', () => { count++; });
        el.value = 'k';
        await tick(20);
        expect(chosen(el)).toEqual(['Katherine']);
        expect(count).toBe(0);
    });
});
