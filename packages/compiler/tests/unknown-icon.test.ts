// An icon name the set does not publish is PDX_UNKNOWN_ICON (#1996). It imported nothing and drew an
// empty icon, with a console warning in development only (#1029): `pdx check` passed it.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { ComponentResolver } from '../src/component-resolver';

const resolver = new ComponentResolver();
resolver.registerUiManifest();
const icons = { iconNames: resolver.iconNames(), iconPropsOf: (tag: string) => resolver.iconPropsOf(tag) };

function warnings(template: string, withIcons = true) {
    const source = `<template>\n${template}\n</template>\n<script>\n  let n = $signal('x');\n</script>`;
    return compile(source, 'icons.pdx', [], undefined, withIcons ? icons : undefined).warnings.filter((w) => w.code === 'PDX_UNKNOWN_ICON');
}

describe('PDX_UNKNOWN_ICON', () => {
    it('the resolver knows the set it imports from', () => {
        expect(resolver.iconNames().has('refresh')).toBe(true);
        expect(resolver.iconNames().has('refresh-cw')).toBe(false);
    });

    it('a name the set does not have, on pdx-icon, at its line, with the names near it', () => {
        const [w] = warnings('<p>a</p>\n<pdx-icon name="refresh-cw"></pdx-icon>');
        expect(w?.message).toBe('The icon "refresh-cw" is not in the pragmatic set: nothing is drawn.');
        expect(w?.line).toBe(3);
        expect(w?.hint).toMatch(/^Did you mean refresh, /);
        expect(w?.hint).toContain('rotate-cw');
    });

    it('a component prop the manifest marks as an icon name is checked too', () => {
        expect(warnings('<pdx-fab icon="pencill"></pdx-fab>')).toHaveLength(1);
    });

    it('a name the set has, a bound name, and an icon of another set say nothing', () => {
        expect(warnings('<pdx-icon name="refresh"></pdx-icon>')).toEqual([]);
        expect(warnings('<pdx-icon :name="n"></pdx-icon>')).toEqual([]);
        expect(warnings('<pdx-icon set="lucide" name="refresh-cw"></pdx-icon>')).toEqual([]);
        expect(warnings('<pdx-icon :set="n" name="refresh-cw"></pdx-icon>')).toEqual([]);
    });

    it('an icon in an HTML comment is not drawn, and says nothing', () => {
        expect(warnings('<!-- <pdx-icon name="refresh-cw"></pdx-icon> -->')).toEqual([]);
    });

    it('a name with nothing near it lists none', () => {
        expect(warnings('<pdx-icon name="qqqqqqqqqqqq"></pdx-icon>')[0]?.hint).toBe("The set's names: getPragmaticIconNames() from '@pdxui/ui/icon/pragmatic-icons'.");
    });

    it('a file with no script is checked too', () => {
        const r = compile('<template>\n<pdx-icon name="refresh-cw"></pdx-icon>\n</template>', 'bare.pdx', [], undefined, icons);
        expect(r.warnings.filter((w) => w.code === 'PDX_UNKNOWN_ICON')).toHaveLength(1);
    });

    it('a compile without the set says nothing: it cannot know', () => {
        expect(warnings('<pdx-icon name="refresh-cw"></pdx-icon>', false)).toEqual([]);
    });
});
