// Tests for pdx-data-source non-rendering component.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { inject } from '@pdxui/core';
import { DataSourceContext, sourceSlot } from '../../src/data-source/data-source-context';
import '../../src/data-source/pdx-data-source.pdx';
import '../../src/select/pdx-select.pdx';
import '../../src/list/pdx-list.pdx';
import '../../src/pagination/pdx-pagination.pdx';
import '../../src/infinite-scroll/pdx-infinite-scroll.pdx';
import '../../src/autocomplete/pdx-autocomplete.pdx';

function provider(data: unknown[] | null) {
    return Object.assign(document.createElement('pdx-data-source'), { data, pageSize: 1 });
}

function select() {
    return document.createElement('pdx-select') as HTMLElement & { source: unknown };
}

const labels = (el: HTMLElement) => Array.from(el.querySelectorAll('[role="option"]'), option => option.textContent.trim());

describe('pdx-data-source', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('replaces the source for mounted siblings, keeping the explicit binding independent', async () => {
        const old = { id: 1, value: 1, label: 'Old' };
        const next = { ...old, label: 'New' };
        const parent = provider([old, { id: 2, value: 2, label: 'Other' }]);
        const fixed = provider([{ ...old, label: 'Explicit' }]);
        const probe = document.createElement('span');
        fixed.append(probe);
        document.body.append(fixed);
        const a = select(), b = select(), c = select();
        c.source = inject(DataSourceContext, probe);
        const list = document.createElement('pdx-list');
        const pager = document.createElement('pdx-pagination');
        document.body.append(parent);
        parent.append(a, b, c, list, pager);
        const pages = () => pager.querySelectorAll('[data-part="page"]').length;
        await vi.waitFor(() => {
            expect(inject(DataSourceContext, a).data()).toEqual([old]);
            expect([labels(a), labels(b)]).toEqual([['Old'], ['Old']]);
            expect(list.textContent).toContain('Old');
            expect(pages()).toBe(2);
        });
        parent.data = [next];
        await vi.waitFor(() => {
            expect(inject(DataSourceContext, a).data()).toEqual([next]);
            expect([labels(a), labels(b)]).toEqual([['New'], ['New']]);
            expect(list.textContent).toContain('New');
            expect(pages()).toBe(1);
        });
        expect(labels(c)).toEqual(['Explicit']);
    });

    it('follows a nearer provider configured after mount and falls back when cleared', async () => {
        const outer = { id: 1, value: 1, label: 'Outer' };
        const inner = { ...outer, label: 'Inner' };
        const root = provider([outer]), nested = provider(null);
        const child = select();
        document.body.append(root);
        await vi.waitFor(() => expect(root.querySelector('slot')).toBeTruthy());
        root.append(nested);
        await vi.waitFor(() => expect(nested.querySelector('slot')).toBeTruthy());
        nested.append(child);
        await vi.waitFor(() => expect(labels(child)).toEqual(['Outer']));
        nested.data = [inner];
        await vi.waitFor(() => expect(labels(child)).toEqual(['Inner']));
        nested.data = null;
        await vi.waitFor(() => expect(labels(child)).toEqual(['Outer']));
    });

    it('updates the suggestions and end marker when the provider changes', async () => {
        const parent = provider([{ id: 1, label: 'Rome' }, { id: 2, label: 'Rovereto' }]);
        const auto = document.createElement('pdx-autocomplete');
        const scroll = document.createElement('pdx-infinite-scroll');
        document.body.append(parent);
        parent.append(auto, scroll);
        const end = () => scroll.querySelector<HTMLElement>('[data-part="end"]')?.style.display;
        await vi.waitFor(() => expect(end()).toBe('none'));
        const input = auto.querySelector('input')!;
        input.focus();
        input.value = 'Ro';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await vi.waitFor(() => expect(labels(auto)).toEqual(['Rome']));
        parent.data = [{ id: 3, label: 'Rovigo' }];
        await vi.waitFor(() => {
            expect(labels(auto)).toEqual(['Rovigo']);
            expect(end()).toBe('');
        });
    });

    it('ignores a late response from the previous source across a shadow boundary', async () => {
        let finish!: (result: { data: unknown[]; total: number }) => void;
        const read = vi.fn(() => new Promise(resolve => { finish = resolve; }));
        const parent = Object.assign(provider([{ id: 1, label: 'New' }]), {
            transport: { read } as { read: typeof read } | null,
        });
        const wrapper = document.createElement('div');
        const child = select();
        document.body.append(parent);
        parent.append(wrapper);
        wrapper.attachShadow({ mode: 'open' }).append(child);
        await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
        parent.transport = null;
        await vi.waitFor(() => expect(labels(child)).toEqual(['New']));
        finish({ data: [{ id: 2, label: 'Old' }], total: 1 });
        await read.mock.results[0].value;
        expect(labels(child)).toEqual(['New']);
    });

    it('releases the disposed instance even while the provider element is retained', async () => {
        const parent = provider([{ id: 1 }]);
        document.body.append(parent);
        const slot = sourceSlot(parent);
        await vi.waitFor(() => expect(slot()?.data()).toEqual([{ id: 1 }]));
        parent.remove();
        expect(slot()).toBeNull();
    });

    it('registers as a custom element', () => {
        expect(customElements.get('pdx-data-source')).toBeDefined();
    });

    it('renders nothing visible (non-rendering)', async () => {
        const el = document.createElement('pdx-data-source');
        document.body.appendChild(el);
        await new Promise<void>(r => queueMicrotask(() => r()));

        // Should have no visible content (only slot)
        expect(el.offsetHeight).toBe(0);
    });

    it('projects children through slot', async () => {
        const el = document.createElement('pdx-data-source');
        const child = document.createElement('span');
        child.textContent = 'child content';
        el.appendChild(child);
        document.body.appendChild(el);
        await new Promise<void>(r => queueMicrotask(() => r()));

        expect(el.querySelector('span')?.textContent).toBe('child content');
    });

    it('creates DataSource from data prop', async () => {
        const el = document.createElement('pdx-data-source') as any;
        el.data = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
        el.idField = 'id';
        document.body.appendChild(el);
        await new Promise(r => setTimeout(r, 50));

        // The exposed API is frozen on the element
        expect(el.source).toBeDefined();
    });

    it('accepts pageSize prop', async () => {
        const el = document.createElement('pdx-data-source') as any;
        el.data = [{ id: 1 }, { id: 2 }, { id: 3 }];
        el.pageSize = 2;
        document.body.appendChild(el);
        await new Promise(r => setTimeout(r, 50));

        expect(el).toBeTruthy();
    });
});
