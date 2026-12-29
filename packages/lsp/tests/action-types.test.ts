// `@action save(dto: Dto) { … }` is typed in the editor (#501): the projection declares `save` as
// core's `Mutation`, its input the parameter's type and its data what the body returns, so a wrong
// `execute()` argument is a TypeScript error. The body stays where it is written and is checked there.

import { describe, it, expect, beforeAll } from 'vitest';
import { join } from 'path';
import { pathToFileURL } from 'url';
import { parseTemplate } from '@pdxui/compiler';
import { PdxTsService } from '../src/utils/ts-service';
import { buildVirtualFile } from '../src/utils/virtual-file';
import { getTsDiagnostics } from '../src/capabilities/ts-diagnostics';

const ROOT = join(__dirname, '..', '..', '..');
// Inside a package that depends on @pdxui/core, which the projection's type comes from.
const URI = pathToFileURL(join(ROOT, 'packages', 'showcase', 'src', 'x.pdx')).href;
const svc = new PdxTsService(ROOT);

/** The TS diagnostics of a .pdx, each with the text it points at. */
function diagnose(script: string, template = '<p>x</p>'): { code: string; at: string }[] {
    const source = `<template>${template}</template>\n<script>\n${script}\n</script>\n`;
    const scriptStart = source.indexOf('<script>\n') + '<script>\n'.length;
    const vf = buildVirtualFile(script, scriptStart, parseTemplate(template, 1), template, '<template>'.length);
    return getTsDiagnostics(svc, URI, vf, source).map((d) => {
        const lines = source.split('\n');
        const line = lines[d.range.start.line];
        return { code: String(d.code), at: line.slice(d.range.start.character, d.range.end.character) };
    });
}

const DTO = 'interface Dto { name: string }';

beforeAll(() => { diagnose('let x = $signal(1);'); }, 60_000);

describe('@action in the editor', () => {
    it('checks omitted structural inputs on the action while respecting nullable and imperatively supplied inputs', () => {
        const save = DTO + '\n@action save(dto: Dto) { return dto.name; }\nconst send = save;';
        const button = '<pdx-button :action="send" />';
        expect(diagnose(save, button)).toEqual([{ code: 'ts(2345)', at: 'send' }]);
        for (const extra of ['action-arg="draft"', ':ref="handle"', ':actionArg="draft"']) {
            expect(diagnose(save + '\nlet handle = $signal(null); const draft = { name: "Ada" };', button.replace('/>', extra + ' />'))).toEqual([]);
        }
        for (const params of ['', 'dto?: Dto', 'dto: Dto | null', 'dto: Dto = { name: "a" }']) {
            expect(diagnose(DTO + '\n@action send(' + params + ') { return 1; }', button)).toEqual([]);
        }
        expect(diagnose(save, `<pdx-button title='use :action-arg="value"' :action="send" />`)).toHaveLength(1);
    });

    it('allows the receiving slot or host to set actionArg', () => {
        const save = '@action save(id: number) { return id; }';
        expect(diagnose(save, '<x-panel><pdx-button :action="save" /></x-panel>')).toEqual([]);
        expect(diagnose(save, '<x-panel><div><pdx-button :action="save" /></div></x-panel>')).toHaveLength(1);
        expect(diagnose(save, '<x-panel><pdx-button slot="footer" :action="save" /></x-panel>')).toEqual([]);
        expect(diagnose(save + "\nfunction init() { const btn = document.querySelector<HTMLElement & { actionArg: number }>('pdx-button'); if (btn) btn.actionArg = 7; }", '<pdx-button :action="save" />')).toEqual([]);
    });

    it('still checks the other button when the host assigns by id', () => {
        const script = "@action save(id: number) { return id; }\nfunction init() { const btn = document.querySelector<HTMLElement & { actionArg: number }>('#first'); if (btn) btn.actionArg = 7; }";
        expect(diagnose(script, '<pdx-button id="first" :action="save" /><pdx-button id="second" :action="save" />')).toHaveLength(1);
    });

    it('checks structural inputs through aliases and maps the error to the button argument', () => {
        const script = `${DTO}\n@action save(dto: Dto) { return dto.name; }\nconst send = save; const draft = { name: 7 };`;
        expect(diagnose(script, '<pdx-button :action-arg="draft" :action="send" />')).toEqual([
            { code: 'ts(2345)', at: 'draft' },
        ]);
        expect(diagnose(script, `<pdx-button :action="send" :action-arg="{ name: 'ok' }" />`)).toEqual([]);
    });

    it('checks a typed reference with an optional action and a structural input', () => {
        const script = DTO + '\nlet editor = $signal<{ save: { execute: (value: Dto) => void } } | null>(null);';
        const tpl = (value: string) => `<x-editor :ref="editor" /><pdx-button :action="editor?.save" :action-arg="${value}" />`;
        expect(diagnose(script, tpl('1'))).toEqual([{ code: 'ts(2345)', at: '1' }]);
        expect(diagnose(script, tpl("{ name: 'Ada' }"))).toEqual([]);
    });

    it('uses the row in scope for the argument and the action, with either quote style', () => {
        const script = `${DTO}\n@action save(dto: Dto) { return dto.name; }\nconst rows = [{ save, id: 1, dto: { name: 'ok' } }];`;
        const button = (arg: string) => `@for (rows as row; track row.id) { <pdx-button :action='row.save' :actionArg='${arg}' /> }`;
        expect(diagnose(script, button('row.id'))).toEqual([{ code: 'ts(2345)', at: 'row.id' }]);
        expect(diagnose(script, button('row.dto'))).toEqual([]);
    });

    it('ignores binding-like text inside other attributes and unrelated components', () => {
        const script = `${DTO}\n@action save(dto: Dto) { return dto.name; }`;
        expect(diagnose(script, `<pdx-button title='use :action="save"' :action-arg="1" /><x-widget :action="save" :action-arg="1" />`)).toEqual([]);
    });

    it("execute() takes the parameter's type: a number for a Dto is an error", () => {
        const found = diagnose(`${DTO}\n@action save(dto: Dto) { return dto.name.length; }\nfunction go() { save.execute(1); }`);
        expect(found.map((f) => f.at)).toEqual(['1']);
    });

    it("control — a Dto reads, and data() is what the body returns", () => {
        expect(diagnose(`${DTO}\n@action save(dto: Dto) { return dto.name.length; }\nfunction go() { save.execute({ name: 'a' }); const n: number | undefined = save.data(); return n; }`)).toEqual([]);
    });

    it('the body is checked where it is written', () => {
        const found = diagnose(`${DTO}\n@action save(dto: Dto) {\n  return dto.nope;\n}`);
        expect(found.map((f) => f.at)).toEqual(['nope']);
    });

    it('with when and with, and a { signal }, the name is still the action', () => {
        expect(diagnose(`${DTO}\nlet ok = $signal(true);\n@action save(dto: Dto, { signal }) when ok with { concurrency: 'drop' } { signal.aborted; return 1; }\nfunction go() { save.cancel(); save.enabled(); save.execute({ name: 'a' }); }`)).toEqual([]);
    });
});
