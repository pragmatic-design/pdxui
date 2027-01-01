// `@for … @sync`: every row is rendered in the task that wrote the list. Without it a change that adds
// more than 1 000 rows renders them in slices (core's list-slices.ts), which keeps the page answering
// while a large list arrives, and leaves the rows still to come out of the DOM until they settle. Code
// that reads the whole list right after the write — a measure, a print, an export — asks for `@sync`.
// It compiles to the `…Sync` form of the list's helper, whichever of the three it is: the same list
// without core's slicer, so a bundle whose lists are all `@sync` carries no slicing code.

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

/** The names a compiled module imports from core. */
const coreImports = (code: string): string[] => {
    const line = /import \{([^}]*)\} from ['"]@pdxui\/core['"]/.exec(code);
    expect(line, 'the import from @pdxui/core').not.toBeNull();
    return line![1].split(',').map((name) => name.trim());
};

describe('it compiles to the list helper that carries no slicer', () => {
    it('a reactive row: eachRowSync, with the arguments eachRow takes', () => {
        const row = '<li>{{ i }} {{ r.name }}</li>';
        const synced = built(`<ul>@for (rows as r, i; track r.id) @sync { ${row} }</ul>`);
        expect(tail(synced, 'eachRowSync')).toBe(')');
        expect(coreImports(synced)).toContain('eachRowSync');
        expect(coreImports(synced)).not.toContain('eachRow');
        const sliced = built(`<ul>@for (rows as r, i; track r.id) { ${row} }</ul>`);
        expect(tail(sliced, 'eachRow')).toBe(')');
        expect(coreImports(sliced)).not.toContain('eachRowSync');
    });

    it('a value row: eachStaticSync, after the selections its rows show', () => {
        const row = '<li :class.on="r.id === picked">{{ r.name }}</li>';
        const withSync = built(`<ul>@for (rows as r; track r.id) @sync { ${row} }</ul>`);
        expect(tail(withSync, 'eachStaticSync')).toMatch(/^,undefined,undefined,rowSelections\(.*\)\)$/);
        expect(coreImports(withSync)).not.toContain('eachStatic');
        expect(tail(built('<ul>@for (rows as r; track r.id) @sync { <li>{{ r.name }}</li> }</ul>'), 'eachStaticSync')).toBe(')');
    });

    it('a destructured binding: eachDestructuredSync', () => {
        const code = built('<ul>@for (rows as { id, name }; track id) @sync { <li>{{ name }}</li> }</ul>');
        expect(tail(code, 'eachDestructuredSync')).toBe(')');
        expect(coreImports(code)).not.toContain('eachDestructured');
    });

    it('with @empty, it is the last argument', () => {
        const code = built('<ul>@for (rows as r, i; track r.id) @sync { <li>{{ i }}</li> } @empty { <li>none</li> }</ul>');
        expect(code).toMatch(/eachRowSync\([\s\S]*,undefined,listEmpty\([\s\S]*\)\);/);
    });

    it('development compiles it the same way', () => {
        const code = compile(sfc('<ul>@for (rows as r, i; track r.id) @sync { <li>{{ i }}</li> }</ul>'), 'list.pdx').code;
        expect(tail(code, 'eachRowSync')).toBe(')');
    });

    it('a module compiled to hydrate adopts its list', () => {
        const code = compile(sfc('<ul>@for (rows as r, i; track r.id) @sync { <li>{{ i }}</li> }</ul>'), 'list.pdx', [], undefined, { production: true, hydrate: true }).code;
        expect(code).toContain('adoptList');
    });
});
