import { describe, expect, it } from 'vitest';
import { compile } from '../src/plugin';
import { ComponentResolver } from '../src/component-resolver';
import { injectComponentImports } from '../src/plugin-utils';
import { shareStylesheetLoads } from '../src/preload-styles';

const literal = "{ fields: [{ name: 'title', type: 'text', label: label() }, { name: 'status', type: 'select', options: list }] }";
const script = (expr: string) => "const list = []; function label() { return 'Title'; } const schema = $derived(" + expr + ");";
const tag = '<pdx-auto-form :schema="schema"></pdx-auto-form>';
function emitted(body: string, template = tag, production = true, subset = true) {
    return compile('<template>@defer (idle) { ' + template + ' }</template><script>' + body + '</script>',
        'form-demo.pdx', undefined, undefined, {
            production, logWarnings: false,
            importPathOf: () => '@pdxui/ui/auto-form',
            basicFormPathOf: () => subset ? '@pdxui/ui/auto-form/basic' : null,
        }).code;
}

describe('schema imports', () => {
    it.each([true, false])('uses the subset for a closed local schema, production=%s', production => {
        expect(emitted(script(literal), tag, production)).toContain('@pdxui/ui/auto-form/basic');
    });

    it.each([true, false])('an escaped static source sample is not a second schema binding, production=%s', production => {
        const sample = '<pre><code>&lt;pdx-auto-form :schema="schema"&gt; const schema = &#36;derived(...)</code></pre>';
        expect(emitted(script(literal), tag + sample, production)).toContain('@pdxui/ui/auto-form/basic');
        for (const live of ['{{ schema }}', '<span :value="schema"></span>', '@if (schema) { yes }']) {
            expect(emitted(script(literal), tag + '<code>' + live + '</code>', production)).toMatch(/auto-form['"]/);
        }
    });

    it('can prove a local factory with dynamic options and two closed branches', () => {
        const factory = "function fields(item: unknown) { const list = [item]; return " + literal + "; }";
        expect(emitted(factory + script("list.length ? fields(1) : fields(null)"))).toContain('@pdxui/ui/auto-form/basic');
    });

    it.each([
        'remote()', "{ ...other, fields: [] }", "{ fields: [...list] }",
        "{ fields: [{type: 'text', ...other}] }", "{ fields: [{type: kind}] }",
        "{ fields: [{type: 'text', type: 'rating'}] }", "{ fields: [{type: 'custom'}] }",
        "{ fields: [{type: 'group', fields: []}] }", "{ fields: [], layout: 'wizard' }",
        "{ fields: [{ get type() { return 'text'; } }] }", "{ fields: [{type: 'text', [key]: 1}] }",
    ])('keeps the generic entry for %s', expr => {
        expect(emitted(script(expr))).toMatch(/auto-form['"]/);
    });

    it('rejects escapes, shadows, alternative fields and mixed uses of one tag', () => {
        for (const [source, markup] of [
            [script(literal) + ' expose(schema);', tag],
            [script(literal), tag + '<other-tag :value="schema"></other-tag>'],
            [script(literal), '@for (list as schema; track schema.id) { ' + tag + ' }'],
            [script(literal), tag.replace(':schema', ':fields="list" :schema')],
            [script(literal), tag + tag.replace('"schema"', '"other"')],
            ["function make() { if (x) return remote(); return " + literal + "; }" + script('make()'), tag],
        ]) expect(emitted(source, markup)).toMatch(/auto-form['"]/);
        expect(emitted(script(literal), tag, true, false)).toMatch(/auto-form['"]/);
    });
});

it('refuses a schema factory whose binding is overwritten', () => {
    const source = 'function make() { return ' + literal + '; } make = remote;' + script('make()');
    expect(emitted(source)).toMatch(/auto-form['"]/);
});

it('specializes an explicitly fixed text editor and keeps dynamic or implicit editor types open', () => {
    for (const [attrs, basic] of [
        ['type="text" :value="title"', true],
        [':type="kind"', false], ['type="rating"', false], ['', false],
        ['type="text" :type="other"', false], ['type="text" :ref="editor"', false],
    ] as const) {
        const code = emitted("const title = 'Title';", '<pdx-inline-edit ' + attrs + '></pdx-inline-edit>');
        expect(code.includes('/basic'), attrs).toBe(basic);
    }
});

it('the installed manifest exposes both graphs, including static imports and SSR', () => {
    const resolver = new ComponentResolver();
    expect(resolver.registerUiManifest()).toBe(true);
    for (const component of ['auto-form', 'edit-drawer', 'form-template', 'inline-edit']) {
        const name = 'pdx-' + component;
        const path = '@pdxui/ui/' + component;
        expect(resolver.resolve(name)?.importPath).toBe(path);
        expect(resolver.resolve(name)?.basicFormPath).toBe(path + '/basic');
        for (const ssr of [false, true]) {
            const attrs = component === 'inline-edit' ? 'type="text"' : ':schema="schema"';
            const source = '<template><' + name + ' ' + attrs + '></' + name + '></template><script>' + script(literal) + '</script>';
            const result = compile(source, 'test.pdx', undefined, undefined, {
                ssr, logWarnings: false, basicFormPathOf: t => resolver.resolve(t)?.basicFormPath ?? null,
            });
            const code = injectComponentImports(result.code, 'test.pdx', source, resolver,
                result.resolvedTemplate, undefined, [], [], result.basicForms);
            expect(code).toContain(path + '/basic');
            expect(resolver.resolveImports([name], '', 'test.pdx').join('')).not.toContain('/basic');
        }
    }
});

it('does not partially rewrite an unfamiliar Vite helper', () => {
    expect(shareStylesheetLoads('export const __vitePreload = () => { if (dep in seen) return; }')).toBeNull();
});
