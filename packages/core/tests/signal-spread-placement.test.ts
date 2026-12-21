// A $signal whose initial value spreads a top-level local declared after it (#1995).
//
// The compiler places a signal that reads a script local after the statement declaring it (#1051): a
// signal before the body would read the local in its temporal dead zone. It finds the names an
// initializer reads by their runs, and a run after a `.` is a property access — `a.b` does not read
// `b`. The third dot of `...D` is a `.` too, so `{ ...D }` and `[...L]` read nothing, the signal stayed
// before the body, and the mount threw `Cannot access 'D' before initialization`.
//
// In core, because the compiled component runs on core in happy-dom — the same bridge as
// render-parity.test.ts — on both render paths.

import { describe, it, expect } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';

let seq = 0;

function mount(template: string, script: string, build: boolean): HTMLElement {
    const name = `spread${++seq}${build ? 'b' : 'd'}`;
    const src = `<template>${template}</template>\n<script>\n${script}\n</script>\n`;
    const { code } = compile(src, `${name}.pdx`, [], undefined, build ? { production: true } : {});
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)(core);
    const el = document.createElement(`app-${name}`);
    document.body.appendChild(el);
    return el;
}

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('a $signal that spreads a later local', () => {
    for (const build of [false, true]) {
        const path = build ? 'build' : 'dev';

        it(`an object spread mounts with the local's values (${path})`, async () => {
            const el = mount(
                '<p class="v">{{ s.a }}-{{ s.b }}</p>',
                "let s = $signal({ ...D, b: 2 });\nconst D = { a: 1 };",
                build,
            );
            await settle();
            expect(text(el.querySelector('.v'))).toBe('1-2');
        });

        it(`an array spread mounts with the local's values (${path})`, async () => {
            const el = mount(
                '<p class="v">{{ l.join(",") }}</p>',
                "let l = $signal([...L, 'z']);\nconst L = ['x', 'y'];",
                build,
            );
            await settle();
            expect(text(el.querySelector('.v'))).toBe('x,y,z');
        });

        it(`control — a property access still does not read the name after the dot (${path})`, async () => {
            // `cfg.size` reads `cfg`, not a local named `size`: were it read, the signal would wait
            // for `size`, declared after the function that reads the signal — still fine at run
            // time, so this asserts the value.
            const el = mount(
                '<p class="v">{{ n }}</p>',
                "const cfg = { size: 3 };\nlet n = $signal(cfg.size);\nconst size = 9;",
                build,
            );
            await settle();
            expect(text(el.querySelector('.v'))).toBe('3');
        });
    }
});
