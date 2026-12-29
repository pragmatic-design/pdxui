// Tests for Browser Integration composables.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { collectScope, effect, signal } from '../src/reactivity/signal';
import { useStorage } from '../src/browser/storage';
import { useOnline } from '../src/browser/online';
import { useTitle } from '../src/browser/title';
import { screen, viewport } from '../src/component/viewport';
import { useMediaQuery } from '../src/browser/media-query';

describe('useStorage()', () => {
    it('receives cross-tab changes only for the lifetime of the owner', () => {
        const [value, dispose] = collectScope(() => useStorage('owned', 0));
        const send = (n: number) => window.dispatchEvent(new StorageEvent('storage', { key: 'owned', newValue: String(n) }));
        send(1);
        expect(value()).toBe(1);
        dispose();
        send(2);
        expect(value()).toBe(1);
    });

    it('ignores stale and session events and never echoes a remote clear', () => {
        const [value, dispose] = collectScope(() => useStorage('theme', 'system'));
        try {
            value.set('dark');
            const send = (storageArea: Storage, key: string | null, newValue: string | null) =>
                window.dispatchEvent(new StorageEvent('storage', { storageArea, key, newValue }));
            send(sessionStorage, 'theme', '"red"');
            expect.soft(value()).toBe('dark');
            send(localStorage, 'theme', '"old"');
            expect.soft(value()).toBe('dark');
            localStorage.clear();
            send(localStorage, null, null);
            expect(value()).toBe('system');
            expect(localStorage.getItem('theme')).toBeNull();
        } finally {
            dispose();
        }
    });

    it('keeps a local signal when the browser denies access to the store itself', () => {
        const store = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
            throw new DOMException('Denied', 'SecurityError');
        });
        try {
            const value = useStorage('blocked', 3);
            expect(value()).toBe(3);
            value.set(4);
            expect(value()).toBe(4);
        } finally {
            store.mockRestore();
        }
    });

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it('returns default value when key does not exist', () => {
        const value = useStorage('nonexistent', 42);
        expect(value()).toBe(42);
    });

    it('reads existing value from localStorage', () => {
        localStorage.setItem('test-key', JSON.stringify('stored'));
        const value = useStorage('test-key', 'default');
        expect(value()).toBe('stored');
    });

    it('writes to localStorage on signal change', () => {
        const value = useStorage('write-test', 'initial');
        expect(value()).toBe('initial');

        value.set('updated');
        expect(JSON.parse(localStorage.getItem('write-test')!)).toBe('updated');
    });

    it('supports objects', () => {
        const value = useStorage('obj-test', { name: 'Alice', age: 30 });
        expect(value()).toEqual({ name: 'Alice', age: 30 });

        value.set({ name: 'Bob', age: 25 });
        expect(JSON.parse(localStorage.getItem('obj-test')!)).toEqual({ name: 'Bob', age: 25 });
    });

    it('supports sessionStorage', () => {
        const value = useStorage('session-test', 'hello', 'session');
        value.set('world');
        expect(JSON.parse(sessionStorage.getItem('session-test')!)).toBe('world');
        expect(localStorage.getItem('session-test')).toBeNull();
    });

    it('handles invalid JSON in storage gracefully', () => {
        localStorage.setItem('bad-json', '{invalid');
        const value = useStorage('bad-json', 'fallback');
        expect(value()).toBe('fallback');
    });
});

describe('useOnline()', () => {
    it('returns a boolean signal', () => {
        const online = useOnline();
        expect(typeof online()).toBe('boolean');
    });
});

describe('useTitle()', () => {
    it('sets document.title reactively', () => {
        const count = signal(5);
        useTitle(() => `${count()} items`);
        expect(document.title).toBe('5 items');

        count.set(10);
        expect(document.title).toBe('10 items');
    });
});

describe('useMediaQuery()', () => {
    it('shares a query until its last owner leaves and rechecks on a new mount', () => {
        const query = '(min-width: 459px)';
        const media = window.matchMedia(query);
        const match = vi.spyOn(window, 'matchMedia').mockReturnValue(media);
        const add = vi.spyOn(media, 'addEventListener');
        const remove = vi.spyOn(media, 'removeEventListener');
        try {
            const [a, first] = collectScope(() => useMediaQuery(query));
            const [b, second] = collectScope(() => useMediaQuery(query));
            const next = !a();
            expect.soft(add).toHaveBeenCalledTimes(1);
            first();
            expect(remove).not.toHaveBeenCalled();
            media.dispatchEvent(new MediaQueryListEvent('change', { matches: next }));
            expect(b()).toBe(next);
            second();
            expect.soft(remove).toHaveBeenCalledTimes(1);
            const [again, last] = collectScope(() => useMediaQuery(query));
            expect(again()).toBe(media.matches);
            expect(match).toHaveBeenCalledTimes(2);
            last();
        } finally {
            vi.restoreAllMocks();
        }
    });

    it('viewport and scroll remain reactive after the first consumer unmounts', () => {
        const [[width, scroll], leave] = collectScope(() => [viewport.width, viewport.scrollY]);
        const sizes: number[] = [];
        const offsets: number[] = [];
        const stopSize = effect(() => { sizes.push(width()); });
        const stopScroll = effect(() => { offsets.push(scroll()); });
        const initialWidth = window.innerWidth;
        const initialY = window.scrollY;
        try {
            leave();
            vi.stubGlobal('innerWidth', initialWidth + 10);
            vi.stubGlobal('scrollY', initialY + 10);
            window.dispatchEvent(new Event('resize'));
            window.dispatchEvent(new Event('scroll'));
            expect.soft(sizes).toEqual([initialWidth, initialWidth + 10]);
            expect.soft(offsets).toEqual([initialY, initialY + 10]);
        } finally {
            stopSize();
            stopScroll();
            vi.unstubAllGlobals();
        }
    });

    it('a shared screen preference remains reactive after its first scope leaves', () => {
        const media = window.matchMedia('(prefers-contrast: more)');
        const match = vi.spyOn(window, 'matchMedia').mockReturnValue(media);
        const [preference, leave] = collectScope(() => screen.prefersContrast);
        const values: boolean[] = [];
        const stop = effect(() => { values.push(preference()); });
        try {
            leave();
            media.dispatchEvent(new MediaQueryListEvent('change', { matches: !media.matches }));
            expect(values).toEqual([media.matches, !media.matches]);
        } finally {
            stop();
            match.mockRestore();
        }
    });

    it('returns a boolean signal', () => {
        const result = useMediaQuery('(min-width: 0px)');
        expect(typeof result()).toBe('boolean');
    });
});
