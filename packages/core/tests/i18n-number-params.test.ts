// A number placed in a message is written the way $n writes it: "1,234 selected", not "1234 selected".
//
// ICU MessageFormat formats a numeric argument with the locale's number format, both as `#` inside a
// plural branch and as a plain `{name}`; a string argument is written as given.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { $t, loadTranslations, clearTranslations, setFallbackLocale, formatMessage } from '../src/i18n/translate';
import { setLocale, resetI18n, initI18n } from '../src/i18n/locale';
import { $n, clearFormatCache } from '../src/i18n/format';

function use(...locales: string[]): void {
    initI18n({ locales: [...locales, 'en'], default: 'en' });
    setLocale(locales[0]);
}

beforeEach(() => {
    clearTranslations();
    clearFormatCache();
    resetI18n();
    setFallbackLocale('en');
});

afterEach(() => {
    clearTranslations();
    resetI18n();
    setFallbackLocale('en');
});

describe('numbers in messages', () => {
    it('writes # in a plural branch with the locale grouping', () => {
        use('en');
        loadTranslations('en', { sel: '{count, plural, one {# row} other {# rows}}' });
        expect($t('sel', { count: 1234 })).toBe('1,234 rows');
    });

    it('writes # in an exact branch with the locale grouping', () => {
        use('en');
        loadTranslations('en', { sel: '{count, plural, =1000 {# exactly} other {# rows}}' });
        expect($t('sel', { count: 1000 })).toBe('1,000 exactly');
    });

    it('writes a numeric {name} as $n does, in the current locale', () => {
        use('it');
        loadTranslations('it', { sel: '{count} selezionati' });
        expect($t('sel', { count: 1234.5 })).toBe(`${$n(1234.5)} selezionati`);
        expect($t('sel', { count: 1234.5 })).not.toBe('1234.5 selezionati');
    });

    it('leaves a string argument as given', () => {
        use('en');
        expect(formatMessage('Order {id}', { id: '10000' })).toBe('Order 10000');
    });

    it('formats the component strings that go through formatMessage', () => {
        use('en');
        expect(formatMessage('{count} selected', { count: 1234 })).toBe('1,234 selected');
    });
});
