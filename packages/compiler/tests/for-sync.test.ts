// `@for … @sync`: every row is rendered in the task that wrote the list. Without it a change that adds
// more than 1 000 rows renders them in slices (core's list-slices.ts), which keeps the page answering
// while a large list arrives, and leaves the rows still to come out of the DOM until they settle. Code
// that reads the whole list right after the write — a measure, a print, an export — asks for `@sync`.
// It compiles to the last argument of the list's call, by position, whichever of the three it is.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { parseTemplate } from '../src/parser/template';

const sfc = (template: string, script = 'let rows = $signal([]); let picked = $signal(0); let shown = $signal(true);') =>
    `<template>${template}</template>\n<script>\n${script}\n</script>\n`;

const built = (template: string) => compile(sfc(template), 'list.pdx', [], undefined, { production: true }).code;

/** The arguments a list call ends with, after the row renderer: what follows the last `}` of its body. */
const tail = (code: string, helper: string): string => {
    const at = code.indexOf(`${helper}(`);
    expect(at, `${helper}( in the compiled code`).toBeGreaterThanOrEqual(0);
    const statement = code.slice(at, code.indexOf(');\n', at) + 1);
    return statement.slice(statement.lastIndexOf('}') + 1);
};

describe('the grammar', () => {
    it('reads @sync after the header, and after a transition', () => {
        const [plain] = parseTemplate('@for (xs as x; track x) @sync { <li>{{ x }}</li> }');
        const [moved] = parseTemplate("@for (xs as x; track x) @transition('fade') @sync { <li>{{ x }}</li> }");
        expect((plain as { sync?: unknown }).sync).toBe(true);
        expect((moved as { sync?: unknown }).sync).toBe(true);
    });

    it('a @for without it is not, and a longer word is not @sync', () => {
        const [node] = parseTemplate('@for (xs as x; track x) { <li>{{ x }}</li> }');
        expect((node as { sync?: unknown }).sync).toBeUndefined();
        expect(() => parseTemplate('@for (xs as x; track x) @synced { <li></li> }')).toThrow();
    });

    it('with @virtual it is a parse error that says why, in either order', () => {
        expect(() => parseTemplate('<ul>@for (xs as x; track x) @virtual @sync { <li></li> }</ul>')).toThrow(/@sync has nothing to change/);
        expect(() => parseTemplate('<ul>@for (xs as x; track x) @sync @virtual { <li></li> }</ul>')).toThrow(/@sync has nothing to change/);
    });
});

describe('it compiles to the last argument of the list', () => {
    it('a reactive row: eachRow, after the transitions and @empty', () => {
        const row = '<li>{{ i }} {{ r.name }}</li>';
        expect(tail(built(`<ul>@for (rows as r, i; track r.id) @sync { ${row} }</ul>`), 'eachRow')).toBe(',undefined,undefined,true)');
        expect(tail(built(`<ul>@for (rows as r, i; track r.id) { ${row} }</ul>`), 'eachRow')).toBe(')');
    });

    it('a value row: eachStatic, after the selections its rows show', () => {
        const row = '<li :class.on="r.id === picked">{{ r.name }}</li>';
        const withSync = tail(built(`<ul>@for (rows as r; track r.id) @sync { ${row} }</ul>`), 'eachStatic');
        expect(withSync).toMatch(/^,undefined,undefined,rowSelections\(.*\),true\)$/);
        expect(tail(built('<ul>@for (rows as r; track r.id) @sync { <li>{{ r.name }}</li> }</ul>'), 'eachStatic')).toBe(',undefined,undefined,undefined,true)');
    });

    it('a destructured binding: eachDestructured', () => {
        expect(tail(built('<ul>@for (rows as { id, name }; track id) @sync { <li>{{ name }}</li> }</ul>'), 'eachDestructured')).toBe(',undefined,undefined,true)');
    });

    it('with @empty, the option follows it', () => {
        const code = built('<ul>@for (rows as r, i; track r.id) @sync { <li>{{ i }}</li> } @empty { <li>none</li> }</ul>');
        expect(code).toMatch(/eachRow\([\s\S]*,undefined,listEmpty\([\s\S]*\),true\);/);
    });

    it('development compiles it the same way', () => {
        const code = compile(sfc('<ul>@for (rows as r, i; track r.id) @sync { <li>{{ i }}</li> }</ul>'), 'list.pdx').code;
        expect(tail(code, 'eachRow')).toBe(',undefined,undefined,true)');
    });
});
