import { it, expect } from 'vitest';
import { restoreTheme, setTheme, setScheme, getTheme } from '../src/component/style';

it('keeps a working theme when even accessing storage is denied', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
    try {
        restoreTheme();
        setTheme('neutral');
        setScheme('dark');
        setScheme('system');
        expect(getTheme()).toBe('neutral');
    } finally {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else Reflect.deleteProperty(globalThis, 'localStorage');
    }
});

it('lets a cookie owner apply the active theme and scheme without overwriting local preferences', () => {
    localStorage.setItem('pdx-theme', 'fluent');
    localStorage.setItem('pdx-scheme', 'light');
    setTheme('material', { persist: false });
    setScheme('dark', { persist: false });
    expect(getTheme()).toBe('material');
    expect(document.documentElement.getAttribute('pdx-theme')).toBe('material');
    expect(document.documentElement.getAttribute('pdx-scheme')).toBe('dark');
    expect(localStorage.getItem('pdx-theme')).toBe('fluent');
    expect(localStorage.getItem('pdx-scheme')).toBe('light');
    setScheme('system', { persist: false });
    expect(localStorage.getItem('pdx-scheme')).toBe('light');
});
