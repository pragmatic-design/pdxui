// A $signal whose initial value reads a top-level local of the script.
//
// Such a signal cannot be declared before the body: the local it reads is declared there. Emitted
// after the WHOLE body, a top-level statement written after it, and reading it, would run in its
// temporal dead zone — `Cannot access '__theme' before initialization` at mount, naming an internal
// the author never wrote. Reading the late signal only from something lazy, a $derived or a
// function, does not show it.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { dependencyOrder, lateSignals } from '../src/compiler/setup-signal-placement';

function at(code: string, needle: string): number {
    const i = code.indexOf(needle);
    expect(i, `not in the output: ${needle}`).toBeGreaterThan(-1);
    return i;
}

describe('placing chains of late declarations', () => {
    const chain = Array.from({ length: 200 }, (_, i) => ({
        name: 's' + i,
        initialExpr: i ? 's' + (i - 1) : 'seed',
    })).reverse();

    it('follows reverse dependencies without reading every initializer at each level', () => {
        let reads = 0;
        const input = chain.map(s => ({ name: s.name, get initialExpr() { reads++; return s.initialExpr; } }));
        const late = lateSignals(input, new Set(['seed']));
        expect(late).toEqual(new Set(chain.map(s => s.name)));
        expect(reads).toBeLessThanOrEqual(chain.length);
    });

    it('orders a deep chain without rescanning the declarations on every pass', () => {
        let reads = 0;
        const input = chain.map(s => ({ name: s.name, get initialExpr() { reads++; return s.initialExpr; } }));
        expect(dependencyOrder(input).map(s => s.name)).toEqual(chain.map(s => s.name).reverse());
        expect(reads).toBeLessThanOrEqual(chain.length);
    });

    it('keeps source order within each level, then leaves cycles and their dependents in order', () => {
        const input = [['x', 'y'], ['a', 'd'], ['b', 'c'], ['z', 'x'], ['c', 'c'], ['d', 'seed'], ['y', 'x'], ['e', 'a + b + a']];
        const ordered = dependencyOrder(input.map(([name, initialExpr]) => ({ name, initialExpr })));
        expect(ordered.map(s => s.name)).toEqual(['c', 'd', 'a', 'b', 'e', 'x', 'z', 'y']);
    });
});

describe('a $signal that reads a script local', () => {
    it('is declared after the local and before the top-level statement that reads it', () => {
        const { code } = compile(`
<template><p>{{ theme }}</p></template>
<script>
const _params = new URLSearchParams('theme=dark');
let theme = $signal(_params.get('theme') || 'neutral');
apply(theme);
function apply(value) { document.documentElement.setAttribute('data-theme', value); }
</script>
`, 'late-signal.pdx');
        const local = at(code, 'const _params = new URLSearchParams');
        const declared = at(code, 'const __theme = signal(');
        const read = at(code, 'apply(__theme())');
        expect(declared, 'the signal is declared before the local it reads').toBeGreaterThan(local);
        expect(declared, 'the signal is declared after the statement that reads it').toBeLessThan(read);
    });

    it('a signal that reads another such signal comes after it, and both before their readers', () => {
        const { code } = compile(`
<template><p>{{ label }}</p></template>
<script>
const base = 10;
let count = $signal(base);
let label = $signal('n=' + count);
console.log(count, label);
</script>
`, 'late-chain.pdx');
        const local = at(code, 'const base = 10');
        const first = at(code, 'const __count = signal(');
        const second = at(code, 'const __label = signal(');
        const read = at(code, 'console.log(__count(), __label())');
        expect(first).toBeGreaterThan(local);
        expect(second, 'label reads count, so it is declared after it').toBeGreaterThan(first);
        expect(read, 'the read follows both declarations').toBeGreaterThan(second);
    });

    it.each([false, true])('initialises late cells before eager reads without moving unrelated snapshots (production %s)', production => {
        for (const invoke of ['effect(() => window.saved = count);', 'record();', 'window.saved = count;']) {
            const { code } = compile(`
<template><p>{{ count }}</p></template>
<script>
const rows = [1];
function record() { window.saved = count; }
rows.push(2);
${invoke}
rows.push(3);
let count = $signal(rows.length);
const history = $store({ size: rows.length });
window.size = history.size;
</script>
`, 'immediate.pdx', [], undefined, { production });
            const start = at(code, 'setup(ctx) {') + 'setup(ctx) {'.length;
            const setup = code.slice(start, at(code.slice(start), 'return {') + start);
            const run = new Function('signal', 'store', 'window', 'ctx', 'effect', setup);
            const win = {};
            const cell = (v: unknown) => Object.assign(() => v, { peek: () => v });
            run(cell, (v: unknown) => v, win, { el: { setAttribute() {} } }, (fn: () => void) => fn());
            expect(win).toEqual({ saved: 2, size: 3 });
        }
    });

    it.each([false, true])('takes snapshots after preceding mutations in source order (production %s)', production => {
        const { code } = compile(`
<template><p>{{ final }}</p></template>
<script>
const board = ['first'];
board.push('second');
let count = $signal(board.length);
board.push('third');
const checkpoint = $store({ items: board.slice(), count });
board.push('fourth');
let final = $signal(board.length);
window.saved = [count, checkpoint, final];
</script>
`, 'checkpoint.pdx', [], undefined, { production });
        const start = at(code, 'setup(ctx) {') + 'setup(ctx) {'.length;
        const setup = code.slice(start, at(code.slice(start), 'return {') + start);
        const run = new Function('signal', 'store', 'window', 'ctx', setup);
        const win: Record<string, unknown> = {};
        const cell = (v: unknown) => Object.assign(() => v, { peek: () => v });
        run(cell, (v: unknown) => v, win, { el: { setAttribute() {} } });
        expect(win.saved).toEqual([2, { items: ['first', 'second', 'third'], count: 2 }, 4]);
    });

    it('control — a signal from a literal is still declared before the body', () => {
        const { code } = compile(`
<template><p>{{ n }}</p></template>
<script>
const step = 2;
let n = $signal(0);
function bump() { n += step; }
</script>
`, 'early-signal.pdx');
        expect(at(code, 'const __n = signal(')).toBeLessThan(at(code, 'const step = 2'));
    });
});
