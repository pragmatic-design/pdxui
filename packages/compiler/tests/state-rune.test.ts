// `@state name = expression;` (#132): a visual state of the host, kept in the platform's custom states
// and matched in CSS with `:state(name)`. The compiler declares it in the descriptor and keeps it in
// sync with the expression in an effect; the expression has to be a boolean.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { analyzeScript } from '../src/compiler/script-analyzer';
import { validate } from '../src/compiler/validate';
import { parseTemplate } from '../src/parser/template';

const pdx = (script: string) => `<template><button>x</button></template>\n<script>\n${script}\n</script>`;

function codes(script: string, code: string) {
    const analysis = analyzeScript(script, 'test.pdx');
    const found = [...analysis.warnings, ...validate(analysis, parseTemplate('<div></div>'), 'test.pdx')];
    return found.filter(w => w.code === code);
}

describe('@state compiles into the descriptor and an effect', () => {
    it('declares the state, and sets it from its expression whenever that changes', () => {
        const { code } = compile(pdx('let open = $signal(false);\n@state expanded = open;'), 'test.pdx');
        expect(code).toContain("states: ['expanded'],");
        // Core's ctx.states tracks each in its own effect (#1207; component-states.test.ts in core).
        expect(code).toContain('ctx.states({ expanded: ()=>__open() });');
    });

    it('reuses prop readers for states, leaving function calls and composite expressions lazy', () => {
        const { code } = compile(pdx([
            '@prop active: boolean = false;', '@prop ready: boolean = false;',
            '@state busy = !!active;', '@state ready = ready;', '@state idle = !active;',
            'function test() { return ready; }', '@state ok = test();',
        ].join('\n')), 'test.pdx');
        expect(code).toContain('ctx.states({ busy: active, ready: ready, idle: ()=>!active(), ok: ()=>test() });');
    });

    it('takes any boolean expression, read reactively', () => {
        const { code } = compile(pdx('let count = $signal(0);\n@state busy = count > 0;'), 'test.pdx');
        expect(code).toContain('busy: ()=>__count() > 0');
    });

    it('a name with a hyphen is a state, as CSS custom states allow (#1230)', () => {
        const r = compile(pdx("@prop pos: string = 'center';\n@state label-left = pos === 'left';"), 'test.pdx');
        expect(r.warnings.filter(w => w.code === 'PDX_MALFORMED_STATE')).toEqual([]);
        expect(r.code).toContain("states: ['label-left'],");
        expect(r.code).toContain("ctx.states({ 'label-left': ()=>pos() === 'left' });");
    });

    it('several states are one call, each its own entry', () => {
        const { code } = compile(pdx('let a = $signal(false);\nlet b = $signal(0);\n@state on = a;\n@state many = b > 1;'), 'test.pdx');
        expect(code).toContain('ctx.states({ on: ()=>__a(), many: ()=>__b() > 1 });');
    });

    it('the control: a component with no @state declares no states and sets none', () => {
        const { code } = compile(pdx('let open = $signal(false);'), 'test.pdx');
        expect(code).not.toContain('states:');
        expect(code).not.toContain('ctx.states(');
        expect(code).not.toContain('ctx.state(');
    });
});

describe('PDX_STATE_NOT_BOOLEAN', () => {
    it('a number, a string or a $signal() is data, not a condition', () => {
        expect(codes('@state count = 0;', 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(1);
        expect(codes("@state mode = 'open';", 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(1);
        expect(codes('@state open = $signal(false);', 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(1);
    });

    it('so is a signal whose value is a number', () => {
        const found = codes('let count = $signal(0);\n@state busy = count;', 'PDX_STATE_NOT_BOOLEAN');
        expect(found).toHaveLength(1);
        expect(found[0].hint).toContain('$signal');
    });

    it('the control: a boolean signal, a comparison and a literal boolean are accepted', () => {
        expect(codes('let open = $signal(false);\n@state expanded = open;', 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(0);
        expect(codes('let count = $signal(0);\n@state busy = count > 0;', 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(0);
        expect(codes('@state on = true;', 'PDX_STATE_NOT_BOOLEAN')).toHaveLength(0);
    });
});

describe('a signal a @state reads is read', () => {
    it('is not PDX_UNUSED_REACTIVE when the @state is its only reader', () => {
        expect(codes('let open = $signal(false);\n@state expanded = open;', 'PDX_UNUSED_REACTIVE')).toHaveLength(0);
    });

    it('the control: a signal nothing reads still is', () => {
        expect(codes('let open = $signal(false);', 'PDX_UNUSED_REACTIVE')).toHaveLength(1);
    });
});

describe('PDX_MALFORMED_STATE', () => {
    // `@state open;` is a declaration since #1436, a state the script sets by assignment, and so is
    // `@state label-left;`, set by its camelCase, since #1441 (state-set.test.ts). What is still no
    // declaration is reported, not dropped.
    it('a @state with no name, an empty expression or a binding that cannot be one is reported, not dropped', () => {
        expect(codes('@state;', 'PDX_MALFORMED_STATE')).toHaveLength(1);
        expect(codes('@state open = ;', 'PDX_MALFORMED_STATE')).toHaveLength(1);
        expect(codes('@state label-;', 'PDX_MALFORMED_STATE')).toHaveLength(1);
        expect(codes('@state open;', 'PDX_MALFORMED_STATE')).toHaveLength(0);
        expect(codes('@state label-left;', 'PDX_MALFORMED_STATE')).toHaveLength(0);
    });
});
