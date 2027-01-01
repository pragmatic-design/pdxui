// parts.json, from the components: what the pdx() compiler imports beside a component because the
// markup makes it certain (part-imports.ts and form-imports.ts in @pdxui/compiler).
//
// Three tables, each read where the component already says it:
//
//   parts          a `lazyPart(() => import('…'))` in a component, whose comment names the attributes
//                  that make the part certain, one `@certain` line each:
//                      @certain inline
//                      @certain mode = datetime | datetimerange | time
//                  A part with no `@certain` is opened by a gesture, and the component loads it itself.
//   formControls   the form template's own table of the component each field type is drawn with
//                  (TYPE_TAG), and the components a type needs beside it (TYPE_ALSO).
//   inlineEditors  the custom elements each `case` of pdx-inline-edit's editor builder creates; a type
//                  with none is edited with the browser's own field.
//
//   node packages/ui/scripts/gen-parts.mjs           write parts.json
//   node packages/ui/scripts/gen-parts.mjs --check   exit 1 if it is not current

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import console from 'node:console';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import ts from 'typescript';

const UI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(UI, 'src');
const OUT = join(UI, 'parts.json');
const posix = (path) => path.replace(/\\/g, '/');

const pkg = JSON.parse(readFileSync(join(UI, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8'));
/** src-relative module path → the tag it registers. */
const tagOfModule = new Map(manifest.modules.flatMap((m) => m.declarations.filter((d) => d.tagName).map((d) => [m.path.replace(/^src\//, ''), d.tagName])));
/** `./src/…` source → the specifier an app imports it by. */
const specifierOfSource = new Map(Object.entries(pkg.exports)
    .filter(([key, value]) => typeof value === 'object' && value.development && !key.includes('*'))
    .map(([key, value]) => [value.development, pkg.name + key.slice(1)]));

/** Every `.pdx` under `dir`. */
function components(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? components(join(dir, entry.name)) : entry.name.endsWith('.pdx') ? [join(dir, entry.name)] : []);
}

/** The module a relative import of `from` names, as a `./src/…` path with its extension. */
function sourceOf(from, specifier) {
    const base = resolve(dirname(from), specifier);
    const file = [base, base + '.ts', base + '.pdx'].find((candidate) => existsSync(candidate) && !readdirSafe(candidate));
    if (!file) throw new Error(`${posix(relative(UI, from))}: the part ${specifier} is no file`);
    return './' + posix(relative(UI, file));
}
function readdirSafe(path) { try { readdirSync(path); return true; } catch { return false; } }

/** The parts the markup makes certain: tag → [{ attribute, values?, import }]. */
function markupParts() {
    const parts = {};
    for (const file of components(SRC).sort()) {
        const source = readFileSync(file, 'utf8');
        // Match: a JSDoc block, then the constant a part is kept in. Groups: [1]=the block's text,
        // [2]=the module the part imports
        for (const m of source.matchAll(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*const \w+ = lazyPart\(\(\) => import\('([^']+)'\)/g)) {
            // Match: one `@certain` line of the block. Groups: [1]=the attribute, [2]=its values, `|` between them
            const certain = [...m[1].matchAll(/@certain\s+([\w-]+)(?:\s*=\s*([\w-]+(?:\s*\|\s*[\w-]+)*))?/g)];
            if (!certain.length) continue;
            const tag = tagOfModule.get(posix(relative(SRC, file)));
            if (!tag) throw new Error(`${posix(relative(UI, file))} has a @certain part and is no component of the manifest`);
            const specifier = specifierOfSource.get(sourceOf(file, m[2]));
            if (!specifier) throw new Error(`${posix(relative(UI, file))}: the part ${m[2]} is not an export of the package, so an app cannot import it`);
            for (const [, attribute, values] of certain) {
                (parts[tag] ??= []).push({ attribute, ...(values ? { values: values.split('|').map((v) => v.trim()) } : {}), import: specifier });
            }
        }
    }
    return Object.fromEntries(Object.entries(parts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The components a form draws each field type with. */
async function formControls() {
    // The module is TypeScript with no import of its own: its types are taken out and it is read as
    // the module it is, on any Node the build runs on.
    const source = readFileSync(join(SRC, 'form-template', 'form-template-controls.ts'), 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    const { TYPE_TAG, TYPE_ALSO } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
    return Object.fromEntries(Object.keys(TYPE_TAG).map((type) => [type, [TYPE_TAG[type], ...(TYPE_ALSO[type] ?? [])]]));
}

/** The custom elements each type's editor is built with, from pdx-inline-edit's own cases. */
function inlineEditors() {
    const source = readFileSync(join(SRC, 'inline-edit', 'pdx-inline-edit.pdx'), 'utf8');
    const start = source.indexOf('function buildEditor(');
    if (start < 0) throw new Error('pdx-inline-edit.pdx has no buildEditor: the editors cannot be read');
    // Every type the component names in a `case`, in the order it names them: the one it displays by
    // (formatDisplay) comes first, and holds the types that open no editor.
    // Match: a `case` with a string label. Groups: [1]=the label
    const types = [...new Set([...source.matchAll(/case '([\w-]+)':/g)].map((m) => m[1]))];
    const editors = Object.fromEntries(types.map((type) => [type, []]));
    // The builder's cases: consecutive labels share the statements up to the next label.
    // Match: a run of `case` labels and the statements after it, up to the next `case`, `default` or
    // the function's end. Groups: [1]=the labels, [2]=the statements
    for (const m of source.slice(start).matchAll(/((?:case '[\w-]+':\s*)+)([\s\S]*?)(?=case '|default:|\n}\n)/g)) {
        // Match: a custom element the statements create. Groups: [1]=its tag
        const tags = [...new Set([...m[2].matchAll(/createElement\('(pdx-[\w-]+)'\)/g)].map((t) => t[1]))];
        for (const [, type] of m[1].matchAll(/case '([\w-]+)':/g)) editors[type] = tags;
    }
    return editors;
}

/** One entry to a line, as the file has always been written: a table is read by its rows. */
function table(entries) {
    return '{\n' + Object.entries(entries).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value).replace(/","/g, '", "')}`).join(',\n') + '\n  }';
}
function partsTable(parts) {
    return '{\n' + Object.entries(parts).map(([tag, rules]) => `    ${JSON.stringify(tag)}: [\n${rules.map((rule) =>
        `      { "attribute": ${JSON.stringify(rule.attribute)}, ${rule.values ? `"values": ${JSON.stringify(rule.values).replace(/","/g, '", "')}, ` : ''}"import": ${JSON.stringify(rule.import)} }`).join(',\n')}\n    ]`).join(',\n') + '\n  }';
}

export async function generatedText() {
    return `{
  "//": "GENERATED by packages/ui/scripts/gen-parts.mjs — do not edit. What the pdx() compiler imports beside a component because the markup makes it certain (part-imports.ts and form-imports.ts in @pdxui/compiler); without the compiler, or where it cannot read the markup, the component loads the part itself or comes whole.",
  "//parts": "A part a template's attribute makes certain: read from the @certain lines of the comment above a lazyPart() in the component.",
  "parts": ${partsTable(markupParts())},
  "//formControls": "The components a schema-driven form draws each field type with: the form template's TYPE_TAG and TYPE_ALSO.",
  "formControls": ${table(await formControls())},
  "//inlineEditors": "The components pdx-inline-edit builds each type's editor with, none for a type it edits with the browser's own field: read from the cases of its buildEditor().",
  "inlineEditors": ${table(inlineEditors())}
}
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const text = await generatedText();
    if (process.argv.includes('--check')) {
        const current = existsSync(OUT) ? readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
        if (current !== text) {
            console.error('[gen-parts] parts.json is not current: run node packages/ui/scripts/gen-parts.mjs');
            process.exit(1);
        }
        console.log('[gen-parts] parts.json is current');
    } else {
        writeFileSync(OUT, text);
        console.log('[gen-parts] → parts.json');
    }
}
