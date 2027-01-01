// class-producers.json, from the components: every place the library writes a class whose name it
// builds at run time from the bare `pdx-` prefix (`'pdx-' + variant`), and what it writes there.
//
// A class written out is found by reading the source. One built from a prefix that bounds something
// (`'pdx-alert-' + kind`) is bounded by the classes that begin with it. One built from `pdx-` alone can
// be any class, and a reading of which CSS rules an app can match has to know where such a class lands
// and where its value comes from. Each site says so in a comment of the module it is in:
//
//     @class-producer [data-part="trigger"] takes pdx-{variant}
//     @class-producer [data-part="action"] takes pdx-{actions[].tone} else pdx-ghost
//
// — the element that receives the class, what the name is built from, and the class written when
// there is no value. A name built from a prop is given that prop's default, read from its `@prop`.
// Nothing here is loaded by a page: the table is for the compiler.
//
// The generator fails on a module that builds such a class and says nothing, and on one that says it
// does and builds none. A string that is not a class is marked where it is: `@not-a-class <what it is>`.
//
//   node packages/ui/scripts/gen-class-producers.mjs           write class-producers.json
//   node packages/ui/scripts/gen-class-producers.mjs --check   exit 1 if it is not current

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import console from 'node:console';
import process from 'node:process';

const UI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(UI, 'src');
const OUT = join(UI, 'class-producers.json');
const posix = (path) => path.replace(/\\/g, '/');

/** Every `.pdx` and `.ts` module under `dir`, generated ones and declarations left out. */
export function modules(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? modules(join(dir, entry.name))
            : /\.(?:pdx|ts)$/.test(entry.name) && !/\.(?:d|generated)\.ts$/.test(entry.name) ? [join(dir, entry.name)] : []);
}

/** `source` with its comments blanked, so that a class a comment quotes is not read as one built. */
function withoutComments(source) {
    // Match: a block comment, an HTML comment, or a line comment that starts its line or follows a
    // space (a `//` inside a URL follows a colon). Groups: none
    return source.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|\s)\/\/.*$/gm, (comment) => comment.replace(/[^\n]/g, ' '));
}

/**
 * How many times `source` builds a name from the bare prefix: `pdx-` where a string ends before a `+`,
 * or a template literal before its `${`. A longer name (`data-pdx-`, `--pdx-`) is another thing.
 */
export function barePrefixSites(source) {
    // Match: `pdx-` not part of a longer name, then the end of a string and a `+`, or `${`. Groups: none
    return [...withoutComments(source).matchAll(/(?<![\w-])pdx-(?:['"]\s*\+|\$\{)/g)].length;
}

/** What a module's comments declare: its `@class-producer` lines, and whether it marks a `@not-a-class`. */
export function declared(source) {
    // Match: one `@class-producer` line. Groups: [1]=the element that takes the class, [2]=what the name
    // is built from, [3]=the class written with no value
    const producers = [...source.matchAll(/@class-producer\s+(.+?)\s+takes\s+pdx-\{([^}]+)\}(?:\s+else\s+(pdx-[\w-]+))?\s*$/gm)]
        .map(([, sink, input, otherwise]) => ({ sink: sink.trim(), input: input.trim(), ...(otherwise ? { else: otherwise } : {}) }));
    return { producers, notClasses: [...source.matchAll(/@not-a-class\b/g)].length };
}

/** The default of `@prop name`, when the module declares one with a string default. */
function propDefault(source, name) {
    // Match: a `@prop` of that name with a quoted default. Groups: [1]=the default
    return new RegExp(`^@prop ${name}\\b[^\\n]*=\\s*'([^']*)';`, 'm').exec(source)?.[1];
}

/**
 * The producers of the modules under `dir`: module path → { sites, writes }. Throws where a module's
 * sites and its declarations disagree.
 */
export function producersOf(dir, root = dir) {
    const out = {};
    for (const file of modules(dir).sort()) {
        const source = readFileSync(file, 'utf8');
        const sites = barePrefixSites(source);
        const { producers, notClasses } = declared(source);
        const name = posix(relative(root, file));
        if (sites && !producers.length && !notClasses) {
            throw new Error(`${name} builds a name from the bare \`pdx-\` prefix ${sites} time(s) and declares no @class-producer: say which element takes the class and from what (see gen-class-producers.mjs), or mark a string that is no class with @not-a-class`);
        }
        if (!sites && (producers.length || notClasses)) {
            throw new Error(`${name} declares a @class-producer or a @not-a-class and builds no name from the bare \`pdx-\` prefix: the declaration is stale`);
        }
        if (!producers.length) continue;
        out[name] = {
            sites: sites - notClasses,
            writes: producers.map((p) => {
                // A name built from a prop: the prop and its default. Anything else is the app's data.
                const isProp = /^\w+$/.test(p.input) && new RegExp(`^@prop ${p.input}\\b`, 'm').test(source);
                const fallback = isProp ? propDefault(source, p.input) : undefined;
                return { sink: p.sink, ...(isProp ? { prop: p.input } : { data: p.input }), ...(fallback !== undefined ? { default: fallback } : {}), ...(p.else ? { else: p.else } : {}) };
            }),
        };
    }
    return out;
}

export function generatedText() {
    const manifest = JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8'));
    /** src-relative module path → the tag it registers. */
    const tagOfModule = new Map(manifest.modules.flatMap((m) => m.declarations.filter((d) => d.tagName).map((d) => [m.path.replace(/^src\//, ''), d.tagName])));
    const rows = Object.entries(producersOf(SRC)).map(([module, { sites, writes }]) => {
        const tag = tagOfModule.get(module);
        if (!tag) throw new Error(`${module} declares a @class-producer and is no component of the manifest: the table is by tag`);
        const row = (w) => '{ ' + Object.entries(w).map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(', ') + ' }';
        return `    ${JSON.stringify(tag)}: { "sites": ${sites}, "writes": [\n${writes.map((w) => `      ${row(w)}`).join(',\n')}\n    ] }`;
    }).sort();
    return `{
  "//": "GENERATED by packages/ui/scripts/gen-class-producers.mjs — do not edit. Where a component writes a class whose name it builds at run time from the bare pdx- prefix: the element that takes it (sink), the prop or the data the name comes from, the prop's default, and the class written with no value (else). Read from the @class-producer lines of the components; nothing here is loaded by a page.",
  "producers": {
${rows.join(',\n')}
  }
}
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const text = generatedText();
    if (process.argv.includes('--check')) {
        const current = existsSync(OUT) ? readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
        if (current !== text) {
            console.error('[gen-class-producers] class-producers.json is not current: run node packages/ui/scripts/gen-class-producers.mjs');
            process.exit(1);
        }
        console.log('[gen-class-producers] class-producers.json is current');
    } else {
        writeFileSync(OUT, text);
        console.log('[gen-class-producers] → class-producers.json');
    }
}
