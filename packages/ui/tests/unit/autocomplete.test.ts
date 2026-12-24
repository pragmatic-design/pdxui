import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createDataSource } from '@pdxui/core';
import '../../src/autocomplete/pdx-autocomplete.pdx';

function create(attrs: Record<string, string> = {}) {
    const el = document.createElement('pdx-autocomplete') as any;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    return el;
}

async function tick() { await new Promise<void>(r => queueMicrotask(() => r())); }

describe('pdx-autocomplete', () => {
    beforeEach(() => { document.body.innerHTML = ''; });
    afterEach(() => { document.body.innerHTML = ''; });

    it.each(['remove', 'local', 'replace'])('changes the remote owner before debounce: %s', async mode => {
        vi.useFakeTimers();
        const a = createDataSource([{ id: 1, label: 'Roma' }]);
        const b = createDataSource([{ id: 2, label: 'Rome' }]);
        const first = vi.spyOn(a, 'setFilter');
        const second = vi.spyOn(b, 'setFilter');
        const el = create();
        try {
            Object.assign(el, { remote: true, source: a, debounce: 80 });
            await tick();
            const input = el.querySelector('input') as HTMLInputElement;
            input.focus();
            input.value = 'Ro';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await vi.advanceTimersByTimeAsync(40);
            if (mode === 'local') el.remote = false;
            else el.source = mode === 'remove' ? null : b;
            await vi.advanceTimersByTimeAsync(40);
            expect(first).not.toHaveBeenCalled();
            expect(second).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(40);
            expect(second).toHaveBeenCalledTimes(mode === 'replace' ? 1 : 0);
        } finally {
            el.remove();
            a.dispose(); b.dispose();
            vi.useRealTimers();
        }
    });

    it.each(['replace', 'escape'])('owns its remote query when the user asks to %s', async mode => {
        const calls: string[] = [];
        const replies: (() => void)[] = [];
        const make = (name: string) => createDataSource<{ id: number; label: string }>({
            transport: { read: async req => {
                if (!req.filter?.length) return { data: [], total: 0 };
                calls.push(name);
                await new Promise<void>(resolve => { replies.push(resolve); });
                return { data: [{ id: 1, label: name }], total: 1 };
            } },
        });
        const a = make('A');
        const b = make('B');
        const el = create();
        Object.assign(el, { remote: true, source: a, debounce: 0 });
        await tick();
        const input = el.querySelector('input') as HTMLInputElement;
        input.focus();
        const type = (value: string) => {
            input.value = value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        };
        type('Ro');
        await vi.waitFor(() => expect(calls).toEqual(['A']));
        replies[0]();
        await vi.waitFor(() => expect(input.getAttribute('aria-expanded')).toBe('true'));
        type('Roma');
        await vi.waitFor(() => expect(calls).toHaveLength(2));
        if (mode === 'replace') el.source = b;
        else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        replies[1]();
        await vi.waitFor(() => expect(a.isLoading()).toBe(false));
        if (mode === 'replace') {
            await vi.waitFor(() => expect(calls).toEqual(['A', 'A', 'B']));
            replies[2]();
            await vi.waitFor(() => expect(el.querySelector('[role=option]')?.textContent).toContain('B'));
        } else {
            expect(input.getAttribute('aria-expanded')).toBe('false');
        }
        a.dispose();
        b.dispose();
    });

    it('renders input with combobox role', async () => {
        const el = create({ placeholder: 'Search...' });
        await tick();
        const input = el.querySelector('input[role="combobox"]');
        expect(input).toBeTruthy();
        expect(input?.getAttribute('placeholder')).toBe('Search...');
    });

    it('the name is the host\'s: it submits, and no inner input is named', async () => {
        const el = create({ name: 'city' });
        await tick();
        expect(el.getAttribute('name')).toBe('city');
        expect(el.querySelectorAll('[name]')).toHaveLength(0);
    });

    it('sets aria-expanded to false initially', async () => {
        const el = create();
        await tick();
        const input = el.querySelector('input[role="combobox"]');
        expect(input?.getAttribute('aria-expanded')).toBe('false');
    });

    it('has aria-haspopup="listbox"', async () => {
        const el = create();
        await tick();
        const input = el.querySelector('input[role="combobox"]');
        expect(input?.getAttribute('aria-haspopup')).toBe('listbox');
    });

    it('has aria-autocomplete="list"', async () => {
        const el = create();
        await tick();
        const input = el.querySelector('input[role="combobox"]');
        expect(input?.getAttribute('aria-autocomplete')).toBe('list');
    });

    // The states are the host's custom states (#287), measured in Chromium by
    // autocomplete-beta-contract.spec.ts; here, what the input says of it, and no class on the frame.
    it('disabled disables the input, and the frame carries no state class', async () => {
        const el = create({ disabled: '' });
        await tick();
        expect((el.querySelector('input[role="combobox"]') as HTMLInputElement).disabled).toBe(true);
        expect(el.querySelector('.pdx-autocomplete')?.classList.contains('disabled')).toBe(false);
    });

    it('exposes the overlay verbs show/close/toggle and clear; open() is gone', async () => {
        const el = create();
        await tick();
        expect(typeof el.show).toBe('function');
        expect(typeof el.close).toBe('function');
        expect(typeof el.toggle).toBe('function');
        expect(typeof el.clear).toBe('function');
        expect('open' in el).toBe(false);
    });
});
