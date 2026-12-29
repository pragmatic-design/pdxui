// The sheets of the CSS-only classes a .pdx uses are imported (#1564).
//
// `@pdxui/design/base` is the foundations; `.pdx-table`, `.pdx-input`, the alerts and the rest of the
// CSS-only tier are each in a sheet of their own, and the compiler imports the sheets of the classes a
// template or a script names, from the design package's map. A class built at run time from a prefix
// the map bounds imports what the prefix reaches; one that bounds nothing is PDX_RUNTIME_CLASS.

import { describe, it, expect } from 'vitest';
import { classSheetUse, loadClassSheets, DROP_ZONE_SHEET, type ClassSheets } from '../src/class-sheet-imports';
import { ComponentResolver } from '../src/component-resolver';
import { injectComponentImports } from '../src/plugin-utils';
import { compile } from '../src/plugin';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The `.css` names: what the map carries and the compiler writes (a library module's import must
// survive Vite's dependency pre-bundle, which only a `.css` specifier does).
const TABLE = '@pdxui/design/components/table.css';
const FEEDBACK = '@pdxui/design/components/feedback.css';
const INPUTS = '@pdxui/design/surfaces/inputs.css';
const BUTTONS = '@pdxui/design/surfaces/buttons.css';

/** A map in the shape of the design package's, small enough to read. */
const SHEETS: ClassSheets = new Map([
    ['pdx-table', [TABLE]],
    ['pdx-table-striped', [TABLE]],
    ['pdx-alert', [FEEDBACK]],
    ['pdx-alert-info', [FEEDBACK]],
    ['pdx-alert-error', [FEEDBACK]],
    ['pdx-input', [INPUTS]],
    ['pdx-badge', [BUTTONS, FEEDBACK]],
]);

describe('the classes a template names import their sheets', () => {
    it('a class on plain markup imports its sheet', () => {
        expect(classSheetUse('<table class="pdx-table pdx-table-striped"></table>', '', SHEETS).entries).toEqual([TABLE]);
    });

    it('a template with no class of the tier imports nothing', () => {
        expect(classSheetUse('<div class="card"><p>hello</p></div>', '', SHEETS).entries).toEqual([]);
    });

    it('a class name displayed as text does not ship a stylesheet', () => {
        expect(classSheetUse('<p>See <code>pdx-table</code> and <span> pdx-input </span></p>', '', SHEETS).entries).toEqual([]);
        expect(classSheetUse('<span>pdx-table</span><table class="pdx-table"></table>', '', SHEETS).entries).toEqual([TABLE]);
        expect(classSheetUse(`@let kind = ok ? 'pdx-input' : ''; <input :class="kind">`, '', SHEETS).entries).toEqual([INPUTS]);
    });

    it('a class two sheets name imports both', () => {
        expect(classSheetUse('<span class="pdx-badge">3</span>', '', SHEETS).entries).toEqual([FEEDBACK, BUTTONS]);
    });

    it('a :class object\'s key and a string in a binding count', () => {
        expect(classSheetUse(`<div :class="{ 'pdx-alert-info': on }"></div>`, '', SHEETS).entries).toEqual([FEEDBACK]);
        expect(classSheetUse(`<input :class="bad ? 'pdx-input' : ''">`, '', SHEETS).entries).toEqual([INPUTS]);
    });

    it('a comment is not a use, and neither is a tag\'s name', () => {
        expect(classSheetUse('<!-- class="pdx-table" --><pdx-table-view></pdx-table-view>', '', SHEETS).entries).toEqual([]);
    });

    it('an attribute\'s name is not a class: an event, a binding, a plain attribute (#1975)', () => {
        // `@pdx-input` is the name of an event the menu fires, as `@pdx-toggle` was on the showcase's
        // shell: read as a class, it imported the forms' sheet into every route's first paint.
        expect(classSheetUse('<x-nav @pdx-input="onInput"></x-nav>', '', SHEETS).entries).toEqual([]);
        expect(classSheetUse('<x-nav :pdx-table="rows" pdx-alert = "on"></x-nav>', '', SHEETS).entries).toEqual([]);
        // The control: the same name as a class, beside the event, is still one.
        expect(classSheetUse('<x-nav @pdx-input="onInput" class="pdx-input"></x-nav>', '', SHEETS).entries).toEqual([INPUTS]);
    });

    it('a run-time class from a prefix the map bounds imports what the prefix reaches, with no warning', () => {
        const binding = classSheetUse(`<div :class="'pdx-alert-' + kind"></div>`, '', SHEETS);
        expect(binding).toEqual({ entries: [FEEDBACK], unbounded: [] });
        const literal = classSheetUse('<div :class="`pdx-alert-${kind}`"></div>', '', SHEETS);
        expect(literal).toEqual({ entries: [FEEDBACK], unbounded: [] });
    });

    it('a run-time class from `pdx-` alone bounds nothing: it is reported, and imports nothing', () => {
        expect(classSheetUse(`<div :class="'pdx-' + name"></div>`, '', SHEETS)).toEqual({ entries: [], unbounded: ['pdx-'] });
    });
});

describe('the classes a script writes import their sheets', () => {
    it('a class assigned from code counts, a comment does not', () => {
        const script = "// pdx-alert\nel.className = 'pdx-table x';";
        expect(classSheetUse('<div></div>', script, SHEETS).entries).toEqual([TABLE]);
    });

    it('a prefix concatenated or in a template literal is bounded as in the template', () => {
        expect(classSheetUse('<div></div>', "el.classList.add('pdx-alert-' + kind);", SHEETS).entries).toEqual([FEEDBACK]);
        expect(classSheetUse('<div></div>', 'el.className = `pdx-alert-${kind}`;', SHEETS).entries).toEqual([FEEDBACK]);
    });

    it('a string that is not a class is not one: a tag name, an event name, a selector', () => {
        const script = "document.createElement('pdx-input');\nel.dispatchEvent(new Event('pdx-table'));\nel.querySelector('.pdx-alert');";
        expect(classSheetUse('<div></div>', script, SHEETS).entries).toEqual([]);
    });

    it('classList, setAttribute(\'class\'), a class property and a class="" in markup are classes', () => {
        expect(classSheetUse('<div></div>', "el.classList.toggle('pdx-table', on);", SHEETS).entries).toEqual([TABLE]);
        expect(classSheetUse('<div></div>', "el.setAttribute('class', 'pdx-input');", SHEETS).entries).toEqual([INPUTS]);
        expect(classSheetUse('<div></div>', "const o = { class: 'pdx-alert' };", SHEETS).entries).toEqual([FEEDBACK]);
        expect(classSheetUse('<div></div>', "host.innerHTML = '<span class=\"pdx-badge\">1</span>';", SHEETS).entries).toEqual([FEEDBACK, BUTTONS]);
    });

    it('an import\'s specifier is not a class', () => {
        expect(classSheetUse('<div></div>', "import x from './pdx-table';", SHEETS).entries).toEqual([]);
    });

    it('a script that uses core\'s drop zones imports the sheet that paints them', () => {
        expect(classSheetUse('<div></div>', "import { useDropZone } from '@pdxui/core';\nuseDropZone(() => el, {});", SHEETS).entries).toEqual([DROP_ZONE_SHEET]);
        expect(classSheetUse('<div></div>', "import { useSortable } from '@pdxui/core';", SHEETS).entries).toEqual([DROP_ZONE_SHEET]);
        expect(classSheetUse('<div></div>', 'const useDrop = 1;', SHEETS).entries).toEqual([]);
    });
});

describe('the map is the design package\'s', () => {
    it('read from the monorepo, it carries the tier\'s classes', () => {
        const map = loadClassSheets();
        expect(map, 'no class-sheets.json found from the compiler').not.toBeNull();
        expect(map!.get('pdx-table')).toEqual([TABLE]);
        expect(map!.size).toBeGreaterThan(200);
    });

    it('a project that depends on the package reads the map of the one it has installed', () => {
        // @pdxui/ui depends on @pdxui/design: pnpm links it in ui's node_modules.
        const map = loadClassSheets(join(__dirname, '..', '..', 'ui'));
        expect(map?.get('pdx-input')).toEqual([INPUTS]);
    });

    it('a project that cannot resolve the package gets none: nothing is imported from it', () => {
        // A project outside the repository, with a package.json and no node_modules: Node finds no
        // @pdxui/design from it, and it is not inside the monorepo the fallback reads.
        const root = mkdtempSync(join(tmpdir(), 'pdx-no-design-'));
        try {
            writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'no-design', dependencies: {} }));
            expect(loadClassSheets(root)).toBeNull();
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});

describe('the compiled module imports them', () => {
    function compiled(template: string, script = 'let x = $signal(0);'): string {
        const source = [`<template>${template}</template>`, '<script>', script, '</script>'].join('\n');
        const resolver = new ComponentResolver();
        resolver.registerUiManifest();
        resolver.registerClassSheets();
        return injectComponentImports(compile(source, 'sheets.pdx').code, 'sheets.pdx', source, resolver);
    }

    it('a template with a tier class and no tag gets the sheet\'s import', () => {
        expect(compiled('<table class="pdx-table"><tr><td>1</td></tr></table>')).toContain(`import "${TABLE}";`);
    });

    it.each([
        ['accordion', 'accordion'], ['banner', 'banner'], ['chip', 'chip'], ['dialog', 'dialog'],
        ['drawer', 'drawer'], ['kbd', 'kbd'], ['menu', 'menu'], ['pagination', 'pagination'],
        ['stepper', 'pagination'], ['popover', 'popover'], ['progress', 'progress'],
        ['segmented', 'segmented'], ['tab', 'tabs'], ['toast', 'toast'], ['toolbar', 'toolbar'],
    ])('loads the native .pdx-%s family without a custom element', (name, sheet) => {
        const code = compiled(`<div class="pdx-${name}"></div>`);
        expect(code).toContain(`@pdxui/design/components/${sheet}.css`);
        expect(code).not.toContain('@pdxui/ui/');
    });

    it('keeps variant selectors scoped to their owner', () => {
        const code = compiled('<button class="pdx-button pdx-primary pdx-ghost"></button>');
        expect(code).not.toContain('/chip.css');
        expect(code).not.toContain('/toolbar.css');
    });

    it('a field warning on native markup brings its message style without styling unrelated inputs', () => {
        const warning = '@pdxui/design/components/form-field.css';
        expect(compiled('<span class="pdx-field-warning">Check spelling</span>')).toContain(warning);
        expect(compiled('<div class="pdx-input-wrap"></div>')).not.toContain(warning);
    });

    it('an empty list can render shared empty-state parts without registering the host', () => {
        const code = compiled('<div></div>', "const title = document.createElement('div'); title.className = 'pdx-empty-state-title';");
        expect(code).toContain('@pdxui/design/components/empty-state.css');
        expect(code).not.toContain('@pdxui/ui/empty-state');
    });

    it('a template with neither gets none', () => {
        expect(compiled('<p>hello</p>')).not.toContain('@pdxui/design');
    });

    it('a sheet the module imports already is not imported twice', () => {
        const code = compiled('<table class="pdx-table"></table>', `import '${TABLE}';\nlet x = $signal(0);`);
        expect(code.split(TABLE).length - 1).toBe(1);
    });

    it('nor when the module names it without .css, as an app may', () => {
        const bare = TABLE.replace(/\.css$/, '');
        const code = compiled('<table class="pdx-table"></table>', `import '${bare}';\nlet x = $signal(0);`);
        expect(code.split(bare).length - 1, 'the sheet is imported by both of its names').toBe(1);
    });

    it('PDX_RUNTIME_CLASS reaches the structured channel, naming the import that brings every sheet', () => {
        const source = [`<template><div :class="'pdx-' + name"></div></template>`, '<script>', "let name = $signal('table');", '</script>'].join('\n');
        const resolver = new ComponentResolver();
        resolver.registerClassSheets();
        const { warnings } = compile(source, 'runtime.pdx', undefined, undefined, { classSheets: resolver.classSheets ?? undefined });
        const hit = warnings.find((w) => w.code === 'PDX_RUNTIME_CLASS');
        expect(hit, 'no PDX_RUNTIME_CLASS for a class built from `pdx-`').toBeDefined();
        expect(hit!.hint ?? '').toContain('@pdxui/design/native');
    });

    it('and is quiet for a file that imports a sheet of the tier itself: it has said which', () => {
        const source = [`<template><button :class="'pdx-' + variant">x</button></template>`, '<script>', `import '${BUTTONS}';`, "let variant = $signal('primary');", '</script>'].join('\n');
        const resolver = new ComponentResolver();
        resolver.registerClassSheets();
        const { warnings } = compile(source, 'variant.pdx', undefined, undefined, { classSheets: resolver.classSheets ?? undefined });
        expect(warnings.filter((w) => w.code === 'PDX_RUNTIME_CLASS')).toEqual([]);
    });

    it('whichever of the sheet\'s two names the file imports it by', () => {
        const bare = BUTTONS.replace(/\.css$/, '');
        const source = [`<template><button :class="'pdx-' + variant">x</button></template>`, '<script>', `import '${bare}';`, "let variant = $signal('primary');", '</script>'].join('\n');
        const resolver = new ComponentResolver();
        resolver.registerClassSheets();
        const { warnings } = compile(source, 'variant-bare.pdx', undefined, undefined, { classSheets: resolver.classSheets ?? undefined });
        expect(warnings.filter((w) => w.code === 'PDX_RUNTIME_CLASS')).toEqual([]);
    });

    it('and is quiet for a prefix the map bounds', () => {
        const source = [`<template><div :class="'pdx-alert-' + kind"></div></template>`, '<script>', "let kind = $signal('info');", '</script>'].join('\n');
        const resolver = new ComponentResolver();
        resolver.registerClassSheets();
        const { warnings } = compile(source, 'bounded.pdx', undefined, undefined, { classSheets: resolver.classSheets ?? undefined });
        expect(warnings.filter((w) => w.code === 'PDX_RUNTIME_CLASS')).toEqual([]);
    });
});
