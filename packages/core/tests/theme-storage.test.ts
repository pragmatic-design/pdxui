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
