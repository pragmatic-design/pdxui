// One compile parses each text once (#915, #1485).
//
// The design checks (`parseableScript`) parsed the same `<script>` again for each of their six
// callers, and the unused-variable check (`isReferencedInBody`) parsed the same body again for every
// name it looked up. Measured on three showcase and pilot files, the two were 11.5% of a dev compile
// (#915). Since #1485 every pass parses through `parseTs`, which shares one tree per text for the length
// of a compile, so neither can parse a text twice. Counted with `parseCounts`, the compiler's own.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { compile } from '../src/plugin';
import { analyzeScript } from '../src/compiler/script-analyzer';
import { validate } from '../src/compiler/validate';
import { detectDeadSignals } from '../src/compiler/codegen-shared';
import { buildSetupBody } from '../src/compiler/codegen-setup';
import { parseTs, parseCounts, withParseCache } from '../src/compiler/parse-ts';

// The template reads one of them: the others are read only in the script, which is what sends them to
// the body lookup.
const names = (n: number) => Array.from({ length: n }, (_, i) => `count${i}`);
// Each test compiles its own text, so nothing a test compiled can stand in for another's.
const source = (test: string, list: string[]): string => `<template>
  <button @click="bump()">{{ count0 }}</button>
</template>

<script>
// ${test}
${list.map((n, i) => `let ${n} = $signal(${i});`).join('\n')}
let unused = $signal(0);
function bump() { ${list.map((n) => `${n}++;`).join(' ')} }
</script>
`;

const reset = () => { parseCounts.calls = 0; parseCounts.parses = 0; parseCounts.texts = new Map(); };
beforeEach(reset);
afterEach(() => { parseCounts.texts = null; });

describe('one compile and its parses', () => {
    it('scans initializers once for all prop accessors', () => {
        const props = names(80).map(n => `@prop ${n}: number;`).join('\n');
        const signals = names(80).map((_, i) => `let x${i} = $signal(${i || 'count79'});`).join('\n');
        const analysis = analyzeScript(props + '\n' + signals, 'props.pdx');
        let reads = 0;
        for (const sig of analysis.signals) {
            const value = sig.initialExpr;
            Object.defineProperty(sig, 'initialExpr', { get() { reads++; return value; } });
        }
        const body = buildSetupBody(analysis, 'props.pdx');
        expect(body).toContain('const count79 = ctx.count79;');
        expect(body).not.toContain('const count7 = ctx.count7;');
        expect(reads).toBeLessThan(80 * 5);
    });

    it('checks signal initializers once when eliminating dead signals', () => {
        const script = names(100).map((n, i) => `let ${n} = $signal(${i === 1 ? 'count0' : i});`).join('\n');
        const analysis = analyzeScript(script, 'signals.pdx');
        let reads = 0;
        for (const sig of analysis.signals) {
            const value = sig.initialExpr;
            Object.defineProperty(sig, 'initialExpr', { get() { reads++; return value; } });
        }
        const dead = detectDeadSignals(analysis, 'count99()');
        expect([...dead]).toEqual(names(100).slice(1, -1));
        expect(reads).toBe(100);
    });

    it('collects initializers once even when many names need an unused check', () => {
        const script = names(100).map(n => `let ${n} = $signal(0);`).join('\n');
        const analysis = analyzeScript(script, 'signals.pdx');
        let reads = 0;
        for (const sig of analysis.signals) {
            const value = sig.initialExpr;
            Object.defineProperty(sig, 'initialExpr', { get() { reads++; return value; } });
        }
        const unused = validate(analysis, [], 'signals.pdx').filter(w => w.code === 'PDX_UNUSED_REACTIVE');
        expect(unused).toHaveLength(100);
        expect(reads).toBe(100);
    });

    it('shares each derived expression between validation and emission', () => {
        const expr = 'count * 2';
        compile(`<script>
let count = $signal(1);
const twice = $derived(${expr});
</script>
<template><p>{{ twice }}</p></template>`, '/src/double.pdx');
        const parses = [...parseCounts.texts!.keys()].filter(t => t === `(${expr})` || t === `(${expr});`);
        expect(parses).toHaveLength(1);
    });

    it('locates interleaved effects and watches without rescanning earlier lines', () => {
        const lines = Array.from({ length: 200 }, (_, i) =>
            i % 2 ? '$watch(count, () => log(count));' : '$effect(() => log(count));');
        const script = lines.join('\r\n');
        const read = String.prototype.charCodeAt;
        let reads = 0;
        String.prototype.charCodeAt = function (this: string, index: number) {
            if (this === script) reads++;
            return read.call(this, index);
        };
        let result;
        try {
            result = analyzeScript(script, 'positions.pdx', { lineBase: 7 });
        } finally {
            String.prototype.charCodeAt = read;
        }
        expect(result.runeLines?.effects).toEqual(Array.from({ length: 100 }, (_, i) => 7 + 2 * i));
        expect(result.runeLines?.watches).toEqual(Array.from({ length: 100 }, (_, i) => 8 + 2 * i));
        expect(reads).toBeLessThan(script.length * 5);
    });

    it('within a compile, a text is one tree: asked twice, parsed once', () => {
        const [a, b] = withParseCache(() => [parseTs('let x = 1;'), parseTs('let x = 1;')]);
        expect(a).toBe(b);
        expect([parseCounts.calls, parseCounts.parses]).toEqual([2, 1]);
    });

    it('no text is parsed twice, whichever passes and however many names read it', () => {
        compile(source('no text twice', names(10)), '/src/counter.pdx', [], undefined, { production: false } as never);
        const texts = parseCounts.texts!;
        // The script, its body and the template's expressions are parsed: a count of one or none would
        // be a test that measured nothing.
        expect(texts.size, 'texts parsed').toBeGreaterThan(1);
        const twice = [...texts].filter(([, n]) => n > 1).map(([text, n]) => `${n}× ${text.slice(0, 60).replace(/\s+/g, ' ')}`);
        expect(twice, 'texts parsed more than once in one compile').toEqual([]);
    });

    it('the body the name lookups read is parsed once, whatever the number of names', () => {
        const list = names(20);
        compile(source('the body once', list), '/src/counter.pdx', [], undefined, { production: false } as never);
        // A text holding every name and the handler is the body (or the script around it) the lookups
        // share; it was parsed once per name before #915.
        const body = [...parseCounts.texts!].filter(([t]) => list.every((n) => t.includes(n)) && t.includes('function bump'));
        expect(body.length, 'no parse of the body').toBeGreaterThanOrEqual(1);
        expect(body.map(([, n]) => n), 'a text holding the body was parsed more than once').toEqual(body.map(() => 1));
    });

    it('still reports the one variable nothing reads', () => {
        const list = names(10);
        const { warnings } = compile(source(expect.getState().currentTestName ?? '', list), '/src/counter.pdx', [], undefined, { production: false } as never) as { warnings?: { message: string }[] };
        const unusedWarnings = (warnings ?? []).filter((w) => /'unused'/.test(w.message));
        expect(unusedWarnings.length).toBe(1);
        expect((warnings ?? []).filter((w) => list.some((n) => w.message.includes(`'${n}'`) && /not used/.test(w.message)))).toEqual([]);
    });
});
