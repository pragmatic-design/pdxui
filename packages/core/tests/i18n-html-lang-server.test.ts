// @vitest-environment node
// Outside the browser there is no document to write `lang` on (#1879): setting the locale on the server,
// where a build generates a page, must not reach for one.

import { describe, it, expect, afterEach } from 'vitest';
import { initI18n, setLocale, getLocale, resetI18n } from '../src/i18n/locale';

afterEach(() => resetI18n());

describe('<html lang> on the server', () => {
    it('sets the locale and writes nothing', () => {
        expect(typeof document).toBe('undefined');
        initI18n({ locales: ['en', 'it'], default: 'en', detect: false });
        setLocale('it');
        expect(getLocale()()).toBe('it');
    });
});
