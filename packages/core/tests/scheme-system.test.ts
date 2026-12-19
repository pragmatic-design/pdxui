// setScheme('system'): the scheme follows the OS, live, and the stored choice is forgotten.
//
// A user who picks "System" wants the page to turn dark at dusk with the page open, and wants the next
// visit to start from the OS again, not from the scheme in force when they chose. Choosing light or dark
// afterwards stops the following.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setScheme, getScheme, currentScheme, toggleDarkMode } from '../src/component/style';

const root = () => document.documentElement;

/** A `(prefers-color-scheme: dark)` query the test can flip, as the OS does at dusk. */
function fakeSystem(dark: boolean) {
    const listeners = new Set<() => void>();
    const query = {
        get matches() { return dark; },
        media: '(prefers-color-scheme: dark)',
        addEventListener: (_: string, fn: () => void) => { listeners.add(fn); },
        removeEventListener: (_: string, fn: () => void) => { listeners.delete(fn); },
    };
    vi.spyOn(window, 'matchMedia').mockImplementation(() => query as unknown as MediaQueryList);
    return {
        listeners,
        flip(next: boolean) { dark = next; for (const fn of [...listeners]) fn(); },
    };
}

beforeEach(() => {
    localStorage.clear();
    root().removeAttribute('pdx-scheme');
});

afterEach(() => {
    setScheme('light');
    vi.restoreAllMocks();
});

describe("setScheme('system')", () => {
    it('applies the OS scheme and forgets the stored choice', () => {
        fakeSystem(true);
        setScheme('light');
        expect(localStorage.getItem('pdx-scheme')).toBe('light');

        setScheme('system');
        expect(localStorage.getItem('pdx-scheme')).toBeNull();
        expect(root().getAttribute('pdx-scheme')).toBe('dark');
        expect(getScheme()).toBe('dark');
        expect(currentScheme()).toBe('dark');
    });

    it('follows the OS when it changes with the page open', () => {
        const os = fakeSystem(false);
        setScheme('system');
        expect(getScheme()).toBe('light');

        os.flip(true);
        expect(root().getAttribute('pdx-scheme')).toBe('dark');
        expect(currentScheme()).toBe('dark');
        expect(localStorage.getItem('pdx-scheme'), 'following the OS stores nothing').toBeNull();
    });

    it('stops following once light or dark is chosen', () => {
        const os = fakeSystem(false);
        setScheme('system');
        setScheme('light');
        expect(os.listeners.size).toBe(0);

        os.flip(true);
        expect(getScheme()).toBe('light');
    });

    it('toggleDarkMode leaves the system for an explicit scheme', () => {
        const os = fakeSystem(false);
        setScheme('system');
        toggleDarkMode();
        expect(getScheme()).toBe('dark');
        expect(localStorage.getItem('pdx-scheme')).toBe('dark');
        expect(os.listeners.size).toBe(0);
    });

    it('listens once, however many times it is chosen', () => {
        const os = fakeSystem(false);
        setScheme('system');
        setScheme('system');
        expect(os.listeners.size).toBe(1);
    });
});
