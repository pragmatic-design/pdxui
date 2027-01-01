// A page whose form has a closed schema is compiled with the form's entry that brings no control, and
// with the controls of the field types its schema names (parts.json's formControls, read by the
// compiler). Here a page with a field of every type is compiled with the real compiler and the real
// resolver, and only what the compiler imported is loaded: every field must then be drawn with a
// component that is defined. Alone in its file, so that nothing else has registered a control.

import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../../../compiler/src/plugin';
import { injectComponentImports } from '../../../compiler/src/plugin-utils';
import { ComponentResolver } from '../../../compiler/src/component-resolver';
import { TYPE_TAG } from '../../src/form-template/form-template-controls';
import { tick } from './helpers';

const UI = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(UI, 'package.json'), 'utf8')) as { exports: Record<string, { development?: string }> };
const TYPES = Object.keys(TYPE_TAG);

const PAGE = `<template>
<pdx-auto-form :schema="schema"></pdx-auto-form>
</template>
<script>
@tag 'form-controls-page';
const choices = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
const schema = $derived({ fields: [
${TYPES.map((type) => `  { name: 'f_${type}', label: '${type}', type: '${type}', options: choices },`).join('\n')}
] });
</script>`;

let imports: string[] = [];

beforeAll(async () => {
    const resolver = new ComponentResolver();
    resolver.registerUiManifest();
    const result = compile(PAGE, 'form-controls-page.pdx', undefined, undefined, {
        logWarnings: false,
        importPathOf: (tag) => resolver.resolve(tag)?.importPath ?? null,
        basicFormPathOf: (tag) => resolver.resolve(tag)?.basicFormPath ?? null,
        formControlsOf: (type) => resolver.formControlsOf(type) ?? null,
    });
    const injected = injectComponentImports(result.code, 'form-controls-page.pdx', PAGE, resolver, result.resolvedTemplate, undefined, result.internalTags, result.lazyTags, result.basicForms, result.formControls);
    // Match: a side-effect import of a module of the library. Groups: [1]=its path under @pdxui/ui
    imports = [...injected.matchAll(/^import ['"]@pdxui\/ui\/([\w/-]+)['"];?$/gm)].map((m) => m[1]);
    for (const path of imports) {
        const source = pkg.exports['./' + path]?.development;
        if (!source) throw new Error(`@pdxui/ui/${path} is not an export with a source`);
        await import(/* @vite-ignore */ join(UI, source));
    }
}, 120_000);

describe('a form with a field of every type, compiled', () => {
    it('is imported without its controls, and with the controls of its types', () => {
        expect(imports).toContain('auto-form/basic');
        expect(imports, 'the whole form, with every control').not.toContain('auto-form');
        expect(imports).toEqual(expect.arrayContaining(['date-picker', 'number-input', 'radio-group', 'radio', 'file-upload']));
        expect(imports, 'the wizard is a layout, and this form has none').not.toContain('wizard');
    });

    it('draws every field with a component that is defined', async () => {
        const schema = { fields: TYPES.map((type) => ({ name: 'f_' + type, label: type, type, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] })) };
        const form = document.createElement('pdx-auto-form') as HTMLElement & { schema: unknown };
        form.schema = schema;
        document.body.appendChild(form);
        await tick(60);
        for (const type of TYPES) {
            const tag = TYPE_TAG[type];
            expect(customElements.get(tag), `${type} → ${tag} is not defined`).toBeDefined();
            expect(form.querySelector(tag), `${type} → no ${tag} in the form`).not.toBeNull();
        }
        // A radio field's options are radios in its group: the second component the type names. The
        // form handed the group an `options` it does not read, and drew none.
        expect(customElements.get('pdx-radio')).toBeDefined();
        const radios = [...form.querySelectorAll<HTMLElement & { value: string; label: string }>('pdx-radio-group pdx-radio')];
        expect(radios.map((radio) => [radio.value, radio.label])).toEqual([['a', 'A'], ['b', 'B']]);
        expect(radios[0].querySelector('input[type="radio"]'), 'the radio is drawn').not.toBeNull();
        expect(customElements.get('pdx-wizard'), 'nothing asked for the wizard').toBeUndefined();
        form.remove();
    }, 60_000);
});
