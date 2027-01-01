// An `@i18n` app shows the library's components in its language, with no import written by hand (#1684).
//
// The compiler half (what is emitted) is packages/compiler/tests/ui-locale-install.test.ts. Here an app
// is compiled with the real compiler, given its imports by the real resolver, and run against the real
// @pdxui/core and @pdxui/ui/locales: switched to Italian, the date picker it renders names its month
// arrow «Mese precedente».
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import * as core from '@pdxui/core';
import * as locales from '../../src/locales/index';
import { compile } from '../../../compiler/src/plugin';
import { injectComponentImports } from '../../../compiler/src/plugin-utils';
import { ComponentResolver } from '../../../compiler/src/component-resolver';
import { cleanup, tick } from './helpers';
import '../../src/date-picker/pdx-date-picker.pdx';
// An `inline` picker draws its calendar as content, so the compiler imports it with the picker (parts.json).
import '../../src/calendar/pdx-calendar.pdx';

const APP = `<template>
<pdx-date-picker inline></pdx-date-picker>
</template>
<script>
@tag 'pdx-locales-app';
@i18n { locales: ['en', 'it'], default: 'en' }
</script>`;

/**
 * Compile the app, inject what the compiler adds, and run it: core and the languages are the real
 * modules; the date picker's own import, and its calendar's, are the ones this file made.
 */
function load(): void {
    const { code } = compile(APP, 'locales-app.pdx');
    const resolver = new ComponentResolver();
    resolver.registerUiManifest();
    const injected = injectComponentImports(code, 'locales-app.pdx', APP, resolver);
    expect(injected, 'the compiler did not install the languages').toMatch(/from "@pdxui\/ui\/locales"/);
    const body = injected
        .replace(/import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core';?/, 'const {$1} = __core;')
        .replace(/import\s*\{\s*installUiLocales as (\w+)\s*\}\s*from\s*"@pdxui\/ui\/locales";?/, 'const $1 = __locales.installUiLocales;')
        .replace(/^import ['"]@pdxui\/ui\/date-picker['"];?$/m, '');
    // `inline` makes the calendar certain: the page imports it, so it is there when the picker mounts.
    expect(body, 'the compiler did not import the calendar an inline picker draws').toMatch(/^import "@pdxui\/ui\/calendar";$/m);
    const app = body.replace(/^import "@pdxui\/ui\/calendar";$/m, '');
    expect(app, 'the app imports something this test does not provide').not.toMatch(/^import /m);
    new Function('__core', '__locales', app)(core, locales);
}

// The app's own translations load from `./translations/<locale>.json`, which this test has none of:
// the loader says so on the console. Not what is measured here.
let warn: ReturnType<typeof vi.spyOn>;
beforeAll(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    load();
});
afterAll(() => {
    core.setLocale('en');
    warn.mockRestore();
    cleanup();
});

describe('an @i18n app, compiled, shows the library in its language', () => {
    it('switched to Italian, the month arrow is «Mese precedente», and back to English «Previous month»', async () => {
        const el = document.createElement('pdx-locales-app');
        document.body.appendChild(el);
        await tick(20);
        const NAMES = ['Previous month', 'Mese precedente'];
        const arrow = () => [...el.querySelectorAll('button')].map(b => b.getAttribute('aria-label')).find(n => n && NAMES.includes(n));
        expect(arrow()).toBe('Previous month');

        core.setLocale('it');
        await vi.waitFor(() => expect(arrow()).toBe('Mese precedente'), { timeout: 2000 });

        core.setLocale('en');
        await vi.waitFor(() => expect(arrow()).toBe('Previous month'), { timeout: 2000 });
    });
});
