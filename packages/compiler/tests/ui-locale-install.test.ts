// An app with an `@i18n` block gets the library's languages with no line written by hand (#1684).
//
// `@pdxui/ui/locales` publishes `installUiLocales()`, which follows the app's locale and loads the
// library's strings in it. The compiler adds the call to the module whose `@i18n` block it already
// turns into `initI18n`: at module level, so the effect it starts lives as long as the app, not as long
// as the component. Asked of the real resolver over the real ui package, as the auto-import tests do.

import { describe, it, expect } from 'vitest';
import { ComponentResolver } from '../src/component-resolver';
import { injectComponentImports } from '../src/plugin-utils';
import { compile } from '../src/plugin';

const I18N = "@i18n { locales: ['en', 'it'], default: 'en' }";

function compiled(script: string, template: string | null = '<p>{{ $t(\'hello\') }}</p>', resolver = uiResolver()): string {
    const source = [template === null ? '' : `<template>${template}</template>`, '<script>', script, '</script>'].join('\n');
    const result = compile(source, 'app.pdx');
    return injectComponentImports(result.code, 'app.pdx', source, resolver);
}

function uiResolver(): ComponentResolver {
    const resolver = new ComponentResolver();
    resolver.registerUiManifest();
    return resolver;
}

const IMPORT = /^import \{ installUiLocales as __pdxInstallUiLocales \} from "@pdxui\/ui\/locales";$/m;
const CALL = /^__pdxInstallUiLocales\(\);$/m;

describe('the library\'s languages are installed for an @i18n app', () => {
    it('the resolver knows the module that publishes them', () => {
        expect(uiResolver().uiLocales()).toBe('@pdxui/ui/locales');
    });

    it('a module with an @i18n block imports installUiLocales and calls it, at module level', () => {
        const code = compiled(I18N);
        expect(code).toMatch(IMPORT);
        expect(code).toMatch(CALL);
        // Once, and outside the component's setup: an effect started in the setup is the component's.
        expect(code.match(/__pdxInstallUiLocales\(\)/g)).toHaveLength(1);
        const call = code.search(CALL);
        expect(call, 'the call comes before the component is defined').toBeLessThan(code.indexOf('defineComponent('));
    });

    it('so does one with no template', () => {
        const code = compiled(I18N, null);
        expect(code).toMatch(IMPORT);
        expect(code).toMatch(CALL);
    });

    it('the control: a module without @i18n installs nothing', () => {
        const code = compiled("let x = $signal(0);");
        expect(code).not.toMatch(/installUiLocales/);
    });

    // The date picker's and the number input's docs name `initI18n({ dateFormats })`: read as the
    // call, every one of them carried the languages into the library's own bundle (+275 B).
    it('a comment that names initI18n({ … }) installs nothing', () => {
        const code = compiled([
            '/**',
            " * A format's name, registered once in `initI18n({ dateFormats })` or `defineFormats()`.",
            ' */',
            "@prop format: string = '';",
            '// initI18n({ locales }) is the app\'s, not this component\'s.',
        ].join('\n'));
        expect(code).not.toMatch(/installUiLocales/);
    });

    it('nothing is installed when no package publishes the languages', () => {
        const code = compiled(I18N, '<p>hi</p>', new ComponentResolver());
        expect(code).toMatch(/initI18n\(\{/);
        expect(code).not.toMatch(/installUiLocales/);
    });
});
