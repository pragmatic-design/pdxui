import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getComponentString } from '@pdxui/core';
import '../../src/select/pdx-select.pdx';

function create(attrs: Record<string, string> = {}) {
    const el = document.createElement('pdx-select') as any;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    return el;
}

async function tick() { await new Promise<void>(r => queueMicrotask(() => r())); }

describe('pdx-select creatable', () => {
    beforeEach(() => { document.body.innerHTML = ''; });
    afterEach(() => { document.body.innerHTML = ''; });

    it('renders without create option by default', async () => {
        const el = create({ searchable: '' });
        el.options = ['Apple', 'Banana'];
        await tick();
        const createEl = el.querySelector('.pdx-select-create');
        expect(createEl).toBeNull();
    });

    it('has creatable prop', async () => {
        const el = create({ creatable: '', searchable: '' });
        await tick();
        expect(el.creatable).toBe(true);
    });

    it('createLabel defaults to empty: the text comes from the select.create string', async () => {
        // An English default in the prop is where no locale could reach it.
        const el = create({ creatable: '', searchable: '' });
        await tick();
        expect(el.createLabel).toBe('');
        expect(getComponentString('select', 'create')()).toContain('{query}');
    });

    // pdx-create is cancelable (#1957): an app that refuses the text, or creates the option its own way
    // (a dialog, a server call), calls preventDefault() and nothing is selected.
    async function typeAndCreate(el: any, text: string): Promise<void> {
        const input = el.querySelector('.pdx-select-search') as HTMLInputElement;
        input.focus();
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 20));
        (el.querySelector('.pdx-select-create') as HTMLElement).click();
        await new Promise((r) => setTimeout(r, 20));
    }

    it('a pdx-create the app cancels selects nothing', async () => {
        const el = create({ creatable: '', searchable: '' });
        el.options = ['Apple', 'Banana'];
        await new Promise((r) => setTimeout(r, 20));
        const changes: unknown[] = [];
        el.addEventListener('value-change', (e: Event) => changes.push((e as CustomEvent).detail));
        el.addEventListener('pdx-create', (e: Event) => e.preventDefault());
        const before = el.value;
        await typeAndCreate(el, 'Cherry');
        expect(el.value).toBe(before);
        expect(el.value).not.toBe('Cherry');
        expect(changes).toEqual([]);
    });

    it('the control: a pdx-create not cancelled selects the text', async () => {
        const el = create({ creatable: '', searchable: '' });
        el.options = ['Apple', 'Banana'];
        await new Promise((r) => setTimeout(r, 20));
        const created: unknown[] = [];
        el.addEventListener('pdx-create', (e: Event) => created.push((e as CustomEvent).detail));
        await typeAndCreate(el, 'Cherry');
        expect(created).toEqual([{ value: 'Cherry', label: 'Cherry' }]);
        expect(el.value).toBe('Cherry');
    });

    it('has custom createLabel via JS property', async () => {
        const el = create({ creatable: '', searchable: '' });
        el.createLabel = 'Add {query}';
        await tick();
        expect(el.createLabel).toBe('Add {query}');
    });
});
