import { describe, expect, it } from 'vitest';
import { rewriteAst } from '../src/compiler/signal-rewrite-ast';
import { compile } from '../src/plugin';
import { parseTemplate } from '../src/parser/template';

describe('signal expressions follow JavaScript evaluation order', () => {
    it('keeps an ASI boundary before a compound write without breaking an unbraced if', () => {
        const input = 'const a = compute()\nn += item.price\nif (false) n += item.price\nreturn a + n';
        const code = rewriteAst(input, new Set(['n']), new Set(), 'asi.pdx');
        let value = 2;
        const cell = Object.assign(() => value, { peek: () => value, setRaw: (v: number) => { value = v; } });
        expect(new Function('__n', 'compute', 'item', code)(cell, () => 1, { price: 4 })).toBe(7);
    });

    it('limits a handler loop binding to the loop body', () => {
        const errors = (tail: string) => compile(`<template>
<button @click="for (const x of items) total += x; save(${tail})">Run</button>
</template>
<script>
let total = $signal(0);
const items = [1, 2];
function save(n: number) { return n; }
</script>`, 'loop.pdx').warnings.filter(w => w.code === 'PDX_UNDECLARED_REF');
        expect(errors('1')).toEqual([]);
        expect(errors('x')).toContainEqual(expect.objectContaining({ message: expect.stringContaining("'x'") }));
    });

    it.each([
        'n *= 1 + 2', 'n += false ? 3 : 4', 'n -= 1 - 2', 'n += await Promise.resolve(3)',
        'n++', '++n', 'n = 7', '[n] = [8]', '({n} = {n: 9})', 'n += 2',
        '({x: n = 1} = {})', '[n, m] = [m, n]', 'n &&= 5', 'n = m = 4',
        'n += (__v + m)', 'n += (n = 7)', 'n += await (n = 5)',
    ])('%s', async expression => {
        const code = 'const __v = 4; const result = (' + expression + '); return [result, n, m];';
        const fn = (body: string) => new Function('__n', '__m', 'return (async () => { ' + body + ' })()');
        const cell = (value: number) => Object.assign(() => value, {
            peek: () => value,
            setRaw(v: number) { value = v; },
            set(update: (v: number) => number) { value = update(value); },
        });
        const actual = rewriteAst(code, new Set(['n', 'm']), new Set(), 'integrity.pdx');
        expect(await fn(actual)(cell(2), cell(3))).toEqual(await fn('let n = 2, m = 3; ' + code)());
    });
});

it.each(['@prop $x', '@prop x$', '@model $x'])('recognises $ in %s', declaration => {
    const name = declaration.split(' ')[1];
    const result = compile(`<template>{{ ${name} }}</template>\n<script>\n${declaration}: string = 'a';\n</script>`, 'cash.pdx');
    expect(result.warnings.filter(w => w.severity === 'error')).toEqual([]);
});

describe('template binding diagnostics', () => {
    const warnings = (attr: string) => compile(`<template><input ${attr}></template>
<script>
let user = $signal({ name: 'Ada' });
let save = $signal(() => 1);
</script>`, 'contract.pdx').warnings;
    it('recommends an explicit accessor for a signal member', () => {
        expect(warnings('::value="user.name"')).toContainEqual(expect.objectContaining({
            code: 'PDX_TWO_WAY_MEMBER', hint: expect.stringContaining('get:'),
        }));
    });
    it('distinguishes a function signal from an invocation', () => {
        expect(warnings('@click="save"').map(w => w.code)).toContain('PDX_HANDLER_SIGNAL');
        expect(warnings('@click="save()"').map(w => w.code)).not.toContain('PDX_HANDLER_SIGNAL');
    });
    it('reports the same keyboard shortcut twice on an element, regardless of modifier order', () => {
        const conflict = warnings('@keydown.enter.prevent="save()" @keydown.prevent.enter="save()"');
        expect(conflict.some(w => w.code === 'PDX_DUP_SHORTCUT' && w.message.includes('Duplicate'))).toBe(true);
        for (const attrs of [
            '@keydown.enter="save()" @keydown.escape="save()"',
            '@keydown.enter="save()" @keyup.enter="save()"',
            '@keydown.capture.enter="save()" @keydown.enter="save()"',
        ]) expect(warnings(attrs).map(w => w.code)).not.toContain('PDX_DUP_SHORTCUT');
    });

    it.each(['click.ctrl', 'keydown.entr', 'click.passive.prevent'])('flags %s', event => {
        expect(warnings(`@${event}="save()"`).map(w => w.code)).toContain('PDX_EVENT_MODIFIER');
        expect(warnings('@changed.once="save()"').map(w => w.code)).not.toContain('PDX_EVENT_MODIFIER');
    });
});

it.each(['@for (items as x) { {{x}} }', '@let test = 1'])('keeps the original line of %s under minification', body => {
    const source = '<template>\n\n<div>OK</div>\n' + body + '\n</template>';
    for (const minify of [false, true]) {
        expect(() => compile(source, 'lines.pdx', [], undefined, { production: minify, minify })).toThrow(/line 4/i);
    }
});

describe.each([false, true])('dynamic attributes, production %s', production => {
    const compileTag = (attributes: string) => compile(`<template><component :is="view" ${attributes} /></template>
<script>
let view = $signal('app-view');
let name = $signal('');
function save() {}
</script>`, 'dynamic.pdx', [], undefined, { production });

    it.each(['keep-alive', '@keepAlive(3)'])('ignores a literal %s in a prop', text => {
        expect(compileTag(`:title="'${text}'"`).code).not.toContain('keepAlive: true');
    });

    it.each(['class="red"', '@save="save"', '::value="name"'])('flags unsupported %s', attribute => {
        expect(compileTag(attribute).warnings.map(w => w.code)).toContain('PDX_DYNAMIC_ATTRIBUTE');
    });

    it('rejects a write to a constant before the click', () => {
        const result = compile('<template><button @click="n++">Click</button></template>\n<script>\nconst n = 1;\n</script>',
            'constant.pdx', [], undefined, { production });
        expect(result.warnings).toContainEqual(expect.objectContaining({ code: 'PDX_HANDLER_TARGET', severity: 'error' }));
    });
});

describe('directive grammar', () => {
    it.each([
        '@for ([1] as x, x; track x) { {{ x }} }',
        '@for ([{x:1}] as {x}, x; track x) { {{ x }} }',
        '@for ([1] as x, i, j; track x) { {{ x }} }',
        '@switch (1) { @case (1) { A }',
        '@switch (1) { @default { A } @default { B } }',
        '@await (p) { A } @loading { B } @loading { C }',
        '@defer (idle) { A } @placeholder { B } @placeholder { C }',
        '{{ 1 | }}', '@let 1x = 1;', '@let x = ;',
    ])('rejects %s', source => expect(() => parseTemplate(source)).toThrow(/line/i));

    it.each([
        '@let $x = 1;', '@let x = /;/.test("a");', '@if (/[)]/.test(")")) { yes }',
        '{{ 1 /* }} */ + 2 }}', '{{ /a|b/.test("b") }}',
        '@for ([1] as number[] as x; track x) { {{ x }} }',
    ])('preserves %s', source => {
        const nodes = parseTemplate(source);
        expect(nodes).toHaveLength(1);
        if (source.startsWith('{{')) expect(nodes[0]).toMatchObject({ expr: source.slice(2, -2).trim(), pipes: [] });
        if (source.startsWith('@for')) expect(nodes[0]).toMatchObject({ items: '[1] as number[]', item: 'x' });
        if (source.includes('/;/')) expect(nodes[0]).toMatchObject({ expr: '/;/.test("a")' });
    });

    it.each(['@try { A } @catch (retry) { B }', '@await (p) { A } @error (retry) { B }',
        '@defer (idle) { A } @error (retry) { B }'])('keeps implicit retry distinct in %s', body => {
        const node = parseTemplate(body)[0];
        expect(node).toMatchObject({ errorVar: 'retry', retryVar: expect.not.stringMatching(/^retry$/) });
    });

    it.each([false, true])('validates missing references without script, production %s', production => {
        expect(compile('<template>{{ badName }}</template>', 'empty.pdx', [], undefined, { production })
            .warnings.some(w => w.code === 'PDX_UNDECLARED_REF')).toBe(true);
    });
});
