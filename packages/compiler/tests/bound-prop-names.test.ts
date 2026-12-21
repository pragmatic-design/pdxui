// A prop bound on a known component reaches the prop, whatever case it was written in.
//
// The compiler emits bound names in kebab-case for the HTML parser, and core camelCases them back —
// so `:withBorder` and `:with-border` both become `withBorder`, but the lowercase attribute form has
// no hyphen to turn back into a capital: on its own, `:withborder="false"` on pdx-app-layout would
// assign `el.withborder`, an expando, and the layout would keep its border. No warning.
//
// The compiler knows a component's declared props from the UI manifest: a bound name that matches
// one case-insensitively is emitted as that prop (and flagged, so the source gets fixed), and a name
// that matches none is PDX_UNKNOWN_PROP, with the closest declared name.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { ComponentResolver } from '../src/component-resolver';
import { generateInlineNodes } from '../src/compiler/codegen-template-inline';
import { createCompileContext } from '../src/compiler/compile-context';
import { withBlockCopies, stubStaticBlock } from './stub-block-copies';
import { parseTemplate } from '../src/parser/template';
// The inline module imports it from core; the harness hands it the real one.
import { bindComponentProp } from '../../core/src/renderer/bound-attribute';

const resolver = new ComponentResolver();
resolver.registerUiManifest();
const propsOf = (tag: string) => resolver.propsOf(tag);
const attributesOf = (tag: string) => resolver.attributesOf(tag);

function compileTemplate(template: string, withProps = true) {
    const source = `<template>\n${template}\n</template>\n<script>\n  let on = $signal(false);\n</script>`;
    return compile(source, 'bound-names.pdx', [], undefined, withProps ? { propsOf, attributesOf } : undefined);
}

const codes = (r: ReturnType<typeof compile>) => r.warnings.map((w) => w.code);
/** The name a one-way binding assigns, in the inline render: `bindComponentProp(el, "name", …)` (#1346). */
const assigns = (code: string, name: string) => new RegExp(`bindComponentProp\\(__el\\d+, "${name}", `).test(code);

describe('the manifest gives the compiler each component\'s props', () => {
    it('pdx-app-layout declares withBorder and headerHeight; a readonly getter is not a settable prop', () => {
        const props = propsOf('pdx-app-layout');
        expect(props?.has('withBorder')).toBe(true);
        expect(props?.has('headerHeight')).toBe(true);
        expect(propsOf('pdx-auto-form')?.has('form'), 'form is read-only on pdx-auto-form').toBe(false);
        expect(propsOf('pdx-not-a-component')).toBeNull();
    });
});

describe('a bound name on a known component', () => {
    it('the lowercase attribute form is emitted as the declared prop', () => {
        const r = compileTemplate('<pdx-app-layout :withborder="on"></pdx-app-layout>');
        expect(assigns(r.code, 'withBorder'), r.code).toBe(true);
        expect(assigns(r.code, 'withborder')).toBe(false);
        // ...and said, so the source is fixed rather than relied on.
        expect(codes(r)).toContain('PDX_PROP_NAME_CASE');
    });

    it('camelCase and kebab-case are the prop already: unchanged, nothing to say', () => {
        for (const t of ['<pdx-app-layout :withBorder="on"></pdx-app-layout>', '<pdx-app-layout :with-border="on"></pdx-app-layout>']) {
            const r = compileTemplate(t);
            expect(assigns(r.code, 'withBorder'), r.code).toBe(true);
            expect(codes(r).filter((c) => c.startsWith('PDX_PROP') || c === 'PDX_UNKNOWN_PROP')).toEqual([]);
        }
    });

    it(':nosuchprop warns PDX_UNKNOWN_PROP', () => {
        const r = compileTemplate('<pdx-app-layout :nosuchprop="on"></pdx-app-layout>');
        expect(codes(r)).toContain('PDX_UNKNOWN_PROP');
    });

    it('a name that matches no prop warns PDX_UNKNOWN_PROP, naming the closest', () => {
        const r = compileTemplate('<pdx-app-layout :withBordr="on"></pdx-app-layout>');
        const w = r.warnings.find((x) => x.code === 'PDX_UNKNOWN_PROP');
        expect(w, 'no PDX_UNKNOWN_PROP').toBeTruthy();
        expect(`${w!.message} ${w!.hint ?? ''}`).toContain('withBorder');
    });

    it('an element attribute every element has is not a component prop to check', () => {
        const r = compileTemplate('<pdx-app-layout :class="on" :hidden="on" :title="on" :aria-label="on" :data-x="on"></pdx-app-layout>');
        expect(codes(r)).not.toContain('PDX_UNKNOWN_PROP');
    });

    it('two-way `::` bindings resolve the same way', () => {
        const r = compileTemplate('<pdx-app-layout ::withborder="on"></pdx-app-layout>');
        expect(r.code).toMatch(/bindTwoWay\(__el\d+, 'withBorder', /);
    });
});

describe('the inline build binds a component prop the same way', () => {
    it('resolves the lowercase name, and assigns through core\'s bindComponentProp (#1346)', () => {
        const source = '<template>\n<pdx-app-layout :withborder="on"></pdx-app-layout>\n</template>\n<script>\n  let on = $signal(false);\n</script>';
        const r = compile(source, 'bound-names.pdx', [], undefined, { production: true, propsOf });
        expect(r.code).toMatch(/bindComponentProp\(__el\d+, "withBorder", /);
        expect(r.code).toMatch(/import \{[^}]*\bbindComponentProp\b[^}]*\} from '@pdxui\/core'/);
        expect(codes(r)).toContain('PDX_PROP_NAME_CASE');
    });

    it('a prop named like a read-only DOM getter binds before the component connects', () => {
        // What a component is before its setup installs the prop accessors: an element whose
        // `offsetTop` is the DOM's getter, with no setter. A plain assignment throws on it.
        class NativeElement { get offsetTop(): number { return 0; } }
        class Unconnected extends NativeElement {
            children: Unconnected[] = [];
            constructor(public tagName: string) { super(); }
            appendChild(c: Unconnected) { this.children.push(c); }
            setAttribute() { /* not reached: a component's bound name is a property */ }
        }
        expect(() => { (new Unconnected('PROBE-X') as unknown as Record<string, unknown>).offsetTop = 1; }, 'the premise').toThrow();

        // DOM calls, not the HTML form (#369): these stub nodes cannot parse markup.
        const iife = generateInlineNodes(parseTemplate('<probe-x :offset-top="top"></probe-x>'), new Set(), createCompileContext({ staticMarkup: false }));
        const document = withBlockCopies(
            { createDocumentFragment: () => new Unconnected('#fragment'), createElement: (t: string) => new Unconnected(t.toUpperCase()) },
            (n) => new Unconnected((n as Unconnected).tagName),
        );
        const effect = (fn: () => void) => fn();
        const ctx = { top: () => 5 };
        const frag = new Function('document', 'staticBlock', 'effect', 'ctx', 'bindComponentProp', `return ${iife};`)(document, stubStaticBlock(document), effect, ctx, bindComponentProp) as Unconnected;
        expect((frag.children[0] as unknown as { offsetTop: number }).offsetTop).toBe(5);
    });
});

// Found while generating, so validate()'s positions do not cover them, and `pdx check` and the
// editor would have nowhere to point. compile() locates the bound attribute in the file.
describe('a bound-name warning says where the attribute is', () => {
    const source = [
        '<template>',                                            // line 1
        '  <div>',                                               // line 2
        '    <pdx-app-layout :withBordr="on"></pdx-app-layout>', // line 3, `:withBordr` at column 21
        '    <pdx-app-layout :withborder="on"></pdx-app-layout>',// line 4
        '  </div>',
        '</template>',
        '<script>',
        '  let on = $signal(false);',
        '</script>',
    ].join('\n');

    it('PDX_UNKNOWN_PROP and PDX_PROP_NAME_CASE carry the 1-based line and column of the attribute', () => {
        const r = compile(source, 'located.pdx', [], undefined, { propsOf });
        const unknown = r.warnings.find((w) => w.code === 'PDX_UNKNOWN_PROP');
        const nameCase = r.warnings.find((w) => w.code === 'PDX_PROP_NAME_CASE');
        expect({ line: unknown?.line, column: unknown?.column }).toEqual({ line: 3, column: 21 });
        expect({ line: nameCase?.line, column: nameCase?.column }).toEqual({ line: 4, column: 21 });
    });
});

describe('without the component\'s props, nothing is guessed', () => {
    it('an unknown element keeps its name and draws no warning', () => {
        const r = compileTemplate('<my-widget :someprop="on"></my-widget>');
        expect(assigns(r.code, 'someprop'), r.code).toBe(true);
        expect(codes(r)).not.toContain('PDX_UNKNOWN_PROP');
    });

    it('a compile with no props lookup behaves as before', () => {
        const r = compileTemplate('<pdx-app-layout :withborder="on"></pdx-app-layout>', false);
        expect(assigns(r.code, 'withborder'), r.code).toBe(true);
        expect(codes(r)).not.toContain('PDX_PROP_NAME_CASE');
    });
});

// A static attribute is checked as a binding is (#1957): `<pdx-button icon="plus">` checked clean, and
// the button never showed an icon. Core reads an attribute into a prop by the prop's lowercase name or
// its kebab-case alias (`component.ts`, `attrToPropsMap`); any other name is read by nothing.
describe('a static attribute on a known component (#1957)', () => {
    const unknown = (r: ReturnType<typeof compile>) => r.warnings.filter((w) => w.code === 'PDX_UNKNOWN_PROP');

    it('one the component does not declare is PDX_UNKNOWN_PROP, at the attribute, with the nearest prop', () => {
        const r = compileTemplate('<pdx-button icon="plus">Add</pdx-button>');
        const [w] = unknown(r);
        expect(w?.message).toBe('<pdx-button> has no prop "icon": the attribute is read by nothing.');
        expect(w?.line).toBe(2);
        expect(unknown(compileTemplate('<pdx-button varient="ghost">b</pdx-button>'))[0]?.hint).toBe('Did you mean variant?');
    });

    // A field's visible label is pdx-form-field's (#1996): "Did you mean name?" sent the label to the
    // field's form name.
    it('label on a form control with no label prop points to pdx-form-field, and offers no rename', () => {
        for (const template of ['<pdx-input label="Email" name="email" />', '<pdx-input :label="\'Email\'" />']) {
            const [w] = unknown(compileTemplate(template));
            expect(w?.hint, template).toBe('A field\'s visible label is pdx-form-field\'s: <pdx-form-field label="…"><pdx-input …></pdx-form-field>.');
            expect(w?.suggestion, template).toBeUndefined();
        }
        // A control that declares label is that prop: nothing to say.
        expect(unknown(compileTemplate('<pdx-select label="Color" />'))).toEqual([]);
        // Not a form control: the nearest prop, as before.
        const [card] = unknown(compileTemplate('<pdx-card label="Plan">b</pdx-card>'));
        expect(card?.hint).toBeDefined();
        expect(card?.hint).not.toMatch(/pdx-form-field/);
    });

    it('the lowercase and the kebab-case form of a declared prop are that prop: nothing to say', () => {
        for (const t of ['<pdx-app-layout withborder></pdx-app-layout>', '<pdx-app-layout with-border></pdx-app-layout>',
            '<pdx-button variant="ghost" size="sm" disabled>b</pdx-button>']) {
            expect(unknown(compileTemplate(t)), t).toEqual([]);
        }
    });

    it('global attributes, aria-*, data-*, slot, class and style, and the theme attributes, are every element\'s', () => {
        const t = '<pdx-button id="a" class="c" style="color: red" title="t" slot="actions" aria-describedby="d" '
            + 'data-test="x" tabindex="0" hidden lang="it" dir="rtl" part="p" pdx-theme="material" pdx-scheme="dark" '
            + 'itemprop="name" autocapitalize="off" exportparts="a">b</pdx-button>';
        expect(unknown(compileTemplate(t))).toEqual([]);
    });

    it('one the element reads besides its props is not: observed, a form\'s name, selected by its stylesheet', () => {
        // pdx-link observes `active-class` (its manifest lists it, with no prop); pdx-otp-input is
        // form-associated; layout.css reads `pdx-row[gap]` and `[items]`.
        for (const t of ['<pdx-link to="/a" active-class="on">a</pdx-link>', '<pdx-otp-input name="code" form="f"></pdx-otp-input>',
            '<pdx-row gap="md" items="center"></pdx-row>']) {
            expect(unknown(compileTemplate(t)), t).toEqual([]);
        }
        // ...and only those: `name` on an element no form reads, `gap` where no stylesheet does.
        expect(unknown(compileTemplate('<pdx-button name="x" gap="md">b</pdx-button>')).map((w) => /"(\w+)"/.exec(w.message)?.[1])).toEqual(['name', 'gap']);
    });

    it('a word inside a quoted value is not an attribute', () => {
        expect(unknown(compileTemplate('<pdx-button title="icon size here" aria-label="icon x">b</pdx-button>'))).toEqual([]);
    });

    it('an unknown tag, or a compile without the manifest, says nothing', () => {
        expect(unknown(compileTemplate('<my-widget icon="plus"></my-widget>'))).toEqual([]);
        expect(unknown(compileTemplate('<pdx-button icon="plus">b</pdx-button>', false))).toEqual([]);
    });
});
