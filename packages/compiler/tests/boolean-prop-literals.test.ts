// A literal that is not a boolean, bound to a boolean prop, is PDX_BOOLEAN_PROP_LITERAL (#1996).
// `:loading="'false'"` is a non-empty string, so the button showed its spinner; nothing said so.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { ComponentResolver } from '../src/component-resolver';

const resolver = new ComponentResolver();
resolver.registerUiManifest();
const booleanPropsOf = (tag: string) => resolver.booleanPropsOf(tag);

function warnings(template: string, withTypes = true) {
    const source = `<template>\n${template}\n</template>\n<script>\n  let saving = $signal(false);\n</script>`;
    return compile(source, 'booleans.pdx', [], undefined, withTypes ? { booleanPropsOf } : undefined)
        .warnings.filter((w) => w.code === 'PDX_BOOLEAN_PROP_LITERAL');
}

describe('PDX_BOOLEAN_PROP_LITERAL', () => {
    it('the resolver knows which props are boolean', () => {
        expect(resolver.booleanPropsOf('pdx-button')?.has('loading')).toBe(true);
        expect(resolver.booleanPropsOf('pdx-button')?.has('variant')).toBe(false);
    });

    it('a string literal bound to a boolean prop, at its line', () => {
        const [w] = warnings('<p>a</p>\n<pdx-button :loading="\'false\'">Save</pdx-button>');
        expect(w?.message).toBe('<pdx-button> :loading is a boolean prop, bound to the string \'false\', which is true.');
        expect(w?.line).toBe(3);
    });

    it('a number literal, and the kebab-case form of the name, are checked too', () => {
        expect(warnings('<pdx-button :loading="0">Save</pdx-button>')[0]?.message).toContain('bound to the number 0, which is false');
        expect(warnings('<pdx-input :show-count="1" />')[0]?.message).toBe('<pdx-input> :show-count is a boolean prop, bound to the number 1, which is true.');
    });

    it('true, false, null, an expression and a static attribute say nothing', () => {
        for (const t of [':loading="true"', ':loading="false"', ':loading="null"', ':loading="saving"', ':loading="saving ? true : false"', 'loading']) {
            expect(warnings(`<pdx-button ${t}>Save</pdx-button>`), t).toEqual([]);
        }
    });

    it('a file with no script is checked too', () => {
        const r = compile('<template>\n<pdx-button :loading="\'false\'">a</pdx-button>\n</template>', 'bare.pdx', [], undefined, { booleanPropsOf });
        expect(r.warnings.filter((w) => w.code === 'PDX_BOOLEAN_PROP_LITERAL')).toHaveLength(1);
    });

    it('a prop that is not boolean, and a compile without the types, say nothing', () => {
        expect(warnings('<pdx-button :variant="\'ghost\'">Save</pdx-button>')).toEqual([]);
        expect(warnings('<pdx-button :loading="\'false\'">Save</pdx-button>', false)).toEqual([]);
    });
});
