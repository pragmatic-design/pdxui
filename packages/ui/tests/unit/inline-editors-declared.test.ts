// parts.json says which components pdx-inline-edit draws each type's editor with, and the compiler
// imports an inline edit whose type is written in the markup without editors and with those. A type
// named with no editor where it needs one is an unknown element in place of the editor. So: the
// components named are exactly the editors the inline edit's whole entry imports; and a page with an
// inline edit of every type, compiled with the real compiler and resolver and given only what the
// compiler imported, edits every type with defined components. Alone in its file, so that nothing
// else has registered an editor.

import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../../../compiler/src/plugin';
import { injectComponentImports } from '../../../compiler/src/plugin-utils';
import { ComponentResolver } from '../../../compiler/src/component-resolver';
import { tick } from './helpers';

const UI = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(UI, 'package.json'), 'utf8')) as { exports: Record<string, { development?: string }> };
const { inlineEditors } = JSON.parse(readFileSync(join(UI, 'parts.json'), 'utf8')) as { inlineEditors: Record<string, string[]> };
const manifest = JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8')) as { modules: { path: string; declarations: { tagName?: string }[] }[] };
const tagOfModule = new Map(manifest.modules.flatMap((m) => m.declarations.filter((d) => d.tagName).map((d) => [m.path.replace(/^src\//, ''), d.tagName!] as const)));
const TYPES = Object.keys(inlineEditors);

const PAGE = `<template>
${TYPES.map((type) => `<pdx-inline-edit type="${type}" data-type="${type}"></pdx-inline-edit>`).join('\n')}
</template>
<script>
@tag 'inline-editors-page';
</script>`;

let imports: string[] = [];

beforeAll(async () => {
    const resolver = new ComponentResolver();
    resolver.registerUiManifest();
    const result = compile(PAGE, 'inline-editors-page.pdx', undefined, undefined, {
        logWarnings: false,
        importPathOf: (tag) => resolver.resolve(tag)?.importPath ?? null,
        basicFormPathOf: (tag) => resolver.resolve(tag)?.basicFormPath ?? null,
        inlineEditorsOf: (type) => resolver.inlineEditorsOf(type) ?? null,
    });
    const injected = injectComponentImports(result.code, 'inline-editors-page.pdx', PAGE, resolver, result.resolvedTemplate, undefined, result.internalTags, result.lazyTags, result.basicForms, result.formControls);
    // Match: a side-effect import of a module of the library. Groups: [1]=its path under @pdxui/ui
    imports = [...injected.matchAll(/^import ['"]@pdxui\/ui\/([\w/-]+)['"];?$/gm)].map((m) => m[1]);
    for (const path of imports) {
        const source = pkg.exports['./' + path]?.development;
        if (!source) throw new Error(`@pdxui/ui/${path} is not an export with a source`);
        await import(/* @vite-ignore */ join(UI, source));
    }
}, 120_000);

describe('parts.json: the editors of an inline edit', () => {
    it('names, in all, the editors the whole inline edit imports: none left out, none invented', () => {
        const source = readFileSync(join(UI, 'src', 'inline-edit', 'full.ts'), 'utf8');
        // Match: a side-effect import of a sibling component. Groups: [1]=its path from src/
        const whole = [...source.matchAll(/^import '\.\.\/([\w-]+\/[\w.-]+\.pdx)';/gm)].map((m) => tagOfModule.get(m[1])).filter(Boolean);
        expect([...new Set(Object.values(inlineEditors).flat())].sort()).toEqual([...whole].sort());
    });

    it('a page with an inline edit of every type is imported without editors, and with theirs', () => {
        expect(imports).toContain('inline-edit/basic');
        expect(imports, 'the whole inline edit, with every editor').not.toContain('inline-edit');
        expect(imports).toEqual(expect.arrayContaining(['number-input', 'select', 'color-picker', 'rating']));
        expect(imports, 'a boolean is toggled by a click, with no editor').not.toContain('switch');
    });

    for (const type of TYPES) {
        it(`${type}: its editor is drawn with defined components`, async () => {
            const el = document.createElement('pdx-inline-edit') as HTMLElement & { startEdit(): void; options: unknown; value: unknown };
            el.setAttribute('type', type);
            el.options = [{ value: 'a', label: 'A' }];
            document.body.appendChild(el);
            await tick(40);
            el.startEdit();
            await tick(40);
            if (type === 'boolean') {
                // A click toggles a boolean: no editor opens, so it names none.
                expect(el.value).toBe(true);
                expect(el.matches(':state(editing)'), 'no editor opens').toBe(false);
                el.remove();
                return;
            }
            const editor = el.querySelector('[data-part="editor"]');
            expect(editor, 'the editor is open').not.toBeNull();
            const custom = [...editor!.querySelectorAll('*')].map((node) => node.localName).filter((name) => name.includes('-'));
            expect(custom.sort(), `what ${type} draws`).toEqual(expect.arrayContaining(inlineEditors[type]));
            for (const name of custom) expect(customElements.get(name), `${type} draws <${name}>, which is not defined`).toBeDefined();
            // A type edited with the browser's own input draws one.
            if (inlineEditors[type].length === 0) expect(editor!.querySelector('input, textarea'), `${type} has no native field`).not.toBeNull();
            el.remove();
        }, 30_000);
    }
});
