// A binding of a value row that follows from `row.key === sig` alone is written as a selection site
// (inline-row-selection.ts): a function of the element and of one boolean, declared once before the
// list, which the list follows for its rows. The row holds no effect and no signal for it.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { selectionSiteOf } from '../src/compiler/inline-row-selection';

function render(template: string, script = ''): string {
    const src = `<template>${template}</template>\n<script>\nlet rows = $signal([]);\nlet selected = $signal(null);\nlet other = $signal(0);\n${script}</script>\n`;
    const { code } = compile(src, 'selection.pdx', [], undefined, { production: true });
    return code.slice(code.indexOf('render:'));
}

const ROWS = (attrs: string, text = 'x') => `<ul>@for (rows as row; track row.id) {<li ${attrs}>${text}</li>}</ul>`;

describe('the statement a selection site is read from', () => {
    const site = (line: string) => selectionSiteOf(line, 'row().id');

    it('an effect over one element and the selector alone', () => {
        expect(site('effect(()=>{const __c=!!(__sel_selected.is(row().id));__el3.classList.toggle("danger",__c);});'))
            .toEqual({ el: '__el3', selector: '__sel_selected', body: 'const __c=!!(__on);__el3.classList.toggle("danger",__c);' });
    });

    it.each([
        ['another signal beside it', 'effect(()=>{__el3.classList.toggle("a",!!(__sel_selected.is(row().id)&&ctx.other()));});'],
        ['the row beside it', 'effect(()=>{__el3.classList.toggle("a",!!(__sel_selected.is(row().id)&&row().done));});'],
        ['a shared read', 'effect(()=>{__el3.classList.toggle("a",!!(__d0()));});'],
        ['another key', 'effect(()=>{__el3.classList.toggle("a",!!(__sel_selected.is(row().label)));});'],
        ['two selectors', 'effect(()=>{__el3.classList.toggle("a",!!(__sel_selected.is(row().id)||__sel_other.is(row().id)));});'],
        ['two elements', 'effect(()=>{__el3.title=__el4.title=String(__sel_selected.is(row().id));});'],
        ['a template literal', 'effect(()=>{__el3.title=`${__sel_selected.is(row().id)}`;});'],
        ['no selector', 'effect(()=>{__el3.title="x";});'],
        ['not an effect', 'bindText(__t3,()=>__sel_selected.is(row().id),0);'],
    ])('stays an effect with %s', (_, line) => {
        expect(site(line)).toBeNull();
    });

    it('does not read a name inside a string as a name', () => {
        expect(site('effect(()=>{__el3.setAttribute("data-ctx",String(__sel_selected.is(row().id)));});')?.el).toBe('__el3');
    });
});

describe('a selection in a value row', () => {
    it('is one site before the list, a selectRow in the row, and the list follows the signal', () => {
        const out = render(ROWS(':class="row.id === selected ? \'danger\' : \'\'"', '{{ row.label }}'));
        expect(out).toMatch(/const (__ss\d+)=\((__el\d+),__on\)=>\{const __c=!!\(__on\);\2\.classList\.toggle\("danger",__c\);\};/);
        expect(out, 'what the key is compared with, read by one function for the row and the list').toMatch(/const (__sr\d+)=\(\)=>ctx\.selected\(\);/);
        expect(out).toMatch(/selectRow\(__el\d+,__ss\d+,row\(\)\.id,__sr\d+\);/);
        expect(out).toMatch(/,undefined,undefined,rowSelections\(\[\[__sr\d+,__ss\d+\]\]\)\);/);
        expect(out, 'no row reads the signal in an effect: no selector is declared for it').not.toContain('__sel_selected');
        expect(out.indexOf('const __ss'), 'the site is declared before the list').toBeLessThan(out.indexOf('eachStatic('));
        expect(out).not.toContain('selector(');
        expect(out, 'the read is not lifted into a computed, as a read written in the row would be').not.toContain('computed(');
    });

    it('carries every site of the row, grouped by the signal it follows', () => {
        const out = render(ROWS(':class.on="row.id === selected" :show="row.id === selected" :style.color="row.id === other ? \'red\' : \'\'"'));
        expect(out.match(/selectRow\(/g)).toHaveLength(3);
        expect(out).toMatch(/rowSelections\(\[\[(__sr\d+),__ss\d+,__ss\d+\],\[(?!\1)__sr\d+,__ss\d+\]\]\)/);
        expect(out.match(/const __sr\d+=/g), 'one reader per signal, however many sites').toHaveLength(2);
    });

    it('keeps `@empty` in its place before the selections', () => {
        const out = render('<ul>@for (rows as row; track row.id) {<li :class.on="row.id === selected">x</li>} @empty {<li>none</li>}</ul>');
        expect(out).toMatch(/,undefined,listEmpty\(\(\)=>\{[\s\S]*\}\),rowSelections\(\[\[__sr\d+,__ss\d+\]\]\)\);/);
    });

    it('a binding that reads more than the selection keeps its effect', () => {
        const out = render(ROWS(':class.on="row.id === selected && row.done"'));
        expect(out).toContain('__sel_selected.is(row().id)');
        expect(out).not.toContain('selectRow(');
        expect(out).not.toContain('rowSelections(');
        expect(out).toMatch(/const __sel_selected=selector\(/);
    });

    it('a row that is not a value row keeps its effect: it reads its index', () => {
        const out = render('<ul>@for (rows as row, i; track row.id) {<li :class.on="row.id === selected">{{ i }}</li>}</ul>');
        expect(out).toContain('__sel_selected.is(row().id)');
        expect(out).not.toContain('selectRow(');
    });

    it('a signal read by a site and by an effect keeps the keyed selector, which answers both', () => {
        const out = render(ROWS(':class.on="row.id === selected" :title="row.id === selected"'));
        expect(out).toContain('selectRow(');
        expect(out).toContain('__sel_selected.is(row().id)');
        expect(out.match(/const __sel_selected=selector\(/g)).toHaveLength(1);
    });

    it('a list with no selection is called as before', () => {
        const out = render(ROWS('', '{{ row.label }}'));
        expect(out).not.toContain('rowSelections');
        expect(out).toMatch(/eachStatic\(\(\)=>ctx\.rows\(\),'id',\(row\)=>\{[\s\S]*\}\);/);
    });

    it('the server writes the binding into the markup, as before', () => {
        const src = `<template>${ROWS(':class.on="row.id === selected"')}</template>\n<script>\nlet rows = $signal([]);\nlet selected = $signal(null);\n</script>\n`;
        const { code } = compile(src, 'selection.pdx', [], undefined, { production: true, ssr: true });
        expect(code).not.toContain('selectRow(');
        expect(code).not.toContain('rowSelections(');
    });
});
