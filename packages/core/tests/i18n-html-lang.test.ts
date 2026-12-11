// The document says which language it is in (#1879). `<html lang>` is what a screen reader picks its voice
// by, and what the browser hyphenates, spell-checks and matches `:lang()` with. `setLocale` moved the
// locale signal and left `lang` at whatever the page shipped with, so every app wrote it by hand.
// Core now writes it where the locale is set, as `setDirection` writes `dir`.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { initI18n, setLocale, resetI18n } from '../src/i18n/locale';

const CONFIG = { locales: ['en', 'it', 'de'], default: 'en', detect: false };

beforeEach(() => {
    document.documentElement.lang = 'xx';
});

afterEach(() => {
    resetI18n();
    document.documentElement.removeAttribute('lang');
});

describe('<html lang> follows the locale', () => {
    it('is the resolved locale after initI18n', () => {
        initI18n(CONFIG);
        expect(document.documentElement.lang).toBe('en');
    });

    it('moves on setLocale', () => {
        initI18n(CONFIG);
        setLocale('it');
        expect(document.documentElement.lang).toBe('it');
    });

    it('is the resolved locale, not the asked one: a regional tag falls back to its base', () => {
        initI18n(CONFIG);
        setLocale('de-CH');
        expect(document.documentElement.lang).toBe('de');
    });

    it('an unsupported locale resolves to the default, and lang follows the default', () => {
        initI18n(CONFIG);
        setLocale('it');
        setLocale('fr');
        expect(document.documentElement.lang).toBe('en');
    });
});
