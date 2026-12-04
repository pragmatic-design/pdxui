// A component that declares its named formats in `@i18n` formats with them (#1655).
//
// The rune's `numberFormats` was dropped by the compiler, and `$n(x, 'money')` showed a plain number
// with `PDX_UNKNOWN_FORMAT`. Compiled and mounted here, the block's format is the one `$n` uses.

import { describe, it, expect, afterEach } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';

const hosts: HTMLElement[] = [];
afterEach(() => { for (const h of hosts.splice(0)) h.remove(); });

describe('@i18n with numberFormats', () => {
    it('$n(1234.5, \'money\') shows the block\'s currency format', async () => {
        const { code } = compile(`<template><p>{{ $n(1234.5, 'money') }}</p></template>
<script>
@i18n {
  locales: ['en'];
  default: 'en';
  numberFormats: { money: { style: 'currency', currency: 'EUR' } };
}
</script>
`, 'i18nformats.pdx');
        const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core';?\s*$/gm, 'const {$1} = __core;');
        new Function('__core', body)(core);
        const warnings: string[] = [];
        const original = console.warn;
        console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(' ')); };
        try {
            const el = document.createElement('app-i18nformats');
            document.body.appendChild(el);
            hosts.push(el);
            await new Promise((r) => setTimeout(r, 0));
            expect(el.querySelector('p')!.textContent).toBe('€1,234.50');
            expect(warnings.filter((w) => w.includes('PDX_UNKNOWN_FORMAT'))).toEqual([]);
        } finally {
            console.warn = original;
        }
    });
});
