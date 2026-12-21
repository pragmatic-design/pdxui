// Content inside a component with no slot is PDX_CONTENT_NOT_RENDERED (#1996). `<pdx-badge>3</pdx-badge>`
// left a bare, unstyled "3" beside an empty badge, which reads `value`; nothing said so.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { ComponentResolver } from '../src/component-resolver';

const resolver = new ComponentResolver();
resolver.registerUiManifest();
const slotlessTags = resolver.slotlessTags();
const propsOf = (tag: string) => resolver.propsOf(tag);

function warnings(template: string, withTags = true) {
    const source = `<template>\n${template}\n</template>\n<script>\n  let count = $signal(3);\n</script>`;
    return compile(source, 'content.pdx', [], undefined, withTags ? { slotlessTags, propsOf } : undefined)
        .warnings.filter((w) => w.code === 'PDX_CONTENT_NOT_RENDERED');
}

describe('PDX_CONTENT_NOT_RENDERED', () => {
    it('the resolver knows which components have no slot, and leaves out a hand-written element', () => {
        expect(slotlessTags.has('pdx-badge')).toBe(true);
        expect(slotlessTags.has('pdx-button')).toBe(false);
        expect(slotlessTags.has('pdx-select')).toBe(false); // its snippets are slots
    });

    it('text inside pdx-badge, at its line, with the props to use', () => {
        const [w] = warnings('<p>a</p>\n<pdx-badge>3</pdx-badge>');
        expect(w?.message).toBe('<pdx-badge> has no slot: the content written inside it is not rendered in it.');
        expect(w?.hint).toBe('Give it through `value` or `label`: <pdx-badge :value="…"></pdx-badge>.');
        expect(w?.line).toBe(3);
    });

    it('an interpolation, an element and a block are content too', () => {
        expect(warnings('<pdx-badge>{{ count }}</pdx-badge>')).toHaveLength(1);
        expect(warnings('<pdx-spinner><span>Loading</span></pdx-spinner>')).toHaveLength(1);
        expect(warnings('<pdx-badge>@if (count) {<b>x</b>}</pdx-badge>')).toHaveLength(1);
    });

    it('said once per tag in a file', () => {
        expect(warnings('<pdx-badge>1</pdx-badge>\n<pdx-badge>2</pdx-badge>')).toHaveLength(1);
    });

    it('empty, whitespace, a comment and a self-closing tag say nothing', () => {
        for (const t of ['<pdx-badge></pdx-badge>', '<pdx-badge>\n  </pdx-badge>', '<pdx-badge><!-- later --></pdx-badge>',
            '<pdx-badge :value="count" />', '<!-- <pdx-badge>3</pdx-badge> -->']) {
            expect(warnings(t), t).toEqual([]);
        }
    });

    it('a component with a slot, and content beside the badge, say nothing', () => {
        expect(warnings('<pdx-button>Save</pdx-button>')).toEqual([]);
        expect(warnings('<span><pdx-badge :value="count"></pdx-badge> unread</span>')).toEqual([]);
    });

    it('a file with no script is checked too', () => {
        const r = compile('<template>\n<pdx-badge>3</pdx-badge>\n</template>', 'bare.pdx', [], undefined, { slotlessTags, propsOf });
        expect(r.warnings.filter((w) => w.code === 'PDX_CONTENT_NOT_RENDERED')).toHaveLength(1);
    });

    it('a compile without the set says nothing', () => {
        expect(warnings('<pdx-badge>3</pdx-badge>', false)).toEqual([]);
    });
});
