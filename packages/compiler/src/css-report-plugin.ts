// A build's report of the CSS rules that can match nothing in the app (compiler/css-liveness.ts).
//
// Asked for with `pdx({ cssReport: true })`. The build is the same build: no rule is removed and no
// stylesheet is changed. Beside the app it writes `pdx-css-report.json`, and it says the totals on the
// console:
//
//   dead      the rules no string of the app can match, and what the stylesheets would weigh less
//             without them, each file compressed again whole;
//   held      the rules kept only because a class is built from the bare `pdx-` prefix somewhere, and
//             what would go with them on top;
//   producers the places that build such a class, with what the templates give each: the values
//             written out, the uses bound to something the compiler cannot read, the uses that leave
//             the component's default. A producer is closed when every use can be read, and a held
//             rule can only be let go when every producer in the app is closed.
//
// `pdx({ removeDeadCss: true })` is the other thing a build can ask for: its stylesheets ship without
// the dead rules. Only those: a held rule stays, and so does everything that is not a style rule. An
// app that writes names where no script says them — HTML a server sends, content an editor holds, a
// class that comes with the data — declares them, `removeDeadCss: { keep: ['cms-*', '.legacy-banner'] }`,
// and they count as written. Asked for together, the report says what was found and how much went.
//
// It runs after the stylesheets are emitted, minified and keyed, on the whole bundle: the scripts and
// the pages of the app are the one place where everything it can write is in a single text.
//
// A FILE'S NAME SAYS WHAT IS IN IT. Vite names a stylesheet by the hash of its source, and a hashed file
// is served as one that never changes. Which rules are dead depends on the app's scripts: the same CSS
// in two builds, one that writes a class and one that does not, ships two texts. Under one name, a
// reader with the first in cache keeps it, and the class has no rule. So a build that removes:
//   - decides before the files are named. When rendering starts every module has been transformed:
//     the names are read there, from the modules and the pages, and the dead names of the stylesheets
//     the build read (kept as they went by) are made into a digest;
//   - puts that digest in the hash of every chunk (`augmentChunkHash`), so a script that names a
//     stylesheet has another name when the set of dead names is another;
//   - gives each stylesheet it changed a name with the hash of what it now holds, and writes that
//     name wherever the old one was: the scripts, the page, the manifest.
// A build whose asset names carry no hash promises nothing by them, and keeps them.

import type { Plugin } from 'vite';
import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { cssLiveness, judgeRules, keptNames, withoutDeadRules, writableNames, type CssLiveness, type KeptName, type WritableNames } from './compiler/css-liveness';
import { attributeReadings, type AttributeReadings, type ClassProducer } from './part-imports';
import { removeHtmlComments } from './text-scan';

/** The report's file, beside the app's `index.html`. */
export const CSS_REPORT_FILE = 'pdx-css-report.json';

/** What the app gives one producer. */
export interface ProducerUse extends ClassProducer {
    /** Whether the component is in the app at all. */
    inApp: boolean;
    /** What the templates the compiler read give the prop; absent for a name that comes from data. */
    uses?: AttributeReadings;
    /** Whether every value that can reach it is known. */
    closed: boolean;
    /** Why it is not, in words. */
    open?: string;
}

/** What a build asks of its CSS: the report, the removal of the dead rules, or both. */
export interface CssReportOptions {
    report?: boolean;
    /** Ship the stylesheets without the dead rules; `keep` names what the app writes where no script says it. */
    remove?: boolean | { keep?: readonly KeptName[] };
}

export interface CssReport extends CssLiveness {
    /** The rules taken out of the stylesheets, when the build removes its dead rules. */
    removed?: number;
    producers: ProducerUse[];
    /** Whether the app carries core's transitions, whose class is the transition's name. */
    transitions: { inApp: boolean; traced: false };
    /** What the reading does not see, for whoever reads the numbers. */
    notRead: string[];
}

const NOT_READ = [
    'A name that arrives from outside the scripts: HTML a server writes, content an editor holds, a class that comes with the data.',
    'A name joined from two pieces with a dash of its own (`base + "-" + size`, `[a, b].join("-")`): only a string that ends in a dash before a `+` or a `${` is read as the start of one.',
    'The values of attributes: a rule for `[size="lg"]` is kept when `size` is written, whatever its values.',
    'The names of transitions (`pdx-` and the name, written by core and the router): not traced yet, so a held rule is held by them too.',
];

function textOf(source: string | Uint8Array): string {
    return typeof source === 'string' ? source : new TextDecoder().decode(source);
}

/** Whether a producer's values are all known, and why not. */
function judge(producer: ClassProducer, inApp: boolean, uses: AttributeReadings | undefined): Pick<ProducerUse, 'closed' | 'open'> {
    if (!inApp) return { closed: true };
    if (!producer.prop) return { closed: false, open: `the name comes from data (${producer.data ?? 'a value'}), which no template writes` };
    if (!uses || uses.literals.length + uses.unread + uses.absent === 0) return { closed: false, open: 'the component is in the app and no template the compiler read writes it: it is created by code' };
    if (uses.unread > 0) return { closed: false, open: `${uses.unread} use(s) bind \`${producer.prop}\` to a value the compiler cannot read` };
    return { closed: true };
}

/** The stylesheets a build has read, as they went by: module id → its CSS after Vite has processed it. */
export type StylesheetSources = Map<string, string>;

/** A stylesheet module whose text reaches a page as a stylesheet: not one asked for as a URL, raw or inline. */
function isStylesheetModule(id: string): boolean {
    const [path, query = ''] = id.split('?');
    return path.endsWith('.css') && !/(?:^|&)(?:raw|url|inline)(?:&|=|$)/.test(query);
}

/**
 * Keeps the CSS of every stylesheet module as Vite has processed it. A plugin of its own because of
 * where it has to run: after Vite's CSS plugin, which resolves imports and preprocessors, and before
 * the one that turns the text into a module, which is the order of a plugin with no `enforce`.
 */
export function stylesheetSourcesPlugin(sources: StylesheetSources): Plugin {
    return {
        name: 'pragmatic-pdx-css-sources',
        apply: 'build',
        buildStart() {
            sources.clear();
        },
        transform(code, id) {
            if (isStylesheetModule(id)) sources.set(id, code);
            return null;
        },
    };
}

/** The base name of a path with either slash. */
const baseName = (path: string): string => path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);

export function cssReportPlugin(producers: () => readonly ClassProducer[], options: CssReportOptions = { report: true }, sources: StylesheetSources = new Map()): Plugin {
    const keep = typeof options.remove === 'object' ? options.remove.keep ?? [] : [];
    const withKept = (names: WritableNames): WritableNames => (keep.length ? { ...names, kept: keptNames(keep) } : names);
    /** What a build that removes decided before its files were named; null in a build that does not. */
    let plan: { names: WritableNames; digest: string; rename: boolean } | null = null;
    /** tag → what every template read so far gives its prop. */
    const seen = new Map<string, AttributeReadings>();
    return {
        name: 'pragmatic-pdx-css-report',
        enforce: 'pre',
        apply: 'build',
        buildStart() {
            seen.clear();
        },
        // Every `.pdx` the build reads, before it is compiled: its markup as the author wrote it.
        transform(code, id) {
            if (!id.split('?')[0].endsWith('.pdx')) return null;
            const markup = removeHtmlComments(code);
            for (const producer of producers()) {
                if (!producer.prop || !markup.includes(`<${producer.tag}`)) continue;
                const read = attributeReadings(markup, producer.tag, producer.prop);
                const all = seen.get(producer.tag) ?? { literals: [], unread: 0, absent: 0 };
                for (const value of read.literals) if (!all.literals.includes(value)) all.literals.push(value);
                all.unread += read.unread;
                all.absent += read.absent;
                seen.set(producer.tag, all);
            }
            return null;
        },
        renderStart(outputOptions) {
            plan = null;
            if (!options.remove) return;
            // Every module the build read, as it was transformed, and every page as it is on disk: more
            // than the bundle will hold (what tree-shaking drops is still read), never less.
            let script = '';
            for (const id of this.getModuleIds()) {
                const path = id.split('?')[0];
                if (path.endsWith('.html')) { if (existsSync(path)) script += readFileSync(path, 'utf-8') + '\n'; continue; }
                const code = this.getModuleInfo(id)?.code;
                if (code) script += code + '\n';
            }
            const names = withKept(writableNames(script));
            const dead = new Set<string>();
            for (const css of sources.values()) {
                for (const rule of judgeRules(css, names)) if (rule.verdict === 'dead' && rule.name) dead.add(rule.name);
            }
            const digest = createHash('sha256').update(JSON.stringify([[...dead].sort(), keep.map(String)])).digest('hex').slice(0, 16);
            // Names with no hash promise nothing by themselves: they are kept.
            const pattern = outputOptions.assetFileNames;
            plan = { names, digest, rename: !(typeof pattern === 'string' && !pattern.includes('[hash]')) };
        },
        augmentChunkHash() {
            return plan ? `pdx-dead-css:${plan.digest}` : undefined;
        },
        generateBundle: {
            order: 'post',
            handler(_options, bundle) {
                if (!options.report && !options.remove) return;
                const sheets: { fileName: string; source: string | Uint8Array }[] = [];
                let script = '';
                for (const file of Object.values(bundle)) {
                    if (file.type === 'chunk') script += file.code + '\n';
                    else if (file.fileName.endsWith('.css')) sheets.push(file as { fileName: string; source: string | Uint8Array });
                    else if (file.fileName.endsWith('.html')) script += textOf(file.source) + '\n';
                }
                if (!sheets.length) return;
                const stylesheets = sheets.map((sheet) => textOf(sheet.source));
                // The names decided when rendering started, so that what goes is what the chunks' names
                // were given; read from the bundle where nothing was decided (a report alone).
                const names = plan?.names ?? withKept(writableNames(script));
                const kb = (bytes: number): string => (bytes / 1024).toFixed(1);
                // Read before anything is removed: the report says what the app had.
                const found = options.report ? cssLiveness(stylesheets, names) : null;
                let removed = 0;
                if (options.remove) {
                    /** The stylesheets that changed and are named by their content: old name → new. */
                    const renamed = new Map<string, string>();
                    sheets.forEach((sheet, index) => {
                        const without = withoutDeadRules(stylesheets[index], names);
                        if (!without.removed) return;
                        removed += without.removed;
                        sheet.source = without.css;
                        if (!plan?.rename) return;
                        // In the place of the hash Vite gave it, where the name ends in one as Vite's own
                        // pattern writes it (`[name]-[hash]`, eight characters): the name is written in
                        // every script that loads the stylesheet, and a second hash after the first was
                        // paid there (0.7 KB gzip of scripts on the showcase). After it, under a pattern
                        // that puts the hash elsewhere.
                        const hash = createHash('sha256').update(without.css).digest('base64url').slice(0, 8);
                        // Match: a dash and eight characters of a hash, before the extension. Groups: none
                        const ownHash = /-[\w-]{8}\.css$/;
                        // Match: the extension. Groups: none
                        renamed.set(sheet.fileName, sheet.fileName.replace(ownHash.test(sheet.fileName) ? ownHash : /\.css$/, `-${hash}.css`));
                    });
                    for (const [from, to] of renamed) {
                        const sheet = bundle[from] as { name?: string; names?: string[]; originalFileName?: string | null; originalFileNames?: string[]; source: string | Uint8Array };
                        delete bundle[from];
                        this.emitFile({
                            type: 'asset', fileName: to, source: sheet.source,
                            ...(sheet.names?.length ? { name: sheet.names[0] } : sheet.name ? { name: sheet.name } : {}),
                            ...(sheet.originalFileNames?.length ? { originalFileName: sheet.originalFileNames[0] } : sheet.originalFileName ? { originalFileName: sheet.originalFileName } : {}),
                        });
                    }
                    if (renamed.size) {
                        // The name is written as a path from the site's base or beside the file that
                        // names it: its last segment is in both, and carries a hash, so it is the key.
                        const swaps = [...renamed].map(([from, to]) => [baseName(from), baseName(to)] as const);
                        const swap = (text: string): string => swaps.reduce((out, [from, to]) => (out.includes(from) ? out.split(from).join(to) : out), text);
                        for (const file of Object.values(bundle)) {
                            if (file.type === 'chunk') {
                                file.code = swap(file.code);
                                const linked = (file as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss;
                                for (const [from, to] of renamed) if (linked?.delete(from)) linked.add(to);
                            // Match: a file whose text can name a stylesheet. Groups: none
                            } else if (/\.(?:html|json|css|js)$/.test(file.fileName)) {
                                const text = textOf(file.source);
                                const next = swap(text);
                                if (next !== text) file.source = next;
                            }
                        }
                    }
                    console.log(`[pdx] dead css: ${removed} rule(s) no string of the app can match left out of ${sheets.length} stylesheet(s)${keep.length ? `, ${keep.length} declared name(s) kept` : ''}`);
                }
                if (!found) return;
                const report: CssReport = {
                    ...found,
                    ...(options.remove ? { removed } : {}),
                    producers: producers().map((producer) => {
                        const inApp = names.tokens.has(producer.tag);
                        const uses = producer.prop ? seen.get(producer.tag) : undefined;
                        return { ...producer, inApp, ...(uses ? { uses } : {}), ...judge(producer, inApp, uses) };
                    }),
                    transitions: { inApp: names.tokens.has('pdx-enter-from') || names.tokens.has('pdx-exit-from'), traced: false },
                    notRead: NOT_READ,
                };
                this.emitFile({ type: 'asset', fileName: CSS_REPORT_FILE, source: JSON.stringify(report, null, 2) + '\n' });
                const open = report.producers.filter((producer) => !producer.closed).length;
                console.log(`[pdx] css report: ${report.rules} rules in ${report.stylesheets} stylesheet(s), ${kb(report.gzip)} KB gzip · `
                    + `dead ${report.dead.rules} rules, ${kb(report.dead.gzipSaved)} KB · `
                    + `held by a class built from pdx- ${report.held.rules} rules, ${kb(report.held.gzipSaved)} KB more `
                    + `(${open} open producer(s)${report.transitions.inApp ? ', transitions not traced' : ''}) → ${CSS_REPORT_FILE}`);
            },
        },
    };
}
