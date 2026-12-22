// `@action … with { agent: '…' }` (#502, decision 31): an agent has no capability a person does not. An
// action an agent may call must be run by a control of the template — a `:action="name"` binding, or a
// handler that calls `name.execute(…)` or `name(…)` — or it is PDX_AGENT_ACTION_UNBOUND on its line.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';

const AGENT = "@action save(dto: string) with { agent: 'Save the draft', consequential: true } {\n  await Promise.resolve(dto);\n}";
const file = (template: string, action = AGENT) =>
    `<template>${template}</template>\n<script>\nlet draft = $signal('');\n${action}\n</script>\n`;
const unbound = (template: string, action?: string) =>
    compile(file(template, action), 'editor.pdx').warnings.filter((w) => w.code === 'PDX_AGENT_ACTION_UNBOUND');

describe('an @action with agent needs a control a person can use', () => {
    it.each([
        "run([() => save.execute('a')])",
        "confirm({ buttons: [{ run: () => save.execute('a') }] })",
        "confirm({ onOk() { save.execute('a') } })",
        "confirm({ get label() { return draft }, set label(value) { draft = value }, onOk() { save.execute(draft) } })",
        "confirm({ save() { save.execute(draft) } })",
        "confirm({ buttons: [{ run(value) { save.execute(value) } }] })",
        "confirm({ onOk() { const value = draft; save.execute(value) } })",
    ])('accepts a control with inline options and no diagnostics: %s', body => {
        const source = file(`<button @click="${body}">{{ draft }}</button>`, AGENT + '\nfunction run(callbacks) { callbacks[0](); }');
        for (const production of [false, true]) {
            expect(compile(source, 'editor.pdx', [], undefined, { production }).warnings).toEqual([]);
        }
    });

    it('checks references inside methods and computed keys, and keeps array callbacks scoped', () => {
        const check = (body: string) => compile(file(`<button @click="${body}">Save</button>`), 'editor.pdx').warnings;
        const unknown = check('confirm({ [missingKey]() { save.execute(missingValue) } })');
        expect(unknown.filter(w => w.code === 'PDX_UNDECLARED_REF').map(w => w.message)).toEqual([
            expect.stringContaining("'missingKey'"), expect.stringContaining("'missingValue'"),
        ]);
        const missing = check('confirm({ onOk() { const value = onOk; save.execute(value) } })');
        expect(missing.find(w => w.code === 'PDX_UNDECLARED_REF')?.message).toContain("'onOk'");
        for (const body of [
            'confirm({ buttons: [{ run: save => save.execute(draft) }] })',
            'confirm({ buttons: [{ run(save) { save.execute(draft) } }] })',
            'const unused = [() => save.execute(draft)]',
            'confirm([() => { const later = () => save.execute(draft) }])',
        ]) expect(check(body).map(w => w.code)).toEqual(['PDX_AGENT_ACTION_UNBOUND']);
    });

    it('recognises callbacks in options passed to a call, preserving their lexical scope', () => {
        const run = (body: string) => unbound(`<button @click="${body}">Save</button>`);
        expect(run("confirm({ onOk: () => save.execute('a') })")).toEqual([]);
        expect(run('confirm({ onOk: function () { save.execute(draft) } })')).toEqual([]);
        expect(run('confirm({ onOk() { save.execute(draft) } })')).toEqual([]);
        expect(run('confirm({ onOk: save => save.execute(draft) })')).toHaveLength(1);
        expect(run('confirm({ onOk(save) { save.execute(draft) } })')).toHaveLength(1);
        expect(run('const unused = { onOk: () => save.execute(draft) }')).toHaveLength(1);
        expect(run('confirm({ onOk: () => { const later = () => save.execute(draft) } })')).toHaveLength(1);
    });

    it('recognises a confirmation callback but not a shadow or an unused closure', () => {
        const script = AGENT + '\nfunction ask() { return Promise.resolve(true); }';
        const run = (body: string) => unbound(`<button @click="${body}">Save</button>`, script);
        expect(run('ask().then(() => save.execute(draft))')).toEqual([]);
        expect(run('ask().then(save => save.execute(draft))')).toHaveLength(1);
        expect(run('const later = () => save.execute(draft)')).toHaveLength(1);
    });

    it('with no control in the template it is PDX_AGENT_ACTION_UNBOUND, an error on the @action line', () => {
        const [w, ...rest] = unbound('<p>{{ draft }}</p>');
        expect(rest).toEqual([]);
        expect(w).toMatchObject({ severity: 'error', line: 4 });
        expect(w.message).toContain('save');
    });

    it('control — a <pdx-button :action="save"> runs it', () => {
        expect(unbound('<pdx-button :action="save" :action-arg="draft">Save</pdx-button>')).toEqual([]);
    });

    it('control — a handler that calls save.execute(…) runs it', () => {
        expect(unbound('<button @click="save.execute(draft)">Save</button>')).toEqual([]);
    });

    it('control — a handler that calls save(…) runs it', () => {
        expect(unbound('<form @submit.prevent="save(draft)"><button>Save</button></form>')).toEqual([]);
    });

    it("control — a handler holding the other quote, save.execute('x'), runs it", () => {
        expect(unbound('<button @click="save.execute(\'x\')">Save</button>')).toEqual([]);
    });

    it('a control inside a block counts too', () => {
        expect(unbound('@if (draft) { <pdx-button :action="save">Save</pdx-button> }')).toEqual([]);
    });

    it('a name that only contains the action\'s is not a control of it', () => {
        expect(unbound('<button @click="autosave.execute(draft)">x</button>')).toHaveLength(1);
    });

    it('an action without agent is not checked', () => {
        expect(unbound('<p>{{ draft }}</p>', '@action save(dto: string) { await Promise.resolve(dto); }')).toEqual([]);
    });
});

it('recognises a uniquely defined handler without counting comments, nested functions or shadowing', () => {
    const button = '<button @click="submit">Save</button>';
    const handler = (body: string) => AGENT + '\nfunction submit() { ' + body + ' }';
    expect(unbound(button, handler('save.execute(draft);'))).toEqual([]);
    expect(unbound(button, handler("console.log('save.execute(draft)');"))).toHaveLength(1);
    expect(unbound(button, handler('function later() { save.execute(draft); }'))).toHaveLength(1);
    expect(unbound(button, handler('const save = () => {}; save();'))).toHaveLength(1);
    expect(unbound('<button @click="() => save.execute(draft)">Save</button>')).toEqual([]);
    expect(unbound('<button @click="log(\'save.execute(draft)\')">Save</button>')).toHaveLength(1);
});

// `__PDX_DEVTOOLS__.actions()` (#298): a development build registers every @action with its parameter's
// schema; a production build emits nothing for it.
describe('an @action in a development build is registered with the devtools', () => {
    const code = (action: string, production?: boolean) =>
        compile(file('<p>{{ draft }}</p>', action), 'editor.pdx', [], undefined, { production }).code;

    it('with its name and its parameter\'s schema', () => {
        const out = code('@action remove(id: number) { return id; }');
        expect(out).toContain('devAction(remove, "remove", {"type":"number"});');
        expect(out).toMatch(/import \{[^}]*\bdevAction\b[^}]*\} from '@pdxui\/core'/);
    });

    it('an object parameter is an object schema; no input, or a named type, is {}', () => {
        expect(code('@action save(d: { title: string; done?: boolean }) { return d; }'))
            .toContain('devAction(save, "save", {"type":"object","properties":{"title":{"type":"string"},"done":{"type":"boolean"}},"required":["title"]});');
        expect(code('@action reload() { return 1; }')).toContain('devAction(reload, "reload", {});');
        expect(code('@action put(t: Ticket) { return t; }')).toContain('devAction(put, "put", {});');
    });

    it('a production build emits nothing for it, agent or not', () => {
        for (const action of ['@action remove(id: number) { return id; }', AGENT]) {
            const out = code(action, true);
            expect(out).not.toContain('devAction');
        }
    });
});
