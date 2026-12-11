// `@lazy` (#1778): a tag the component loads itself. The template renders it as markup, on the server
// and in the browser, and the compiler does not import it with the component: the component's own
// code loads its definition where it needs it, in an effect, so only in a browser.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { analyzeScript } from '../src/compiler/script-analyzer';
import { ComponentResolver } from '../src/component-resolver';
import { injectComponentImports } from '../src/plugin-utils';

const codes = (ws: { code: string }[]) => ws.map((w) => w.code);

const SOURCE = '<template><pdx-icon :name="icon"></pdx-icon><pdx-badge></pdx-badge></template>\n'
    + '<script>\n@lazy pdx-icon;\n@prop icon: string = \'\';\n</script>\n';
const FILE = 'packages/ui/src/x/pdx-x.pdx';

function uiResolver(): ComponentResolver {
    const r = new ComponentResolver();
    r.registerUiManifest();
    return r;
}

describe('the @lazy rune', () => {
    it('names the tags, and is no unknown declaration', () => {
        const a = analyzeScript('@lazy pdx-icon, app-chart;\n@prop icon: string = \'\';', FILE);
        expect(a.lazyTags).toEqual(['pdx-icon', 'app-chart']);
        expect(codes(a.warnings)).toEqual([]);
        expect(analyzeScript('@prop icon: string = \'\';', FILE).lazyTags).toBeUndefined();
    });

    it('a name that is not a custom element\'s is PDX_LAZY_NOT_A_TAG', () => {
        const w = analyzeScript('@lazy icon;', FILE).warnings.find((x) => x.code === 'PDX_LAZY_NOT_A_TAG');
        expect(w?.severity).toBe('error');
        expect(w?.message).toContain("'icon'");
    });

    it('changes nothing in the module: the tag renders as it would without it', () => {
        const without = SOURCE.replace('@lazy pdx-icon;\n', '');
        for (const production of [false, true]) {
            const a = compile(SOURCE, FILE, [], undefined, { production });
            const b = compile(without, FILE, [], undefined, { production });
            expect(a.code, production ? 'build' : 'dev').toBe(b.code);
        }
    });

    it('a @lazy tag no template names is PDX_LAZY_UNUSED', () => {
        const unused = SOURCE.replace('@lazy pdx-icon;', '@lazy pdx-icon, pdx-chart;');
        const w = compile(unused, FILE).warnings.filter((x) => x.code === 'PDX_LAZY_UNUSED');
        expect(w.map((x) => x.message)).toEqual([expect.stringContaining("'pdx-chart'")]);
        expect(w[0].severity).toBe('warn');
        expect(codes(compile(SOURCE, FILE).warnings)).not.toContain('PDX_LAZY_UNUSED');
    });
});

describe('the imports of a component with a @lazy tag', () => {
    it('leave the @lazy tag out, and keep the others', () => {
        const r = compile(SOURCE, FILE);
        expect(r.lazyTags).toEqual(['pdx-icon']);
        const code = injectComponentImports('import x from "y";\n', FILE, SOURCE, uiResolver(), undefined, undefined, [], r.lazyTags);
        expect(code).toContain("import '@pdxui/ui/badge';");
        expect(code).not.toContain('@pdxui/ui/icon');
    });

    it('the control: without @lazy the tag is imported with the component', () => {
        const without = SOURCE.replace('@lazy pdx-icon;\n', '');
        expect(compile(without, FILE).lazyTags).toBeUndefined();
        const code = injectComponentImports('import x from "y";\n', FILE, without, uiResolver());
        expect(code).toContain("import '@pdxui/ui/icon/pdx-icon';");
    });
});
