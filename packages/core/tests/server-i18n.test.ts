import { afterEach, expect, it } from 'vitest';
import { renderToString, renderToStringWithReport } from '../src/server';
import { $t, $n, getLocale, loadTranslations, clearTranslations } from '../src/i18n';

afterEach(clearTranslations);

it('isolates overlapping requests, including two users with the same locale', async () => {
    loadTranslations('en', { private: 'outside' });
    async function request(locale: string, name: string) {
        const messages = await Promise.resolve({ [locale]: { greeting: { name } } });
        return renderToString(() => [getLocale()(), $t('greeting.name'), $t('private'), $n(1.5)].join('/'),
            { locale, messages });
    }
    expect(await Promise.all([request('it', 'one'), request('en', 'two'), request('it', 'three')]))
        .toEqual(['it/one/private/1,5', 'en/two/private/1.5', 'it/three/private/1,5']);
    expect($t('private')).toBe('outside');
    expect($t('greeting.name')).toBe('greeting.name');
});

it('restores the parent dictionaries, fallback and locale after a nested failure', () => {
    const report = renderToStringWithReport(() => {
        expect(() => renderToString(() => {
            loadTranslations('it', { secret: 'inner' });
            throw new Error('render failed');
        }, { locale: 'de', messages: {} })).toThrow('render failed');
        return [getLocale()(), $t('title'), $t('secret')].join('/');
    }, { locale: 'it', fallbackLocale: 'fr', messages: { fr: { title: 'test' } } });
    expect(report.html).toBe('it/test/secret');
    expect(getLocale()()).toBe('en');
    expect($t('title')).toBe('title');
});
