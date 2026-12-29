import { describe, expect, it } from 'vitest';
import { compile } from '../src/plugin';

const button = '<pdx-button :action="archive" :action-arg="true">Archive</pdx-button>';
const source = (markup: string, type = 'number', script = '') => `<template>
${markup}
</template>
<script>
${script}
@action archive(id: ${type}) { await Promise.resolve(id); }
</script>`;

describe.each([false, true])('action arguments (production %s)', production => {
    function check(file: string) {
        return compile(file, 'archive.pdx', [], undefined, { production }).warnings
            .filter(w => w.code === 'PDX_ACTION_ARG_TYPE');
    }

    it('points to the mismatched argument on the right button, in either attribute order', () => {
        const file = source(`<pdx-button :action="archive" :action-arg="7"></pdx-button>
@if (true) {
  <pdx-button
    :action-arg="true"
    :action="archive"></pdx-button>
}`);
        expect(check(file)).toEqual([expect.objectContaining({
            severity: 'error', line: 5, column: 5, message: expect.stringContaining('archive'),
        })]);
    });

    it('allows a slotted or imperatively configured button and still validates explicit inputs', () => {
        const bare = '<pdx-button :action="archive" />';
        const script = "@host host;\nfunction configure() { host.querySelector('pdx-button').actionArg = 7; }";
        expect(check(source(bare, 'number', script))).toEqual([]);
        expect(check(source('<x-panel><pdx-button slot="footer" :action="archive" /></x-panel>'))).toEqual([]);
        expect(check(source(button, 'number', script))).toHaveLength(1);
        expect(check(source(`<x-panel>${bare}</x-panel>`))).toEqual([]);
        expect(check(source(`<x-panel>${button}</x-panel>`))).toHaveLength(1);
        expect(check(source(`<x-panel><div>${bare}</div></x-panel>${bare}`))).toHaveLength(2);
        expect(check(source(bare, 'number', "// host.querySelector('pdx-button').actionArg = 7;"))).toHaveLength(1);
    });

    it.each([
        "document.getElementById('first')!.actionArg = 7;",
        "host.closest('pdx-button#first').actionArg = 7;",
        "host.querySelectorAll('#first').forEach(button => button.actionArg = 7);",
        "const buttons = host.querySelectorAll('#first'); buttons.forEach(b => { b.actionArg = 7; });",
        "for (const b of host.querySelectorAll('#first')) b.actionArg = 7;",
        "const buttons = host.querySelectorAll('#first'); for (let b of buttons) { b.actionArg = 7; }",
    ])('tracks DOM writes without hiding other required arguments: %s', body => {
        const bare = '<pdx-button id="first" :action="archive" />';
        const script = '@host host;\nfunction configure() { ' + body + ' }';
        expect(check(source(bare, 'number', script))).toEqual([]);
        expect(check(source(bare.replace('first', 'second'), 'number', script))).toHaveLength(1);
        expect(check(source(button, 'number', script))).toHaveLength(1);
    });

    it('keeps missing arguments visible on unrelated buttons', () => {
        const bare = '<pdx-button id="second" :action="archive" />';
        const script = "@host host;\nfunction configure() { host.querySelector('#first').actionArg = 7; }";
        expect(check(source(bare, 'number', script))).toHaveLength(1);
        expect(check(source(bare.replace('second', 'first'), 'number', script))).toEqual([]);
        expect(check(source(bare, 'number', "function configure(model) { document.querySelector('input'); model.actionArg = 7; }"))).toHaveLength(1);
    });

    it('checks annotated inputs and literal values', () => {
        expect(check(source(button.replace('true', 'ready'), 'number', '@prop ready: boolean = true;'))).toHaveLength(1);
        expect(check(source(button.replace('true', '-7').replace('action-arg', 'actionArg'), 'string'))).toHaveLength(1);
        expect(check(source(button.replace('true', "'false'"), 'boolean'))).toHaveLength(1);
        expect(check(source(button.replace('true', 'ready'), 'string', 'let ready = $signal<boolean>(true);'))).toHaveLength(1);
    });

    it('points to a missing required primitive input and leaves optional or imperative bindings alone', () => {
        const bare = '<pdx-button :action="archive">Archive</pdx-button>';
        expect(check(source(bare))).toEqual([expect.objectContaining({
            severity: 'error', line: 2, column: 13, message: expect.stringContaining(':action-arg'),
        })]);
        expect(check(source(bare).replace('id: number', 'id?: number'))).toEqual([]);
        expect(check(source(bare, 'number = 1'))).toEqual([]);
        expect(check(source(bare, 'number | null'))).toEqual([]);
        expect(check(source(bare.replace(':action=', ':ref="handle" :action='), 'number', 'let handle = $signal(null);'))).toEqual([]);
        expect(check(source(bare.replace(':action=', 'action-arg="7" :action=')))).toEqual([]);
        expect(check(source(bare.replace(':action=', 'title=\'example :action-arg="7"\' :action=')))).toHaveLength(1);
    });

    it('leaves unresolved types, expressions, other controls and locally shadowed actions alone', () => {
        expect(check(source(button, 'boolean'))).toEqual([]);
        expect(check(source(button, 'boolean | number'))).toEqual([]);
        expect(check(source(button, 'unknown'))).toEqual([]);
        expect(check(source(button.replace('true', 'Number(true)')))).toEqual([]);
        expect(check(source(button.replaceAll('pdx-button', 'my-button')))).toEqual([]);
        expect(check(source(`<!-- ${button} -->`))).toEqual([]);
        expect(check(source(`@for ([] as archive; track archive) { ${button} }`))).toEqual([]);
        expect(check(source(`@await (Promise.resolve(1) as archive) { ${button} }`))).toEqual([]);
        expect(check(source(`@if (true) { @let archive = null; ${button} }\n${button}`))).toHaveLength(1);
    });
});
