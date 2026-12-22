import { describe, it, expect, afterEach, vi } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';
import { renderToStringWithReport } from '../src/server/render-string';
import { settle } from './render-parity-rows';

let seq = 0;
afterEach(() => document.body.replaceChildren());

async function mount(template: string, script: string, production: boolean, ssr = false): Promise<HTMLElement> {
    const name = 'integrity' + ++seq;
    const src = '<template>' + template + '</template>\n<script>\n' + script + '\n</script>';
    const { code } = compile(src, name + '.pdx', [], undefined, { production, ssr, minify: production });
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)(core);
    const tag = 'app-' + name;
    if (ssr) {
        const { html } = renderToStringWithReport(() => new Function('html', 'return html`<' + tag + '></' + tag + '>`')(core.html));
        const box = document.createElement('template');
        box.innerHTML = html;
        return box.content.firstElementChild as HTMLElement;
    }
    const el = document.body.appendChild(document.createElement(tag));
    await settle();
    return el;
}

describe.each([false, true])('template scopes, production %s', production => {
    it.each([
        "run([() => save.execute('a')])",
        "run([value => save.execute(value)])",
        "confirm({ buttons: [{ run: () => save.execute('a') }] })",
        "confirm({ buttons: [{ run(value) { save.execute(value) } }] })",
    ])('executes a callback in literal options through %s', async handler => {
        const el = await mount(`<button @click="${handler}">{{ saved }}</button>`, `
let saved = $signal('');
function run(callbacks) { callbacks[0]('a'); }
function confirm(options) { options.buttons[0].run('a'); }
@action save(dto: string) with { agent: 'Save the draft', consequential: true } {
    saved = dto;
}`, production);
        const button = el.querySelector('button')!;
        expect(button.textContent).toBe('');
        button.click();
        await settle();
        expect(button.textContent).toBe('a');
    });

    it.each(["onOk: () => save.execute('a')", "onOk() { save.execute('a') }"])('executes a confirmed action through %s', async callback => {
        const el = await mount(`<button @click="confirm({ ${callback} })">{{ saved }}</button>`, `
let saved = $signal('');
function confirm(options) { options.onOk(); }
@action save(dto: string) with { agent: 'Save the draft', consequential: true } {
    saved = dto;
}`, production);
        const button = el.querySelector('button')!;
        expect(button.textContent).toBe('');
        button.click();
        await settle();
        expect(button.textContent).toBe('a');
    });

    it.each(['computed', 'ctx', 'total'])('isolates @let %s from helpers and later bindings', async name => {
        const el = await mount(`@let ${name} = n * 2; <b>{{ ${name} }}</b>
            @let ${name} = ${name} + 1; <button @click="n++">{{ ${name} }}</button>`, 'let n = $signal(2);', production);
        const read = () => [...el.querySelectorAll('b,button')].map(e => e.textContent);
        expect(read()).toEqual(['4', '5']);
        el.querySelector('button')!.click();
        await settle();
        expect(read()).toEqual(['6', '7']);
    });
    it.each([
        ['({ detail: amount }) => n += amount', '5'],
        ['v => n += v.detail', '5'],
        ['e => { if (e.detail) n++; }', '3'],
        ['e => { const step = e.detail; n += step; }', '5'],
        ['n **= 3', '8'],
    ])('click %s', async (expr, expected) => {
        const el = await mount(`<button @click="${expr}">{{ n }}</button>`, 'let n = $signal(2);\nconst amount = 100;', production);
        const button = el.querySelector('button')!;
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 3 }));
        expect(button.textContent).toBe(expected);
    });

    it('updates @let across two truthy values without remounting', async () => {
        const el = await mount('@let item = user; @if (item) { <button @click="swap">{{ item.name }}</button> }',
            "let user = $signal({ name: 'Ada' });\nfunction swap() { user = { name: 'Bob' }; }", production);
        const button = el.querySelector('button')!;
        expect(button.textContent).toBe('Ada');
        button.click();
        expect(el.querySelector('button')).toBe(button);
        expect(button.textContent).toBe('Bob');
    });

    it('preserves sibling properties with an immutable accessor', async () => {
        const el = await mount('<input ::value="{ get: () => user.name, set: v => user = { ...user, name: v } }"><output>{{ user.id }}-{{ user.name }}</output>',
            "let user = $signal({ id: 7, name: 'Ada' });", production);
        const input = el.querySelector('input')!;
        expect(input.value).toBe('Ada');
        input.value = 'Bob';
        input.dispatchEvent(new Event('input'));
        expect(el.querySelector('output')!.textContent).toBe('7-Bob');
    });

    it('uses native once before key and self filters', async () => {
        const el = await mount('<button @keydown.enter.once="n++" @click.self.once="n++"><span></span>{{ n }}</button>',
            'let n = $signal(0);', production);
        const button = el.querySelector('button')!;
        for (const key of ['a', 'Enter']) button.dispatchEvent(new KeyboardEvent('keydown', { key }));
        el.querySelector('span')!.click();
        button.click();
        expect(button.textContent).toBe('0');
    });

    it('keeps @let local to one keyed row, including after replacement and reorder', async () => {
        const el = await mount(`@for (items as x; track x.id) {
            @let y = x.value * 2;
            <button @click="picked = y">{{ y }}</button>
        }<output>{{ picked }}</output>`,
        'let picked = $signal(0);\nlet items = $signal([{id:1,value:1},{id:2,value:2}]);\nfunction swap() { items = [items[1], {id:1,value:3}]; }\n@expose swap;', production);
        const buttons = Array.from(el.querySelectorAll('button'));
        const pick = (button: HTMLElement) => { button.click(); return el.querySelector('output')!.textContent; };
        expect(buttons.map(pick)).toEqual(['2', '4']);
        (el as HTMLElement & { swap(): void }).swap();
        expect(el.querySelector('button')).toBe(buttons[1]);
        expect(buttons.map(pick)).toEqual(['6', '4']);
        expect(buttons.map(b => b.textContent)).toEqual(['6', '4']);
    });
});

it('reports both indices of duplicate keys in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
        await mount('@for (numbers as n; track n) { <span>{{ n }}</span> }',
            'const numbers = [4, 5, 4];', false);
        expect(warn).toHaveBeenCalledWith(expect.stringMatching(/Duplicate key "4".*indices 0 and 2/));
    } finally {
        warn.mockRestore();
    }
});

it('uses the current callback for an explicit signal call', async () => {
    const el = await mount('<button @click="save()">{{ n }}</button>',
        'let n = $signal(0);\nlet save = $signal(() => n++);\nfunction swap() { save = () => n += 3; }\n@expose swap;', true);
    el.querySelector('button')!.click();
    expect(el.textContent).toBe('1');
    (el as HTMLElement & { swap(): void }).swap();
    el.querySelector('button')!.click();
    expect(el.textContent).toBe('4');
});

describe.each(['dev', 'production', 'ssr'])('literal values in %s', mode => {
    it('preserves significant whitespace and literal placeholder names', async () => {
        const host = await mount(`<p>{{ 'A  B'.length }}</p><textarea>one
  two</textarea><input value="A  B"><span>__PDX_PRESERVE_12__</span>`, '', mode !== 'dev', mode === 'ssr');
        expect(host.querySelector('p')!.textContent).toBe('4');
        expect(host.querySelector('textarea')!.value).toBe('one\n  two');
        expect(host.querySelector('input')!.value).toBe('A  B');
        expect(host.querySelector('span')!.textContent).toBe('__PDX_PRESERVE_12__');
    });

    it.each([
        ["@switch ('x') { @case ('_') { A } }", ''],
        ["@switch ('_') { @case ('_') { A } @default { B } }", 'A'],
        ["@switch ('__proto__') { @case ('__proto__') { A } @default { B } }", 'A'],
        ["@for (items as item; track item) { <span>{{ 'ctx.foo' }}|{{ foo }}|{{ 'ctx.foo()' }}</span> }", 'ctx.foo|x|ctx.foo()'],
    ])('%s', async (template, expected) => {
        const host = await mount(template, "let items = $signal([1]);\nlet foo = $signal('x');", mode !== 'dev', mode === 'ssr');
        expect(host.textContent?.trim()).toBe(expected);
    });
});
