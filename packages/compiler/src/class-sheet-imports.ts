// The stylesheets of the CSS-only classes a component uses, as imports (#1564).
//
// `@pdxui/design/base` is the foundations: reset, tokens, layout, typography. The classes a developer
// puts on plain HTML — `.pdx-btn-group`, `.pdx-input`, `.pdx-table`, the alerts and badges — are each
// in a sheet of their own, and the compiler imports the sheets of the classes a `.pdx` uses, as it
// imports the module of every tag. The map from class to sheet is the design package's
// (`@pdxui/design/class-sheets.json`, generated from its selectors), read from the package the project
// has installed: a project without it gets no import it could not resolve.
//
// Read where a class can be written:
//   - in the template, every `pdx-` class name outside a comment and a tag name — a `class`, a
//     `:class` object's key, a string in a binding;
//   - in the script, the strings that become a class — `el.className = 'pdx-table'`,
//     `classList.add(…)`, a `class="…"` in a string of markup (`scriptClassUse`); a tag name, an event
//     name, a selector and a comment are not.
// A class built at run time from a known prefix (`'pdx-alert-' + kind`, `` `pdx-alert-${kind}` ``)
// imports every sheet a class with that prefix is in: the compiler can bound it, so the app needs no
// line of its own. A prefix that bounds nothing — `'pdx-' + x` — is PDX_RUNTIME_CLASS, which names the
// import that brings every sheet. And a script that uses core's drop zones (`useDropZone`,
// `useSortable`) imports the sheet that paints the state they write, which no class names.

import ts from 'typescript';
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { parseTs } from './compiler/parse-ts';
import { moduleDir } from './module-dir';
import { isSpace, removeHtmlComments } from './text-scan';
import type { ValidationWarning } from './compiler/validate';

/** Each class of the CSS-only tier, and the entries whose selectors name it. */
export type ClassSheets = ReadonlyMap<string, readonly string[]>;

// Every sheet is named by its `.css` file. An import the compiler writes into a library module ends up
// in that package's dist, and Vite pre-bundles a dependency before `vite dev` serves it: a specifier
// without the extension is bundled by esbuild into a `.vite/deps/*.css` nothing loads, and the
// component renders unstyled. The package exports both names; an app's own import may use either.

/** The sheet that paints the state core's drop zones write (`data-pdx-drop`), which no class names. */
export const DROP_ZONE_SHEET = '@pdxui/design/components/drop-zone.css';
/** Every sheet of the tier, for an app that styles markup the compiler does not see. */
export const NATIVE_SHEET = '@pdxui/design/native.css';

/** A design specifier without its `.css`, so that both names of one sheet compare equal. */
const sheetName = (specifier: string): string => specifier.replace(/\.css$/, '');
/** The core functions whose zones paint with `DROP_ZONE_SHEET`. */
const DROP_ZONE_USERS = ['useDropZone', 'useSortable'];

/**
 * The design package's map, as the project at `root` resolves it; for a root with no package.json (a
 * package of this repository that is not an app: its tests, a demo folder), the monorepo's
 * `packages/design`. Null when there is none: the project does not use the design package, and nothing
 * is imported from it.
 */
export function loadClassSheets(root?: string): ClassSheets | null {
    const projectJson = root ? join(root, 'package.json') : null;
    const file = projectJson && existsSync(projectJson) ? resolveFrom(projectJson) : monorepoMap(moduleDir());
    if (!file) return null;
    try {
        const { classes } = JSON.parse(readFileSync(file, 'utf-8')) as { classes?: Record<string, string[]> };
        return classes ? new Map(Object.entries(classes)) : null;
    } catch { return null; } // unreadable map → the project imports nothing from it
}

/**
 * The map of the `@pdxui/design` in the `node_modules` folders from the project's directory up, where
 * the project's own dependency is (pnpm links it there), or null when it has none, or one that publishes
 * no map. Not Node's resolution: under `pnpm exec`, NODE_PATH reaches the workspace's packages from any
 * folder, and a project that does not depend on the package would get imports it cannot resolve.
 */
function resolveFrom(packageJson: string): string | null {
    let dir = dirname(packageJson);
    for (let i = 0; i < 8; i++) {
        const pkgFile = join(dir, 'node_modules', '@pdxui', 'design', 'package.json');
        if (existsSync(pkgFile)) {
            try {
                const target = (JSON.parse(readFileSync(pkgFile, 'utf-8')) as { exports?: Record<string, unknown> }).exports?.['./class-sheets.json'];
                return typeof target === 'string' ? join(dirname(pkgFile), target) : null;
            } catch { return null; } // an unreadable package.json → no map from it
        }
        const up = dirname(dir);
        if (up === dir) break;
        dir = up;
    }
    return null;
}

/** `packages/design/src/class-sheets.json` of the monorepo above `from`, or null outside one. */
function monorepoMap(from: string): string | null {
    let dir = from;
    for (let i = 0; i < 6; i++) {
        const file = join(dir, 'packages', 'design', 'src', 'class-sheets.json');
        if (existsSync(file)) return file;
        const up = dirname(dir);
        if (up === dir) break;
        dir = up;
    }
    return null;
}

/** What a component's template and script ask of the tier: the entries to import, and the prefixes no class bounds. */
export interface ClassSheetUse {
    /** The entries, sorted, each once. */
    entries: string[];
    /** The run-time prefixes that bound no class of the map and are too wide to import from (`pdx-`). */
    unbounded: string[];
}

/**
 * The entries `template` and `script` need: the sheets of each class they name, of every class a
 * run-time prefix can reach, and the drop-zone sheet for a script that uses core's drop zones.
 */
export function classSheetUse(template: string, script: string, sheets: ClassSheets): ClassSheetUse {
    const classes = new Set<string>();
    const prefixes = new Set<string>();
    templateNames(template, classes, prefixes);
    const usesDropZones = scriptNames(script, classes, prefixes);

    const entries = new Set<string>();
    for (const cls of classes) for (const entry of sheets.get(cls) ?? []) entries.add(entry);
    const unbounded: string[] = [];
    for (const prefix of prefixes) {
        // `pdx-` alone reaches every sheet of the tier: that is the native entry's job, and the
        // compiler says so rather than import all of it into a component.
        if (prefix === 'pdx-') { unbounded.push(prefix); continue; }
        for (const [cls, of] of sheets) if (cls.startsWith(prefix)) for (const entry of of) entries.add(entry);
    }
    if (usesDropZones) entries.add(DROP_ZONE_SHEET);
    return { entries: [...entries].sort(), unbounded: unbounded.sort() };
}

/**
 * PDX_RUNTIME_CLASS for each run-time prefix of `template` and `script` that no class of the map
 * bounds: the compiler cannot know which sheets the class will need. A script that imports a sheet of
 * the tier itself has said which (`pdx-${variant}` on a button imports the buttons' sheet), and is not
 * told. At the prefix's first use in `source`, the whole file.
 */
export function runtimeClassWarnings(template: string, script: string, sheets: ClassSheets, source: string): ValidationWarning[] {
    const tier = new Set([...sheets.values()].flat().concat(NATIVE_SHEET, DROP_ZONE_SHEET).map(sheetName));
    // Match: a side-effect import of a module. Groups: [1]=the specifier
    if ([...script.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)].some((m) => tier.has(sheetName(m[1])))) return [];
    return classSheetUse(template, script, sheets).unbounded.map((prefix) => {
        const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Match: the prefix where a string ends before a `+`, or a template literal before `${`.
        const at = new RegExp(`${escaped}(?=['"]\\s*\\+|\\$\\{)`).exec(source)?.index;
        const before = at === undefined ? '' : source.slice(0, at);
        return {
            code: 'PDX_RUNTIME_CLASS',
            severity: 'warn' as const,
            message: `A class is built at run time from \`${prefix}\`, which every stylesheet of the CSS-only tier begins with: the compiler cannot tell which of them to import.`,
            hint: `Write the class, or a longer prefix (\`'pdx-alert-' + kind\`), or import the sheet of the classes it can take (\`import '@pdxui/design/surfaces/buttons';\` for a button's variant), or every sheet with \`import '${NATIVE_SHEET}';\`.`,
            ...(at === undefined ? {} : { line: before.split('\n').length, column: at - before.lastIndexOf('\n') }),
        };
    });
}

/** The import lines for `use`, leaving out an entry `code` already imports, by either of its names. */
export function classSheetImportLines(use: ClassSheetUse, code: string): string[] {
    return use.entries
        .filter((entry) => [entry, sheetName(entry)].every((name) => !code.includes(`'${name}'`) && !code.includes(`"${name}"`)))
        .map((entry) => `import ${JSON.stringify(entry)};`);
}

// Match: a run-time prefix, a `pdx-…-` that a string ends with before a `+`, or a template literal
// before its first `${`. Groups: [1]=the prefix
const PREFIX = /(pdx-(?:[\w-]*-)?)(?:['"]\s*\+|\$\{)/g;
// Match: a class name of the design system. The lookbehind rejects a tag name (`<pdx-table`,
// `</pdx-x`) and a longer word (`app-pdx-x`); the lookahead, a name that goes on, and an attribute's
// name (`@pdx-toggle="…"`, `:pdx-x="…"`, `pdx-theme="…"`), which a `=` follows (#1975). Groups: none
const CLASS = /(?<![<\w/-])pdx-[\w-]*[\w](?![\w-]|\s*=)/g;

/** The classes and run-time prefixes the template names, its comments left out. */
function templateNames(template: string, classes: Set<string>, prefixes: Set<string>): void {
    const text = removeHtmlComments(template);
    for (const m of text.matchAll(PREFIX)) prefixes.add(m[1]);
    for (const m of text.matchAll(CLASS)) {
        // A bare name between tags is text, e.g. <code>pdx-progress</code>.
        // Keep expressions outside opening tags: @let can supply a class too.
        let left = m.index - 1;
        while (isSpace(text[left])) left--;
        if (text[left] === '>') {
            let right = m.index + m[0].length;
            while (isSpace(text[right])) right++;
            if (text[right] === '<') continue;
        }
        classes.add(m[0]);
    }
}

/** What a script asks of the tier: the classes and run-time prefixes it writes, and whether it uses core's drop zones. */
export interface ScriptClassUse {
    classes: Set<string>;
    prefixes: Set<string>;
    dropZones: boolean;
}

/** Fills `into` from `scriptNames`, returning whether the script uses core's drop zones. */
function scriptNames(script: string, classes: Set<string>, prefixes: Set<string>): boolean {
    const use = scriptClassUse(script);
    for (const c of use.classes) classes.add(c);
    for (const p of use.prefixes) prefixes.add(p);
    return use.dropZones;
}

/**
 * The classes and run-time prefixes a script writes, read from its TypeScript tree where a string
 * becomes a class: assigned to `className`, passed to `classList.add/toggle/replace` or to
 * `setAttribute('class', …)`, a `class`/`className` property, or a `class="…"` inside a string of
 * markup. A string anywhere else — a tag name, an event name, a selector — is not a class, and a
 * comment and an import's specifier are not strings of the program. Also whether the script uses
 * one of core's drop-zone functions.
 */
export function scriptClassUse(script: string): ScriptClassUse {
    const use: ScriptClassUse = { classes: new Set(), prefixes: new Set(), dropZones: false };
    if (!script.includes('pdx-') && !DROP_ZONE_USERS.some((name) => script.includes(name))) return use;

    /** The strings of an expression that becomes a class: its literals, its concatenations, its template parts and conditionals. */
    const collect = (n: ts.Node): void => {
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
            for (const m of n.text.matchAll(CLASS)) use.classes.add(m[0]);
            return;
        }
        // `'pdx-alert-' + kind`: the left string is a prefix.
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteral(n.left)) {
            const m = /(pdx-(?:[\w-]*-)?)$/.exec(n.left.text);
            if (m) use.prefixes.add(m[1]);
        }
        // `` `pdx-alert-${kind}` ``: the head and each span's text are strings, the head before an expression.
        if (ts.isTemplateExpression(n)) {
            for (const text of [n.head.text, ...n.templateSpans.map((s) => s.literal.text)]) {
                for (const m of text.matchAll(CLASS)) use.classes.add(m[0]);
            }
            const m = /(pdx-(?:[\w-]*-)?)$/.exec(n.head.text);
            if (m) use.prefixes.add(m[1]);
        }
        ts.forEachChild(n, collect);
    };
    /** The `class="…"` values inside a string of markup. */
    const markup = (text: string): void => {
        // Match: a class attribute in markup. Groups: [1]/[2]=its value
        for (const m of text.matchAll(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
            for (const c of (m[1] ?? m[2]).matchAll(CLASS)) use.classes.add(c[0]);
        }
    };
    const isClassName = (name: ts.Node): boolean =>
        (ts.isIdentifier(name) || ts.isStringLiteral(name)) && (name.text === 'className' || name.text === 'class');

    const visit = (n: ts.Node): void => {
        if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) {
            // The specifier is a module, not a class; the imported names still count.
            if (ts.isImportDeclaration(n) && n.importClause?.namedBindings && ts.isNamedImports(n.importClause.namedBindings)) {
                for (const el of n.importClause.namedBindings.elements) if (DROP_ZONE_USERS.includes((el.propertyName ?? el.name).text)) use.dropZones = true;
            }
            return;
        }
        if (ts.isIdentifier(n) && DROP_ZONE_USERS.includes(n.text)) use.dropZones = true;
        // `el.className = …`
        if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken
            && ts.isPropertyAccessExpression(n.left) && n.left.name.text === 'className') collect(n.right);
        // `{ class: … }`, `{ className: … }`
        if (ts.isPropertyAssignment(n) && isClassName(n.name)) collect(n.initializer);
        if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
            const method = n.expression.name.text;
            const target = n.expression.expression;
            // `el.classList.add(…)`, `.toggle(…)`, `.replace(…)`
            if (ts.isPropertyAccessExpression(target) && target.name.text === 'classList' && ['add', 'toggle', 'replace'].includes(method)) {
                for (const arg of n.arguments) collect(arg);
            }
            // `el.setAttribute('class', …)`
            if (method === 'setAttribute' && n.arguments.length === 2 && ts.isStringLiteral(n.arguments[0]) && n.arguments[0].text === 'class') collect(n.arguments[1]);
        }
        // A string of markup: `'<span class="pdx-badge">'`.
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) markup(n.text);
        if (ts.isTemplateExpression(n)) for (const text of [n.head.text, ...n.templateSpans.map((s) => s.literal.text)]) markup(text);
        ts.forEachChild(n, visit);
    };
    visit(parseTs(script));
    return use;
}
