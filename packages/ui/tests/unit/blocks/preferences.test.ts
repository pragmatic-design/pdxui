// The preference blocks (#1694): locale-picker, theme-picker and user-menu. Each is wiring: a select or
// a menu that calls the library's public APIs — setLocale, setTheme, setScheme, the pdx-density
// attribute — and these tests read what those calls changed.

import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { getLocale, getScheme, getTheme, initI18n, setLocale, setScheme, setTheme } from '@pdxui/core';
import { cleanup, tick } from '../helpers';
import { record } from './auth-helpers';

import '../../../../blocks/locale-picker/locale-picker.pdx';
import '../../../../blocks/theme-picker/theme-picker.pdx';
import '../../../../blocks/user-menu/user-menu.pdx';

/** The block mounted with `props`, after its components have drawn. */
async function block(tag: string, props: Record<string, unknown> = {}): Promise<HTMLElement> {
    const el = document.createElement(tag);
    Object.assign(el, props);
    document.body.appendChild(el);
    await tick();
    await tick();
    return el;
}

describe('locale-picker', () => {
    beforeEach(() => initI18n({ locales: ['en', 'it', 'de'], default: 'en' }));
    afterEach(() => {
        cleanup();
        setLocale('en');
    });

    it('offers the app\'s locales, each named in its own language, with its flag', async () => {
        const el = await block('pdx-locale-picker');
        const select = el.querySelector('pdx-select') as HTMLElement & { options: { value: string; label: string; region: string }[] };
        expect(select.options.map((o) => [o.value, o.label, o.region])).toEqual([
            ['en', 'English', 'US'],
            ['it', 'Italiano', 'IT'],
            ['de', 'Deutsch', 'DE'],
        ]);
    });

    it('a choice calls setLocale: the app speaks the language chosen', async () => {
        const el = await block('pdx-locale-picker');
        const select = el.querySelector('pdx-select') as HTMLElement;
        select.dispatchEvent(new CustomEvent('value-change', { detail: { value: 'de' } }));
        await tick();
        expect(getLocale()()).toBe('de');
    });

    it('compact keeps the name of the chosen language for assistive technology only', async () => {
        const el = await block('pdx-locale-picker', { compact: true });
        const name = el.querySelector('pdx-select [lang="en"]');
        expect(name?.textContent).toBe('English');
        expect(name?.classList.contains('pdx-sr-only')).toBe(true);
    });
});

/** Sends `value` from the control at `index` of the block, as a user's choice would. */
function choose(el: Element, index: number, value: string): void {
    const control = el.querySelectorAll('pdx-select, pdx-segmented')[index];
    control.dispatchEvent(new CustomEvent('value-change', { detail: { value } }));
}

describe('theme-picker', () => {
    beforeEach(() => {
        localStorage.clear();
        document.documentElement.removeAttribute('pdx-density');
        setTheme('neutral');
        setScheme('light');
    });
    afterEach(cleanup);

    it('a theme goes through setTheme', async () => {
        const el = await block('pdx-theme-picker');
        choose(el, 0, 'material');
        await tick();
        expect(getTheme()).toBe('material');
        expect(document.documentElement.getAttribute('pdx-theme')).toBe('material');
    });

    it('dark goes through setScheme, and system follows the system and is kept as system', async () => {
        const el = await block('pdx-theme-picker');
        choose(el, 1, 'dark');
        await tick();
        expect(getScheme()).toBe('dark');
        choose(el, 1, 'system');
        await tick();
        // happy-dom answers prefers-color-scheme with light.
        expect(getScheme()).toBe('light');
        expect(JSON.parse(localStorage.getItem('pdx-preferences') ?? '{}').scheme).toBe('system');
    });

    it('a density is set on <html> and kept, and comes back with the next mount', async () => {
        const el = await block('pdx-theme-picker');
        expect(document.documentElement.hasAttribute('pdx-density')).toBe(false);
        choose(el, 2, 'compact');
        await tick();
        expect(document.documentElement.getAttribute('pdx-density')).toBe('compact');
        cleanup();
        document.documentElement.removeAttribute('pdx-density');
        await block('pdx-theme-picker');
        expect(document.documentElement.getAttribute('pdx-density')).toBe('compact');
    });

    it('a key it did not write gives the defaults, not an error', async () => {
        localStorage.setItem('pdx-preferences', 'not json');
        const el = await block('pdx-theme-picker');
        expect(el.querySelectorAll('pdx-segmented')).toHaveLength(2);
    });
});

describe('user-menu', () => {
    beforeEach(() => {
        initI18n({ locales: ['en', 'it'], default: 'en' });
        setTheme('neutral');
        setScheme('light');
    });
    afterEach(() => {
        cleanup();
        setLocale('en');
    });

    type Item = { key: string; label: string; lang?: string; checked?: boolean; children?: Item[] };
    const itemsOf = (el: Element) => (el.querySelector('pdx-dropdown-menu') as HTMLElement & { items: Item[] }).items;

    it('lists the user, the pages, appearance, the languages in their own name, and sign out', async () => {
        const el = await block('pdx-user-menu', { name: 'Ada Lovelace', email: 'ada@example.com' });
        const items = itemsOf(el);
        expect(items.slice(0, 2).map((i) => i.label)).toEqual(['Ada Lovelace', 'ada@example.com']);
        const language = items.find((i) => i.key === 'language');
        expect(language?.children?.map((i) => [i.label, i.lang, i.checked])).toEqual([['English', 'en', true], ['Italiano', 'it', false]]);
        expect(items.at(-1)?.key).toBe('sign-out');
    });

    it('a radio calls setScheme, setTheme or setLocale, and Sign out announces pdx-sign-out', async () => {
        const el = await block('pdx-user-menu');
        const menu = el.querySelector('pdx-dropdown-menu') as HTMLElement;
        const check = (key: string, radioGroup: string) =>
            menu.dispatchEvent(new CustomEvent('pdx-check', { detail: { key, checked: true, radioGroup } }));
        check('dark', 'scheme');
        check('theme:fluent', 'theme');
        check('locale:it', 'locale');
        await tick();
        expect([getScheme(), getTheme(), getLocale()()]).toEqual(['dark', 'fluent', 'it']);
        expect(itemsOf(el).find((i) => i.key === 'appearance')?.children?.find((i) => i.key === 'dark')?.checked).toBe(true);
        const outs = record(el, 'pdx-sign-out');
        menu.dispatchEvent(new CustomEvent('pdx-select', { detail: { key: 'sign-out' } }));
        expect(outs).toHaveLength(1);
    });
});
