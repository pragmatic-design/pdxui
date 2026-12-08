// A typed @slot, or a @prop typed as a function, called in the script is read, then called (#1451).
//
// The rewrite turns a read of such a name into `name()`, the signal's getter, and left a call of it as
// written: `cell?.(record, col)` called the getter with the arguments and got back the function, not
// what the function draws. pdx-data-grid's cells vanished with nothing said (6 of its 16 snippet tests).
// A $signal called was already read first (`__handler()(a)`, #187); the owner's decision (2026-11-28)
// is the same rule for the names that hold a function. Any other prop or $derived called is the read
// form, `total()`, and stays as written.

import { describe, it, expect } from 'vitest';
import { rewriteAst } from '../src/compiler/signal-rewrite-ast';
import { compile } from '../src/plugin';

/** `functions` are the callables that hold a function; `values` the other callables. */
const ast = (code: string, functions: string[], values: string[] = []) =>
    rewriteAst(code, new Set(), new Set([...functions, ...values]), 'f.pdx', undefined, undefined, false, undefined, undefined, new Set(functions));

describe('a slot or a function prop called in the script', () => {
    it('is read, then called', () => {
        expect(ast('format(n);', ['format'])).toBe('format()(n);');
        expect(ast('cell?.(record, col);', ['cell'])).toBe('cell()?.(record, col);');
    });

    it('its arguments are rewritten as reads', () => {
        expect(ast('cell?.(row, count);', ['cell'], ['row', 'count'])).toBe('cell()?.(row(), count());');
    });

    it('a prop or a $derived that holds no function, called, is the read form, left as written', () => {
        expect(ast('total();', [], ['total'])).toBe('total();');
        expect(ast('cell?.(total());', ['cell'], ['total'])).toBe('cell()?.(total());');
    });

    it('a parameter of the same name shadows it, and is called as it is', () => {
        expect(ast('function f(cell) { return cell(1); }', ['cell'])).toBe('function f(cell) { return cell(1); }');
    });

    it('its own peek is left as written', () => {
        expect(ast('format.peek();', ['format'])).toBe('format.peek();');
    });

    // A prop typed as a function is a Function prop, so its default is the function itself. As an
    // Object prop core called the default as a factory, once per instance: pdx-scheduler's
    // `createId: () => string = () => crypto.randomUUID()` held ONE id, and every event it created got it.
    it('a prop typed as a function is a Function prop: its default stays the function', () => {
        const src = `<template><div>{{ id() }}</div></template>
<script>
@prop createId: () => string = () => crypto.randomUUID();
@prop onPick: ((value: string) => void) | null = null;
function id() { return createId(); }
</script>
`;
        const { code } = compile(src, '/src/ids.pdx') as { code: string };
        expect(code).toContain('createId: prop(() => crypto.randomUUID(), { type: Function })');
        expect(code).toContain('onPick: prop(null, { type: Function })');
        expect(code).toContain('return createId()();');
    });

    // A union with a function among its members, `string | ((file: File) => string)`, is an Object prop
    // (its members are of different kinds), and it was not a function name: `url(file)` was rewritten
    // as the read `url()`, the argument dropped, and the attachments panel sent its upload to a
    // function instead of a URL, with nothing said (#1695).
    it('a prop whose union has a function member, called, is read, then called', () => {
        const src = `<template><div>{{ target(1) }}</div></template>
<script>
@prop url: string | ((n: number) => string) = '';
function target(n: number) { return typeof url === 'function' ? url(n) : url; }
</script>
`;
        const { code } = compile(src, '/src/union.pdx') as { code: string };
        expect(code).toContain("return typeof url() === 'function' ? url()(n) : url();");
    });

    it('in a component: a slot and a function prop called from the script', () => {
        const src = `<template><div>{{ draw(1) }} {{ label(2) }}</div></template>
<script>
@slot cell?: (n: number);
@prop format: (n: number) => string = (n) => String(n);
function draw(n: number) { return cell?.(n); }
function label(n: number) { return format(n); }
</script>
`;
        const { code } = compile(src, '/src/probe.pdx') as { code: string };
        expect(code).toContain('return cell()?.(n);');
        expect(code).toContain('return format()(n);');
    });
});
