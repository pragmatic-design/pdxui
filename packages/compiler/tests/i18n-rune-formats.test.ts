// `@i18n` takes the named formats, and names a key it does not know (#1655).
//
// #1619 gave `initI18n` its `numberFormats` and `dateFormats`; the rune's parser read each field it
// knew with its own regex, so a block's `numberFormats` was dropped without a word and `$n(x, 'money')`
// showed a plain number. The block's keys are now read as a set: the formats go to `initI18n` as
// written, and a key outside the set is a warning that names it.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { analyzeScript } from '../src/compiler/script-analyzer';

const MONEY = "{ money: { style: 'currency', currency: 'EUR' } }";
const SHORT = "{ short: { day: 'numeric', month: 'short' } }";

const codes = (source: string) => analyzeScript(source, 'page.pdx').warnings.map((w) => w.code);

describe('@i18n — named formats', () => {
    it('reads numberFormats and dateFormats as written', () => {
        const analysis = analyzeScript(`
@i18n {
  locales: ['en', 'it'];
  default: 'en';
  numberFormats: ${MONEY};
  dateFormats: ${SHORT};
}
        `, 'page.pdx');
        expect(analysis.i18n!.numberFormats).toBe(MONEY);
        expect(analysis.i18n!.dateFormats).toBe(SHORT);
    });

    it('passes them to initI18n', () => {
        const { code } = compile(`
<template><p>{{ $n(1234.5, 'money') }}</p></template>
<script>
@i18n {
  locales: ['en', 'it'],
  default: 'en',
  numberFormats: {
    money: { style: 'currency', currency: 'EUR' },
  },
  dateFormats: ${SHORT},
}
</script>
        `, 'page.pdx');
        // The script's lines reach the setup joined: the literal is the author's, its line breaks spaces.
        const call = (code.match(/initI18n\(\{[\s\S]*?\}\);/)?.[0] ?? '').replace(/\s+/g, ' ');
        expect(call).toContain("numberFormats: { money: { style: 'currency', currency: 'EUR' }, }");
        expect(call).toContain(`dateFormats: ${SHORT}`);
    });
});

describe('@i18n — a key it does not know', () => {
    it('a misspelt key warns PDX_I18N_UNKNOWN_OPTION, naming it', () => {
        const warnings = analyzeScript(`
@i18n {
  locales: ['en'];
  default: 'en';
  numberFormat: {};
}
        `, 'page.pdx').warnings.filter((w) => w.code === 'PDX_I18N_UNKNOWN_OPTION');
        expect(warnings).toHaveLength(1);
        expect(warnings[0].message).toContain('numberFormat');
        expect(warnings[0].severity).toBe('warn');
    });

    it('control — every key it knows, with commas or semicolons, warns nothing', () => {
        expect(codes(`
@i18n {
  locales: ['en', 'it'],
  default: 'en',
  translations: './locales',
  detect: true,
  persist: 'session',
  numberFormats: ${MONEY},
  dateFormats: ${SHORT},
}
        `)).not.toContain('PDX_I18N_UNKNOWN_OPTION');
        expect(codes(`
@i18n {
  locales: ['en', 'it', 'de'];
  default: 'en';
}
        `)).not.toContain('PDX_I18N_UNKNOWN_OPTION');
    });
});
