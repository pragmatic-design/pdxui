// A prop, model or typed snippet becomes a property of the element (#542). One named after a member
// of PdxElement — `body`, its render; `track`, `emit` — replaced it, and the component rendered
// nothing with nothing said. It is PDX_NAME_RESERVED, at the declaration. The list is the class's,
// held in lockstep by `packages/core/tests/reserved-element-names.test.ts`.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';

const src = (script: string) => `<template><p>x</p></template>\n<script>\n${script}\n</script>\n`;
const reserved = (script: string) => compile(src(script), 'card.pdx').warnings.filter(w => w.code === 'PDX_NAME_RESERVED');

describe('PDX_NAME_RESERVED', () => {
    it('a @prop, a @slot and a @model named after an element member are each an error, at the declaration', () => {
        const [prop] = reserved('let a = $signal(1);\n@prop body: string;');
        expect(prop).toMatchObject({ severity: 'error', line: 4 });
        expect(prop.message).toContain("'body'");
        expect(reserved('@slot body: ();')).toHaveLength(1);
        expect(reserved('@model track: number = 0;')).toHaveLength(1);
        expect(reserved('@prop emit: string;')).toHaveLength(1);
    });

    it("a name that would break the element's DOM — style, className, an on* handler — is an error (#545)", () => {
        const [style] = reserved('let a = $signal(1);\n@prop style: string;');
        expect(style).toMatchObject({ severity: 'error', line: 4 });
        expect(style.message).toContain("'style'");
        for (const decl of ['@model className: string = \'\';', '@slot children: ();', '@prop dataset: object;',
            '@prop classList: object;', '@prop innerHTML: string;', '@prop textContent: string;',
            '@prop shadowRoot: object;', '@prop onclick: object;', '@prop onkeypress: object;', '@prop onfocusin: object;']) {
            expect(reserved(decl), decl).toHaveLength(1);
        }
    });

    it("HTMLElement's members kept on purpose, and names that only start with on, are not (#545)", () => {
        for (const name of ['id', 'prefix', 'offsetTop', 'once', 'online', 'onSelect']) {
            expect(reserved(`@prop ${name}: string;`), name).toEqual([]);
        }
    });

    // The script's declarations are copied onto the setup context (#1957), and the code the compiler
    // writes calls the context's members: `let el = $signal(null)` replaced `ctx.el`, and an `@for`
    // with a listener threw at `delegate(ctx.el, …)`. And the template never reads some words as the
    // component's: `let of = $signal('')` read in `{{ of }}` was a ReferenceError.
    it('a script declaration named after a member of the setup context is an error, at the declaration (#1957)', () => {
        const [el] = reserved('let a = $signal(1);\nlet el = $signal(null);');
        expect(el).toMatchObject({ severity: 'error', line: 4 });
        expect(el.message).toContain("'el'");
        // `ctx.emit` is called by an `@event`'s emitter, `ctx.state` by a write to an `@state` binding.
        for (const decl of ['@event saved: void;\nconst emit = 1;', '@event saved: void;\nfunction emit() {}',
            "@state busy;\nlet state = $signal('');"]) {
            expect(reserved(decl), decl).toHaveLength(1);
        }
    });

    it('emit and state are free where nothing calls the context\'s (#1957)', () => {
        // The store's own example is `let state = $store({…})`; a component with no `@event` may name a function emit.
        for (const decl of ['let state = $store({ count: 0 });', '@state busy = true;\nconst state = 1;', 'function emit() {}']) {
            expect(reserved(decl), decl).toEqual([]);
        }
    });

    it('a member the setup context calls only while the setup runs is free to take (#1957)', () => {
        // `track`, `frame`, `expose` and `states` are called before the returned names are copied
        // over the context: the slider's public `@part track` and a `let frame` keep working.
        for (const decl of ['@part track;', 'function track() {}', 'let frame = $signal(0);', 'const expose = $derived(1);',
            'const states = [];']) {
            expect(reserved(decl), decl).toEqual([]);
        }
    });

    it('a script declaration the template never reads as the component\'s is an error (#1957)', () => {
        const [of] = reserved("let a = $signal(1);\nlet of = $signal('');");
        expect(of).toMatchObject({ severity: 'error', line: 4 });
        expect(of.message).toContain("'of'");
        for (const decl of ['const ctx = 1;', 'function async() {}']) expect(reserved(decl), decl).toHaveLength(1);
    });

    it('a part may take a word the template keeps, not a member the context calls later (#1957)', () => {
        // The file manager's public `@part delete` is read by the theme, never by the template.
        expect(reserved('@part toolbar, delete;')).toEqual([]);
        const [el] = reserved('let a = $signal(1);\n@part toolbar, el;');
        expect(el).toMatchObject({ severity: 'error', line: 4 });
    });

    it('the host\'s name, and a declaration that only contains a reserved word, are not (#1957)', () => {
        // `@host el;` names the host itself: the context's `el` is the same element.
        expect(reserved('@host el;')).toEqual([]);
        for (const decl of ['let element = $signal(null);', 'const offset = 1;', 'function emitAll() {}', 'let stateName = 0;']) {
            expect(reserved(decl), decl).toEqual([]);
        }
    });

    it('a name the element does not have, or one core keeps on purpose, is not', () => {
        expect(reserved('@prop label: string;')).toEqual([]);
        // The host's global attributes, read into the prop and taken off the host.
        expect(reserved('@prop title: string;')).toEqual([]);
        // A form component's `form` replaces the form-associated getter on purpose.
        expect(reserved('@prop form: object;')).toEqual([]);
        // A chart's `labels` replaces the host's labels getter (#987) on purpose too.
        expect(reserved('@prop labels: string[] = [];')).toEqual([]);
    });
});
