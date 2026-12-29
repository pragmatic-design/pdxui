// A component's stylesheet travels with the component.
//
// A `base.css` that carried every component's CSS would make an app that renders two of them
// download the styles of all 114: 28.8 KB gzipped on the showcase, more than its entire JavaScript
// bundle, and render-blocking.
//
// So each component imports its own — `pdx-data-grid.pdx` imports
// `@pdxui/design/components/data-grid` — and the app ships the styles of what it renders.
//
// ⚠️ THE FAILURE THIS GUARDS IS SILENT AND PRODUCTION-ONLY: a component whose import is missing
// renders unstyled, and nothing throws. `pnpm certify` is the real proof — it measures every
// component's geometry across 13 themes from pages that get their CSS from the modules — but
// certify is minutes and this is milliseconds, and it names the file rather than the pixel.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scriptClassUse } from '../../compiler/src/class-sheet-imports';

const REPO = join(__dirname, '..', '..', '..');
const DESIGN = join(REPO, 'packages', 'design');
const UI_SRC = join(REPO, 'packages', 'ui', 'src');
const LAYERED = join(DESIGN, 'src', 'components', 'layered');
const SURFACES_LAYERED = join(DESIGN, 'src', 'surfaces', 'layered');

/**
 * The CSS-only tier among `components/` (#1564): sheets that belong to no single component, with an
 * entry each that the compiler imports for a template using one of their classes. Read from the map's
 * generator, the one place the list is kept.
 */
const { CSS_ONLY_COMPONENTS, classSheets, tierSheets, selectorsOf } = await import(pathToFileURL(join(DESIGN, 'scripts', 'gen-class-sheets.mjs')).href) as {
    CSS_ONLY_COMPONENTS: string[];
    classSheets: () => Record<string, string[]>;
    tierSheets: () => { file: string; entry: string }[];
    selectorsOf: (css: string) => string[];
};

/** Every layered component entry, by name. */
const entries = readdirSync(LAYERED).filter(f => f.endsWith('.css')).map(f => f.replace(/\.css$/, '')).sort();
/** The stylesheets that belong to a component, by name. */
const owned = entries.filter(n => !CSS_ONLY_COMPONENTS.includes(n));
/** The surfaces' entries, by name. */
const surfaces = readdirSync(SURFACES_LAYERED).filter(f => f.endsWith('.css')).map(f => f.replace(/\.css$/, '')).sort();

/** The component file of a ui/src directory: `pdx-<dir>.ts`, or `pdx-<dir>.pdx` for one written in .pdx (#1004). */
const componentFile = (dir: string): string | undefined =>
    [`pdx-${dir}.ts`, `pdx-${dir}.pdx`].map(f => join(UI_SRC, dir, f)).find(existsSync);

/** Component directories under ui/src that hold a `pdx-<dir>.ts` or `.pdx`. */
const uiDirs = readdirSync(UI_SRC).filter(d => componentFile(d) !== undefined).sort();

const sourceOf = (dir: string): string => readFileSync(componentFile(dir) as string, 'utf-8');

describe('the scan has something to scan', () => {
    it('found the component stylesheets and the components', () => {
        expect(owned.length, 'no layered component entries — run scripts/gen-layered-entries.mjs').toBeGreaterThan(50);
        expect(uiDirs.length, 'no component sources found').toBeGreaterThan(90);
    });
});

describe('every component that owns a stylesheet imports it', () => {
    for (const name of owned) {
        if (componentFile(name) === undefined) continue;
        it(`pdx-${name}`, () => {
            expect(sourceOf(name), `pdx-${name} does not import its own stylesheet — it renders unstyled in an app that takes @pdxui/design/base`)
                .toContain(`@pdxui/design/components/${name}.css'`);
        });
    }
});

describe('no component stylesheet is left with nobody to carry it', () => {
    /**
     * The other direction. `every component that owns a stylesheet imports it` catches a component
     * that lost its CSS; this catches a stylesheet that lost its component — a file still shipped
     * in `@pdxui/design/components` and reachable from no module, which is dead weight for the
     * app that takes the whole set and nothing at all for the app that does not.
     */
    function rendersChild(parent: string, name: string) {
        return new RegExp('<pdx-' + name + '(?=[\\s/>])').test(parent);
    }

    it('follows a bare, multiline or self-closing child and excludes longer tag names', () => {
        for (const tag of ['<pdx-tools>', '<pdx-tools\n x>', '<pdx-tools/>']) expect(rendersChild(tag, 'tools')).toBe(true);
        expect(rendersChild('<pdx-tools-panel a>', 'tools')).toBe(false);
    });

    it('every layered entry is imported by a component or its public feature module', () => {
        // A public component can load its own child on demand (Kanban's toolbar).
        // Follow a literal local import only when the parent renders that child.
        const sources = uiDirs.flatMap(dir => {
            const parent = sourceOf(dir);
            const children = [...parent.matchAll(/import\(['"]\.\/([\w-]+)\.pdx['"]\)/g)]
                .filter(([, name]) => rendersChild(parent, name))
                .map(([, name]) => readFileSync(join(UI_SRC, dir, name + '.pdx'), 'utf8'));
            return [parent, ...children];
        }).join('\n');
        // An opt-in feature such as time-picker/dial owns its sheet separately.
        // Check the public feature path and its direct stylesheet import. For example,
        // context-menu/radial.ts loads context-radial.css, not radial.css.
        const ui = JSON.parse(readFileSync(join(UI_SRC, '..', 'package.json'), 'utf-8')) as {
            exports: Record<string, string | Record<string, string>>;
        };
        const orphans = owned.filter(name => {
            const sheet = `@pdxui/design/components/${name}.css'`;
            if (sources.includes(sheet)) return false;
            return !Object.entries(ui.exports).some(([path, entry]) => {
                if (path.includes('*') || typeof entry === 'string' || !entry.import || !entry.development?.endsWith('.ts')) return false;
                if (entry.development !== './src/' + path.slice(2) + '.ts' && !entry.development.endsWith('/' + name + '.ts')) return false;
                return readFileSync(join(UI_SRC, '..', entry.development), 'utf-8').includes(`import '${sheet}`);
            });
        });
        expect(orphans, 'these stylesheets are unreachable from the public UI').toEqual([]);
    });

    /**
     * A handful of components own no stylesheet and have their classes written in another's file —
     * `.pdx-form-template-content` lives in form.css, where the form is. Their imports are in the
     * source with the reason next to them.
     *
     * Deriving that set precisely is harder than it looks: distinguishing "this file styles the
     * component" from "this file styles something INSIDE the component" needs real selector
     * analysis, and a cheap approximation is wrong in one direction or the other — it can have
     * `pdx-input` pulling in autocomplete.css and select.css, 16 KB for every app with a text
     * field. So the exact statement is not made here.
     *
     * The proof for that set is `pnpm certify`: 6263 geometric measurements, every component, 13
     * themes, from scenario pages that get their CSS from the modules they import. A component
     * whose styles do not travel fails a min-height or a radius there, loudly.
     */
    it('the components with no stylesheet of their own say where theirs comes from', () => {
        // A field or checkbox without a surrounding form still needs the warning style (#293).
        for (const dir of ['form-field', 'checkbox']) {
            expect(sourceOf(dir)).toContain("@pdxui/design/components/form-field.css'");
        }
        expect(readFileSync(join(DESIGN, 'src/components/form.css'), 'utf8')).toContain('@import "./form-field.css"');
        for (const dir of ['field-group', 'field-list', 'form-actions', 'form-section', 'form-template']) {
            expect(sourceOf(dir), `pdx-${dir}'s classes are written in form.css and it does not import it`)
                .toContain(`@pdxui/design/components/form.css'`);
        }
        expect(sourceOf('edit-drawer')).toContain(`@pdxui/design/components/drawer.css'`);
    });

    /**
     * The dialog queue's outlet draws with the dialog's classes, and its file is not named after its
     * directory (`overlay/pdx-overlay-outlet.pdx`), so the scan above never sees it. Without its own
     * import, its modal is styled only where some OTHER component has brought dialog.css — a grid, a
     * field group, a `pdx-dialog`. On a page holding the outlet alone: the backdrop `static`, 107px of
     * text and two buttons at the top of the page, nothing covered.
     */
    /**
     * `.pdx-chip` is drawn by chip.css, and a tag input or a multi-select draws its tags with it.
     * Without importing chip.css, their tags are styled only where a `pdx-chip` elsewhere on the page
     * has brought it. On the contract page, which holds the tag input alone: "react × vue ×" as plain
     * text, in 13 themes. Derived from the sources, so a new component that renders a chip is held
     * to it too.
     */
    it('every component that renders .pdx-chip carries chip.css', () => {
        const renders = uiDirs.filter(d => d !== 'chip' && /class="[^"]*\bpdx-chip\b(?!-)/.test(sourceOf(d)));
        expect(renders.length, 'no component renders a chip — the scan is not reading the sources').toBeGreaterThan(0);
        const missing = renders.filter(d => !sourceOf(d).includes(`@pdxui/design/components/chip.css'`));
        expect(missing, 'these render .pdx-chip and do not import chip.css').toEqual([]);
    });

    /**
     * The same failure twice more, visible on scenario pages that do not import the barrel:
     * pdx-split-button builds its menu with `.pdx-menu-item` (drawn by menu.css) and pdx-drawer's ✕
     * is a `.pdx-dialog-close` (drawn by dialog.css). Without the sheet, on a page holding each
     * alone: the split button's items 25.6px tall instead of 32, the drawer's close 24×28.8 instead
     * of 32×32. A class written in a template OR assigned from
     * code (`btn.className = 'pdx-menu-item'`) counts.
     */
    for (const [cls, sheet] of [['pdx-menu-item', 'menu'], ['pdx-dialog-close', 'dialog']] as const) {
        it(`every component that renders .${cls} carries ${sheet}.css`, () => {
            const uses = new RegExp(`(?:class="[^"]*|className\\s*=\\s*'[^']*)\\b${cls}\\b(?!-)`);
            const renders = uiDirs.filter(d => d !== sheet && uses.test(sourceOf(d)));
            expect(renders.length, `no component renders .${cls} — the scan is not reading the sources`).toBeGreaterThan(0);
            const missing = renders.filter(d => !sourceOf(d).includes(`@pdxui/design/components/${sheet}.css'`));
            expect(missing, `these render .${cls} and do not import ${sheet}.css`).toEqual([]);
        });
    }

    /**
     * A sheet of the CSS-only tier that styles a component's HOST travels with the component (#1564).
     * The compiler imports a sheet for the classes a template uses, and `pdx-button` uses none of
     * buttons.css's: its looks are keyed on `pdx-button[variant]`. So a component whose tag a tier
     * sheet's selector starts with imports that sheet itself, as pdx-select imports its own.
     * Derived from the selectors: a component styled that way tomorrow is held to it too.
     *
     * `pdx-row` is the one exception: inputs.css and forms.css name it only as the context of a field
     * inside it (`pdx-row > .pdx-input`), and the field brings the sheet.
     */
    it('every component whose host a tier sheet styles imports that sheet', () => {
        const CONTEXT_ONLY = new Set(['pdx-row']);
        const owed = new Map<string, Set<string>>();
        for (const { file, entry } of tierSheets()) {
            for (const selector of selectorsOf(readFileSync(file, 'utf-8'))) {
                for (const item of selector.split(',')) {
                    // Match: a selector item that starts with a tag, bare or in :where()/:is(). Groups: [1]=the tag
                    const tag = /^(?::where\(|:is\()?\s*(pdx-[\w-]+)/.exec(item.trim())?.[1];
                    if (!tag || CONTEXT_ONLY.has(tag) || componentFile(tag.slice(4)) === undefined) continue;
                    owed.set(tag, new Set([...(owed.get(tag) ?? []), entry]));
                }
            }
        }
        expect(owed.size, 'no tier sheet styles a component host — the scan is not reading the sheets').toBeGreaterThan(10);
        const missing = [...owed].flatMap(([tag, entries]) => [...entries]
            .filter(entry => !sourceOf(tag.slice(4)).includes(`'${entry}'`)).map(entry => `${tag}: ${entry}`));
        expect(missing, 'these components are styled by a tier sheet they do not import').toEqual([]);
    });

    /**
     * The compiler imports the sheet of a tier class a `.pdx` writes; it does not see a TypeScript
     * module, and the library's modules build DOM too — the grid's filter input is a `.pdx-input`
     * made in grid-filter.ts. Each such module imports the sheets its classes are in itself, read
     * with the compiler's own rule (`scriptClassUse`), so a module and a component are held alike.
     */
    it('every TypeScript module of the library imports the tier sheets of the classes it writes', () => {
        const map = classSheets();
        const modules: string[] = [];
        const walk = (dir: string): void => {
            for (const name of readdirSync(dir, { withFileTypes: true })) {
                const path = join(dir, name.name);
                // The generated icon and flag modules hold data, not markup.
                if (name.isDirectory()) { if (name.name !== 'pragmatic' && name.name !== 'flags') walk(path); continue; }
                if (name.name.endsWith('.ts') && !name.name.endsWith('.d.ts')) modules.push(path);
            }
        };
        walk(UI_SRC);
        expect(modules.length, 'no TypeScript module found under ui/src').toBeGreaterThan(50);
        const missing: string[] = [];
        let writing = 0;
        for (const file of modules) {
            const source = readFileSync(file, 'utf-8');
            const owed = new Set([...scriptClassUse(source).classes].flatMap(c => map[c] ?? []));
            if (owed.size > 0) writing++;
            for (const entry of owed) if (!source.includes(`'${entry}'`)) missing.push(`${file.slice(UI_SRC.length + 1).split('\\').join('/')}: ${entry}`);
        }
        expect(writing, 'no module writes a tier class — the scan is not reading them').toBeGreaterThan(0);
        expect(missing, 'these modules write a class of the CSS-only tier and do not import its sheet').toEqual([]);
    });

    it('the dialog queue\'s outlet carries the dialog\'s stylesheet', () => {
        const outlet = readFileSync(join(UI_SRC, 'overlay', 'pdx-overlay-outlet.pdx'), 'utf-8');
        expect(outlet, 'pdx-overlay-outlet draws .pdx-dialog-* and does not import dialog.css')
            .toContain(`@pdxui/design/components/dialog.css'`);
    });
});

describe('the package can be asked for each of them', () => {
    const pkg = JSON.parse(readFileSync(join(DESIGN, 'package.json'), 'utf-8')) as {
        exports: Record<string, string | Record<string, string>>;
    };

    it('every layered entry has an exports sub-path, and its .css twin with the same targets', () => {
        const missing = entries.filter(n => !(`./components/${n}` in pkg.exports));
        expect(missing, 'these stylesheets exist and no sub-path resolves to them').toEqual([]);
        // The `.css` name is the one a dependency can import (design-css-specifiers.test.ts).
        const twins = entries.filter(n => JSON.stringify(pkg.exports[`./components/${n}.css`]) !== JSON.stringify(pkg.exports[`./components/${n}`]));
        expect(twins, 'these have no .css sub-path, or one that lands elsewhere').toEqual([]);
    });

    it('and every sub-path lands in the components layer', () => {
        for (const name of entries) {
            const css = readFileSync(join(LAYERED, `${name}.css`), 'utf-8');
            expect(css, `${name} does not declare the layer order`).toContain('@layer pdx.reset,');
            expect(css, `${name} is imported without a layer — its rules would beat the consumer`)
                .toContain('layer(pdx.components)');
        }
    });

    // #1564: each surface is an entry, as the components are, and lands where base.css puts it.
    it('every surface has an exports sub-path, landing in the surfaces layer', () => {
        expect(surfaces, 'no layered surface entries — run scripts/gen-layered-entries.mjs').toEqual(['base', 'buttons', 'choices', 'fields', 'forms', 'inputs', 'slider']);
        expect(surfaces.filter(n => !(`./surfaces/${n}` in pkg.exports)), 'these surfaces have no sub-path').toEqual([]);
        expect(surfaces.filter(n => JSON.stringify(pkg.exports[`./surfaces/${n}.css`]) !== JSON.stringify(pkg.exports[`./surfaces/${n}`])),
            'these surfaces have no .css sub-path, or one that lands elsewhere').toEqual([]);
        for (const name of surfaces) {
            const css = readFileSync(join(SURFACES_LAYERED, `${name}.css`), 'utf-8');
            expect(css, `${name} does not declare the layer order`).toContain('@layer pdx.reset,');
            expect(css, `${name} is imported without a layer, or into another one`).toContain(`@import "../${name}.css" layer(pdx.surfaces);`);
        }
    });

    // The map the compiler reads (#1564): generated from the tier's stylesheets, so it is checked
    // against them, and every entry it names is one the package exports.
    it('class-sheets.json is the map of the stylesheets as they are, and names only exported entries', () => {
        const file = JSON.parse(readFileSync(join(DESIGN, 'src', 'class-sheets.json'), 'utf-8')) as { classes: Record<string, string[]> };
        expect(file.classes, 'stale: run `node packages/design/scripts/gen-class-sheets.mjs` and commit').toEqual(classSheets());
        expect(Object.keys(file.classes).length, 'the map names no class').toBeGreaterThan(200);
        expect(file.classes['pdx-table']).toEqual(['@pdxui/design/components/table.css']);
        expect(file.classes['pdx-input']).toEqual(['@pdxui/design/surfaces/inputs.css']);
        const named = [...new Set(Object.values(file.classes).flat())];
        expect(named.filter(e => !(`.${e.slice('@pdxui/design'.length)}` in pkg.exports)), 'the map names entries the package does not export').toEqual([]);
        expect(pkg.exports['./class-sheets.json'], 'the compiler cannot ask the package for its map').toBe('./src/class-sheets.json');
    });

    /**
     * The entries are GENERATED from base.css's layer order by `pnpm build`, and nothing in the gate
     * runs the build: a layer added to base.css leaves the committed entries on the old order until
     * something builds the tree from scratch. An entry imported alone declares the order, so a stale
     * one is the order the app gets.
     */
    it('every entry declares the layer order base.css declares today', () => {
        const order = readFileSync(join(DESIGN, 'src', 'base.css'), 'utf-8').split(/\r?\n/).find(l => l.startsWith('@layer '));
        expect(order, 'base.css declares no layer order').toBeTruthy();
        const dirs = [LAYERED, SURFACES_LAYERED, join(DESIGN, 'src', 'themes', 'layered')];
        const stale = dirs.flatMap(d => readdirSync(d).filter(f => f.endsWith('.css'))
            .filter(f => !readFileSync(join(d, f), 'utf-8').split(/\r?\n/).includes(order as string)).map(f => f));
        // native.css (#1564) is written by hand and imported on its own, so it declares the order too.
        if (!readFileSync(join(DESIGN, 'src', 'native.css'), 'utf-8').split(/\r?\n/).includes(order as string)) stale.push('native.css');
        expect(stale, 'stale: run `node packages/design/scripts/gen-layered-entries.mjs` and commit').toEqual([]);
    });

    /** The files a stylesheet imports, in order. */
    const importsOf = (file: string): string[] =>
        [...readFileSync(join(DESIGN, 'src', file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\s+"([^"]+)"/g)].map(m => m[1]);

    // #1564: base is the foundations, and the CSS-only tier travels with what uses it. A surface or a
    // shared sheet back in base would be in every app's first paint again, whatever it renders.
    it('base.css is the foundations, and nothing of the CSS-only tier', () => {
        expect(importsOf('base.css')).toEqual([
            './reset.css', './tokens.css', './preferences.css', './layout.css', './typography.css',
            './media.css', './adaptive.css', './composition.css', './print.css',
        ]);
    });

    it('the aggregate import includes every component stylesheet exactly once', () => {
        // form.css itself imports form-field.css. Count nested imports too.
        const collected = importsOf('components/_all.css');
        const visited = new Set<string>();
        for (const path of collected) {
            if (visited.has(path)) continue;
            visited.add(path);
            collected.push(...importsOf('components/' + path));
        }
        expect(collected.sort()).toEqual(owned.map(name => './' + name + '.css').sort());
    });

    it('native.css is every sheet of the CSS-only tier, and pragmatic-design.css still carries all of it', () => {
        expect(importsOf('native.css')).toEqual(['./surfaces/_all.css', ...['table', 'nav', 'code', 'feedback', 'drop-zone', 'transformable'].map(n => `./components/${n}.css`)]);
        expect([...CSS_ONLY_COMPONENTS].sort(), 'the tier\'s list and native.css disagree').toEqual(['code', 'drop-zone', 'feedback', 'nav', 'table', 'transformable']);
        expect(importsOf('pragmatic-design.css').slice(0, 3)).toEqual(['./base.css', './native.css', './components/_all.css']);
        expect(pkg.exports['./native'], 'no sub-path for the tier').toEqual({ development: './src/native.css', default: './dist/native.css' });
    });
});
