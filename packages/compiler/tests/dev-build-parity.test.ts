// The dev server and the build compile the same .pdx to the same bindings.
//
// Inside an `@for` body, an identifier that is a plain constant must be a value in both — the dev
// server's `() => ctx.kindOptions`, never `vite build`'s signal CALL `() => e.kindOptions()`. Dev
// works; the production preview dies with `TypeError: e.kindOptions is not a function`, and the list
// disappears. It is the one class of defect a dev-only verification cannot see: only re-measuring
// on the build shows it.
//
// The dev server compiles with `{}`, the build with `{ production: true, minify }` — plugin.ts, the
// `compile(…, { minify, componentDirs, production: !isDevMode })` call. Those are the two option sets
// compared here, and for every identifier kind the template can name inside a loop: a constant, a
// signal, a signal's method, a function call.

// Since #107 both option sets take the one render path, the inline one; what differs is what a
// production build adds on top of it — the loop-invariant hoist among them.
import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';

const MODES = {
    dev: {},
    build: { production: true, minify: false },
    'build, minified': { production: true, minify: true },
} as const;

const SETUP = [
    "import { signal } from '@pdxui/core';",
    'let docs = $signal([{ id: 1 }]);',
    'const kindOptions = [{ value: "a", label: "A" }];',
    'let picked = $signal("a");',
    // A signal OBJECT, not the rune: its methods are the API.
    'const block = signal(false);',
    'function labelOf(doc) { return String(doc.id); }',
].join('\n  ');

function compileWith(template: string, opts: object): string {
    const source = `<template>\n${template}\n</template>\n<script>\n  ${SETUP}\n</script>`;
    return compile(source, 'parity.pdx', [], undefined, opts).code;
}

/** Every place `name` appears in the output, with a little context, for the failure message. */
function around(code: string, name: string): string {
    return (code.match(new RegExp(`.{0,50}\\b${name}\\b.{0,30}`, 'g')) ?? ['(absent)']).join('\n    ');
}

/** Is `name` CALLED anywhere in the output — `name(` with only whitespace between? */
function isCalled(code: string, name: string): boolean {
    return new RegExp(`\\b${name}\\s*\\(`).test(code);
}

const inLoop = (inner: string) => `@for (docs as doc; track doc.id) {\n  ${inner}\n}`;

for (const [mode, opts] of Object.entries(MODES)) {
    it.each([':value', ':value.once', '::value', '::value.number'])('select %s applies its initial value after its options mount in ' + mode, binding => {
        const code = compileWith(`<select ${binding}="picked">@for (kindOptions as item; track item.value) {
            <option :value="item.value">{{ item.label }}</option>
        }</select>`, opts);
        const insertion = code.lastIndexOf('.replaceWith(');
        expect(insertion).toBeGreaterThan(0);
        const apply = code.lastIndexOf(binding.startsWith(':value') ? 'bindNativeProperty(' : 'bindTwoWay(');
        expect(apply, code).toBeGreaterThan(insertion);
    });

    describe(`inside @for — ${mode}`, () => {
        it('a plain constant is read, never called', () => {
            const code = compileWith(inLoop('<pdx-select :options="kindOptions"></pdx-select>'), opts);
            expect(isCalled(code, 'kindOptions'),
                `kindOptions is a const array and was emitted as a call:\n    ${around(code, 'kindOptions')}`)
                .toBe(false);
        });

        it('passes a reader to each branch, text and property binding even when the signal is hoisted', () => {
            const code = compileWith(inLoop('@if (picked) { <input :value="picked"><span>{{ picked }}</span> }'), opts);
            if (mode === 'dev') {
                expect(code).toMatch(/whenBlock\(\s*ctx\.picked\s*,/);
                expect(code).toMatch(/bindNativeProperty\([^;]*ctx\.picked\s*,/);
                expect(code).toMatch(/bindText\([^;]*ctx\.picked\s*,/);
            } else {
                expect(code).toMatch(/whenBlock\(\s*__li\d+_picked\s*,/);
                expect(code).toMatch(/bindNativeProperty\([^;]*__li\d+_picked\s*[,)]/);
                expect(code).toMatch(/bind(?:Text|Interpolation)\([^;]*__li\d+_picked\s*[,)]/);
            }
        });

        if (mode !== 'dev') {
            // Build only: the hoist is a production transform. What matters is that the build still
            // hoists real signals after the fix, so "hoist nothing" cannot pass the constant test above.
            it('a signal IS hoisted and called — the control', () => {
                const code = compileWith(inLoop('<pdx-select :value="picked"></pdx-select>'), opts);
                expect(code, `picked is a signal and was not hoisted:\n    ${around(code, 'picked')}`)
                    .toMatch(/__li\d+_picked\s*=\s*computed\(\s*\(\)\s*=>\s*ctx\.picked\(\)\s*\)/);
            });
        }

        it('a function the author calls stays exactly one call', () => {
            const code = compileWith(inLoop('<span>{{ labelOf(doc) }}</span>'), opts);
            expect(code, `labelOf was double-called:\n    ${around(code, 'labelOf')}`)
                .not.toMatch(/labelOf\s*\(\s*\)\s*\(/);
            expect(isCalled(code, 'labelOf')).toBe(true);
        });

        it("a signal object's method is called on the object, not on its value", () => {
            // `block` is `signal(false)`: `block.set(true)` is its API. Called on the VALUE — `block()`
            // or `__li_block()` — it is `false.set`, a TypeError at click time, in production only.
            // (Not tested with a `$signal`: there the name means the value in both modes, by design.)
            const code = compileWith(inLoop('<button @click="block.set(true)">x</button>'), opts);
            expect(code, `block.set was called on the value:\n    ${around(code, 'block')}`)
                .not.toMatch(/(?:__li_)?block\s*\(\s*\)\s*\.\s*set/);
            expect(code).toMatch(/block\.set\(true\)/);
        });
    });
}

describe('outside @for, as the baseline the loop must match', () => {
    // If these ever differ the loop is not the only place the two paths disagree — widen the fix.
    for (const [mode, opts] of Object.entries(MODES)) {
        it(`a plain constant is read, never called — ${mode}`, () => {
            const code = compileWith('<pdx-select :options="kindOptions"></pdx-select>', opts);
            expect(isCalled(code, 'kindOptions'), around(code, 'kindOptions')).toBe(false);
        });
    }
});
