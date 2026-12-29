// TypeScript in a .pdx script is erased by the compiler, types only.
//
// A script's `lang` defaults to `ts` and the editor checks it as TypeScript, so `import type`,
// annotations, `as`, `!` and generic call arguments must not reach the browser as written: the module
// would not parse. The erasure replaces the type syntax with spaces: every line and column of the
// module stays where it is, so the source map and the positions of the findings do not move (a
// blanker of our own, no dependency).

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { eraseTypes } from '../src/compiler/erase-types';

/** The module parses as JavaScript: imports dropped, `new Function` judges the rest. */
function parses(code: string): void {
    const body = code.replace(/^import .*$/gm, '').replace(/^export /gm, '');
    expect(() => new Function(body), `the module is not valid JavaScript:\n${code}`).not.toThrow();
}

const TYPED = `<template><p>{{ label }} {{ n }}</p></template>
<script>
import type { ViewState } from './data/views';
import { pickView, type SavedView } from './data/views';
interface Row { id: number; name?: string }
type Mode = 'a' | 'b';
@prop label: string = 'x';
let n = $signal<number>(1);
const o = {} as Record<string, string>;
const p = pickView({}) satisfies ViewState;
function f(a: string, b?: number): string { return a + (b ?? 0); }
const g = api.get<Row[]>('/x');
const h = (el: HTMLElement | null): HTMLElement => el!;
const s: SavedView | null = null;
let q!: Mode;
class Box<T> implements Iterable<T> { private items: T[] = []; [Symbol.iterator]() { return this.items[Symbol.iterator](); } }
const first = document.querySelector('p')!.textContent;
function bump(): void { n++; }
</script>`;

describe('TypeScript in a .pdx script', () => {
    for (const [label, opts] of [['dev', {}], ['production', { production: true }]] as const) {
        it(`${label}: a function type argument leaves its call and source marker intact`, () => {
            const source = `<template><p>Preview</p></template>
<script>
import { context } from '@pdxui/core';
const draft = context<() => number>('draft-revision');
const writer = context<(next: number) => void>('write');
</script>`;
            const { code } = compile(source, 'preview.pdx', [], undefined, opts);
            expect(code).not.toContain('@pdx-at');
            expect(code).toMatch(/const draft = context\s*\('draft-revision'\)/);
            expect(code).toMatch(/const writer = context\s*\('write'\)/);
            parses(code);
        });

        it(`${label}: the module parses as JavaScript, with every runtime statement kept`, () => {
            const { code } = compile(TYPED, 'typed.pdx', [], undefined, opts);
            parses(code);
            expect(code).not.toMatch(/import type|interface Row|type Mode|as Record|satisfies|<Row\[\]>|: string\)|private items/);
            expect(code).toContain("import { pickView");
            expect(code).not.toMatch(/\btype SavedView\b/);
            expect(code).toContain('function f(a');
            expect(code).toContain("api.get");
            expect(code).toContain('class Box');
            // The runes still lowered: the signal is a signal, and its write a .set.
            expect(code).toMatch(/__n\.set\(/);
        });
    }

    it('a type imported from @pdxui/core is not imported at runtime', () => {
        // The core import is merged into the one the compiler writes. Taking every name between the
        // braces would make `DataSource`, a type, a runtime import, and the browser would refuse the
        // module — «does not provide an export named 'DataSource'» — in dev only.
        const script = "import type { DataSource } from '@pdxui/core';\nimport { createDataSource, type SortDescriptor } from '@pdxui/core';\n"
            + "const s: DataSource<unknown> | null = null;\nconst sort: SortDescriptor[] = [];\nconst d = createDataSource({ sort });\n";
        for (const source of [
            `<template><p>x</p></template>\n<script>\n${script}</script>`,
            `<template><p>x</p></template>\n<script>\n${script}const props = defineProps({});\nreturn { s, d };\n</script>`,
        ]) {
            const { code } = compile(source, 'core-types.pdx');
            const runtime = code.match(/^import \{([^}]*)\} from '@pdxui\/core';$/m)?.[1] ?? '';
            expect(runtime).toContain('createDataSource');
            expect(runtime).not.toMatch(/\bDataSource\b|SortDescriptor/);
            parses(code);
        }
    });

    it('keeps every position: the same length, every newline where it was, only spaces in place of types', () => {
        const typed = "import type { A } from './a';\nconst x: number = f<A>(1) as number;\nfunction g(\n  a: string,\n): void {}\n";
        const out = eraseTypes(typed, 'x.pdx');
        expect(out.length).toBe(typed.length);
        expect([...out].map((c, i) => c === '\n' ? i : -1).filter(i => i >= 0))
            .toEqual([...typed].map((c, i) => c === '\n' ? i : -1).filter(i => i >= 0));
        expect([...out].every((c, i) => c === typed[i] || c === ' ')).toBe(true);
        expect(out).toContain('const x         = f   (1)          ;');
    });

    it('erases the types inside any expression or statement, not only at the top of one (#454)', () => {
        // The walk passes through a member access, an operator, an object or a block without
        // checking them: what it must not pass through is a call, an `as` or a `!` they hold.
        const typed = [
            'o.a = (x as T).b[(i as number)];',
            'y = cond ? <T>a : f<T>(b!);',
            'z = { k: v as T, ...(w as T) };',
            'u = [(a as T), ...(b as T[])];',
            't = `${(a as T).b}`;',
            'function h() { if (x!) { return g<T>(); } }',
            'n = -(x as number) + (y!)++;',
        ].join('\n');
        const out = eraseTypes(typed, 'x.pdx');
        expect(out.length).toBe(typed.length);
        expect(out).not.toMatch(/\bas\b|<T>|<number>|!(?!=)/);
        parses(out);
    });

    it('a finding after a typed line keeps its position in the file', () => {
        const source = TYPED.replace('</script>', 'let unused = $signal(0);\n</script>');
        const w = compile(source, 'typed.pdx').warnings.find(x => x.code === 'PDX_UNUSED_REACTIVE');
        expect(w?.line).toBe(source.split('\n').findIndex(l => l.startsWith('let unused')) + 1);
    });

    it('a .pdx.ts with types compiles to JavaScript too', () => {
        const { code } = compile("import type { X } from './x';\nconst count: number = 1;\nexport function twice(v: number): number { return v * 2; }\n", 'util.pdx.ts');
        expect(code).not.toMatch(/import type|: number/);
        expect(code).toContain('export function twice(v');
    });

    it('TypeScript with a runtime of its own stops the compile, naming the construct', () => {
        for (const [name, script] of [
            ['enum', 'enum Color { Red, Green }\nlet c = $signal(Color.Red);'],
            ['namespace', 'namespace NS { export const a = 1; }\nlet c = $signal(1);'],
            ['parameter property', 'class A { constructor(private x: number) {} }\nlet c = $signal(1);'],
        ] as const) {
            expect(() => compile(`<template><p>{{ c }}</p></template>\n<script>\n${script}\n</script>`, 'rt.pdx'), name)
                .toThrow(/PDX_TS_UNSUPPORTED/);
        }
    });

    it('a type member that shares the name of a prop or a signal is left alone (#675)', () => {
        // `source`, `label` and `value` are a prop, a prop and a $signal. In a type they are member
        // names: rewritten, `{ source?: unknown }` became `{ source()?: unknown }`, a module that does
        // not parse, and the erasure gave up on it without a word.
        const source = `<template><p>{{ label }} {{ value }}</p></template>
<script>
@prop source: unknown = null;
@prop label: string = '';
let value = $signal(0);
interface Option { label: string; value: unknown; source(): void }
type Pair = { label: string; value?: number };
const fromSource = typeof (source as { source?: unknown }).source === 'function';
const pick = (o: Option): Pair => ({ label: o.label, value: 1 });
</script>`;
        for (const opts of [{}, { production: true }]) {
            const { code } = compile(source, 'type-members.pdx', [], undefined, opts);
            parses(code);
            expect(code).not.toMatch(/label\(\)\s*:|__value\(\)|value\(\)\s*[?:]|source\(\)\s*\??\s*:/);
            expect(code).not.toMatch(/interface Option|type Pair/);
            expect(code).toMatch(/typeof \(source\(\)\s*\)\.source === 'function'/);
        }
    });

    it('a module the script does not explain stops the compile with its line, instead of reaching the browser unerased (#675)', () => {
        // The script parsed, so nothing has reported the error: the module is the compiler's own.
        const broken = "import { a } from './a';\nconst x: number = 1;\nconst y = { source()?: 1 };\n";
        expect(() => eraseTypes(broken, 'x.pdx', { scriptParses: () => true }))
            .toThrow(/PDX_TS_UNSUPPORTED.*x\.pdx.*line 3/s);
    });

    it('control — a module whose script does not parse is left for PDX_SCRIPT_SYNTAX_ERROR to report', () => {
        const broken = 'const x: number = ;\n';
        expect(eraseTypes(broken, 'x.pdx', { scriptParses: () => false })).toBe(broken);
        expect(eraseTypes(broken, 'x.pdx')).toBe(broken);
    });

    it('control — a script with no TypeScript compiles to the module it always did', () => {
        const plain = "<template><p>{{ n }}</p></template>\n<script>\nlet n = $signal(1);\nfunction bump() { n++; }\n</script>";
        const { code } = compile(plain, 'plain.pdx');
        parses(code);
        expect(code).toContain('function bump() { __n.set(');
    });
});
