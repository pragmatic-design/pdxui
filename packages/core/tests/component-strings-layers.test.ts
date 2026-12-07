// A shipped language is a layer of its own, between an app's overrides and the English defaults (#1684).
//
// The library ships its strings in other languages, one module per language, loaded when the app's
// locale is that language. What such a module installs is not an app's override: the app's own
// `setLocaleStrings` must still win over it, whichever runs first, and `clearComponentStrings()` —
// which drops what the app set — must not drop the language. Nor is it a default: switching back to
// English removes it, and the defaults the modules registered stay.

import { describe, it, expect, afterEach } from 'vitest';
import {
    registerComponentStrings, setComponentStrings, setLocaleStrings, setLibraryLocale,
    getComponentString, getComponentStrings, clearComponentStrings, componentStringsChanged, componentStringDefaults,
} from '../src/i18n/component-strings';
import { effect } from '../src/reactivity/signal';

let n = 0;
const fresh = (base: string) => `${base}-${n++}`;

afterEach(() => {
    setLibraryLocale(null);
    clearComponentStrings();
});

describe('component strings — the shipped language between the override and the default', () => {
    // Every order the three can be written in: an app's override, the language, the default.
    const orders = [
        ['override', 'locale', 'default'], ['override', 'default', 'locale'],
        ['locale', 'override', 'default'], ['locale', 'default', 'override'],
        ['default', 'override', 'locale'], ['default', 'locale', 'override'],
    ] as const;

    for (const order of orders) {
        it(`override > language > default, written ${order.join(' → ')}`, () => {
            const c = fresh('picker');
            const write = {
                override: () => setComponentStrings(c, { today: 'Adesso' }),
                locale: () => setLibraryLocale({ [c]: { today: 'Oggi', clear: 'Cancella' } }),
                default: () => registerComponentStrings(c, { today: 'Today', clear: 'Clear', close: 'Close' }),
            };
            for (const step of order) write[step]();
            expect(getComponentString(c, 'today')(), 'the app\'s override lost').toBe('Adesso');
            expect(getComponentString(c, 'clear')(), 'the shipped language lost to the default').toBe('Cancella');
            expect(getComponentString(c, 'close')(), 'a key the language lacks lost its default').toBe('Close');
        });
    }

    it('a string read before the language is installed follows it, and back', () => {
        const c = fresh('dialog');
        registerComponentStrings(c, { close: 'Close' });
        const close = getComponentString(c, 'close');
        expect(close()).toBe('Close');
        setLibraryLocale({ [c]: { close: 'Chiudi' } });
        expect(close()).toBe('Chiudi');
        setLibraryLocale(null);
        expect(close(), 'English did not unload the language').toBe('Close');
    });

    it('a second language replaces the first, it does not merge with it', () => {
        const c = fresh('pager');
        registerComponentStrings(c, { next: 'Next', previous: 'Previous' });
        setLibraryLocale({ [c]: { next: 'Successiva', previous: 'Precedente' } });
        setLibraryLocale({ [c]: { next: 'Suivante' } });
        expect(getComponentString(c, 'next')()).toBe('Suivante');
        expect(getComponentString(c, 'previous')(), 'the Italian outlived the switch to French').toBe('Previous');
    });

    it('clearComponentStrings drops the app\'s overrides and keeps the language', () => {
        const c = fresh('select');
        registerComponentStrings(c, { placeholder: 'Select...' });
        setLibraryLocale({ [c]: { placeholder: 'Seleziona...' } });
        setLocaleStrings({ [c]: { placeholder: 'Scegli...' } });
        clearComponentStrings();
        expect(getComponentString(c, 'placeholder')()).toBe('Seleziona...');
    });

    it('getComponentStrings layers the three the same way', () => {
        const c = fresh('chip');
        registerComponentStrings(c, { add: 'Add', remove: 'Remove', clear: 'Clear' });
        setLibraryLocale({ [c]: { add: 'Aggiungi', remove: 'Rimuovi' } });
        setComponentStrings(c, { remove: 'Togli' });
        expect(getComponentStrings(c)()).toEqual({ add: 'Aggiungi', remove: 'Togli', clear: 'Clear' });
    });

    it('a language change notifies the readers that rewrite attributes', () => {
        const c = fresh('breadcrumb');
        registerComponentStrings(c, { label: 'Breadcrumb' });
        let runs = 0;
        const dispose = effect(() => { componentStringsChanged(); runs++; });
        const before = runs;
        setLibraryLocale({ [c]: { label: 'Percorso' } });
        expect(runs, 'uiAttr() would keep the English aria-label').toBeGreaterThan(before);
        dispose();
    });

    it('the defaults can be read whole, for a check that a language has every key', () => {
        const c = fresh('tree');
        registerComponentStrings(c, { expand: 'Expand {label}' });
        setLibraryLocale({ [c]: { expand: 'Espandi {label}' } });
        const defaults = componentStringDefaults();
        expect(defaults[c], 'the snapshot is the English, not the language').toEqual({ expand: 'Expand {label}' });
        defaults[c].expand = 'changed';
        expect(componentStringDefaults()[c].expand, 'the snapshot is a copy').toBe('Expand {label}');
    });
});
