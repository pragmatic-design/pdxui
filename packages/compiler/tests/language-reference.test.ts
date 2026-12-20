// The formal language reference in docs/language covers the language the compiler reads (#120).
//
// The grammar lived in the parser, the rune list, the site's guide pages and the skills, and they
// disagreed. The reference is the one place that says what each construct accepts, and this holds
// it to the compiler: a rune or a directive the compiler knows and the reference has no section for
// fails here by name; a section without its five parts fails; an example that does not compile
// cleanly fails; a rune whose analyzer hint (`shape` in runes.ts) the reference does not show fails,
// so the two cannot drift. That the examples type-check and their imports resolve is
// packages/lsp's published-examples-types.test.ts, which reads the same fences.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../src/plugin';
import { RUNES } from '../src/compiler/runes';
import { MODEL_OPTION_NAMES } from '../src/compiler/model-options';
import { DIRECTIVES } from '../src/parser/template';
import { DIAGNOSTICS } from '../src/diagnostics/catalog';
import { LANGUAGE, languageExamples, resolveStub } from './support/published-examples';
import { expandLibraryVariants, libraryVariantTests, type LibraryAxis } from '../src/compiler/variant-css';
import { layoutChain } from '../src/compiler/codegen-shared';

/**
 * Every page of the reference (#159: the beta specification promoted into it). The construct pages
 * below hold each construct in its five parts; the others define the file, the grammar, the
 * component contract, the execution model and the migration, and their examples are checked too.
 */
const PAGES = [
    'README.md', 'file.md', 'grammar.md', 'script.md', 'components.md', 'template.md', 'styles.md',
    'routing.md', 'data.md', 'lifecycle.md', 'server.md', 'performance.md', 'agents.md', 'library.md',
    'diagnostics.md', 'migration.md', 'decisions.md',
];
/** The pages whose `###` sections are constructs, each with the five parts. */
const CONSTRUCT_PAGES = ['script.md', 'template.md', 'styles.md', 'routing.md', 'data.md'];
const PARTS = ['Syntax', 'Semantics', 'Rules', 'Examples', 'Since'];

const read = (page: string): string => readFileSync(join(LANGUAGE, page), 'utf-8').replace(/\r\n/g, '\n');

interface Section { page: string; heading: string; body: string }

/** Every `### heading` of the construct pages, with its text up to the next `##` or `###`. */
function sections(): Section[] {
    const out: Section[] = [];
    for (const page of CONSTRUCT_PAGES.filter(p => existsSync(join(LANGUAGE, p)))) {
        const text = read(page);
        // Match: a level-3 heading, then everything up to the next level-2 or level-3 heading.
        // Groups: [1]=heading text [2]=section body
        for (const m of text.matchAll(/^### (.+)\n([\s\S]*?)(?=^##{1,2} |(?![\s\S]))/gm)) out.push({ page, heading: m[1], body: m[2] });
    }
    return out;
}

/** Whether a heading names `token` (`@for`, `$signal`) as a whole word, not `@for-x` or `@format`. */
const names = (heading: string, token: string): boolean =>
    new RegExp(`(^|[^\\w$@-])${escapeRegExp(token)}(?![\\w-])`).test(heading);

/** `text` as a literal inside a RegExp: every metacharacter escaped, the backslash included. */
const escapeRegExp = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

describe('docs/language, the formal reference', () => {
    it('names every @model option the compiler reads in its ModelOption productions (#1865)', () => {
        for (const page of ['script.md', 'grammar.md']) {
            // Match: the page's ModelOption production, one line. Groups: [1]=its alternatives
            const production = /^ModelOption\s+::=(.+)$/m.exec(read(page));
            expect(production, `${page} has no ModelOption production`).not.toBeNull();
            const missing = MODEL_OPTION_NAMES.filter((name) => !production![1].includes(`"${name}"`));
            expect(missing, `@model options ${page} does not name`).toEqual([]);
        }
    });

    it('has its pages, and no beta folder beside them', () => {
        expect(existsSync(join(LANGUAGE, 'beta')), 'docs/language/beta is promoted into docs/language (#159)').toBe(false);
        const missing = PAGES.filter(p => !existsSync(join(LANGUAGE, p)));
        expect(missing, 'pages the reference is missing').toEqual([]);
        const extra = existsSync(LANGUAGE) ? readdirSync(LANGUAGE).filter(f => f.endsWith('.md') && !PAGES.includes(f)) : [];
        expect(extra, 'a page the test does not know: add it to PAGES').toEqual([]);
    });

    it('has a section for every rune the compiler knows', () => {
        const all = sections();
        const missing = RUNES
            .map(r => (r.kind === 'decorator' ? '@' : '$') + r.name)
            .filter(token => !all.some(s => names(s.heading, token)));
        expect(missing, 'runes with no ### section in docs/language').toEqual([]);
    });

    it('has a section for every block directive the parser reads', () => {
        const all = sections();
        const missing = DIRECTIVES.map(d => '@' + d).filter(token => !all.some(s => s.page === 'template.md' && names(s.heading, token)));
        expect(missing, 'directives with no ### section in docs/language/template.md').toEqual([]);
    });

    it('gives every construct its five parts, an EBNF grammar and an example', () => {
        const found: string[] = [];
        for (const s of sections()) {
            for (const part of PARTS) if (!new RegExp(`^#### ${part}\\b`, 'm').test(s.body)) found.push(`${s.page} "${s.heading}": no #### ${part}`);
            if (!/^```ebnf\n/m.test(s.body)) found.push(`${s.page} "${s.heading}": no ebnf grammar`);
            if (!/^```pdx\n/m.test(s.body)) found.push(`${s.page} "${s.heading}": no pdx example`);
            const since = /^#### Since\n+([^\n]+)/m.exec(s.body)?.[1] ?? '';
            if (since && !/\b(alpha|beta)\b/.test(since)) found.push(`${s.page} "${s.heading}": Since names no level (alpha or beta)`);
        }
        expect(found, 'sections that miss part of the construct format').toEqual([]);
    });

    it('shows every rune in the form the analyzer\'s hint gives, and uses it in an example', () => {
        const all = sections();
        const found: string[] = [];
        for (const r of RUNES) {
            const token = (r.kind === 'decorator' ? '@' : '$') + r.name;
            const mine = all.filter(s => names(s.heading, token));
            if (mine.length === 0) continue; // reported by the coverage case
            const text = mine.map(s => s.body).join('\n');
            // The shape without its trailing teaching comment: what `Use:` prints.
            const shape = r.shape.replace(/\s+\/\/.*$/, '').trim();
            if (!text.includes(shape)) found.push(`${token}: the reference does not show the analyzer's form \`${shape}\``);
            const examples = [...text.matchAll(/^```pdx\n([\s\S]*?)^```/gm)].map(m => m[1]);
            const used = r.kind === 'decorator'
                ? examples.some(e => new RegExp(`^\\s*@${r.name}\\b`, 'm').test(e))
                : examples.some(e => e.includes(`$${r.name}(`));
            if (!used) found.push(`${token}: no example in its section uses it`);
        }
        expect(found, 'runes the reference and runes.ts disagree on').toEqual([]);
    });

    it('indexes every diagnostic code', () => {
        if (!existsSync(join(LANGUAGE, 'diagnostics.md'))) return; // reported by the pages case
        const page = read('diagnostics.md');
        const missing = Object.keys(DIAGNOSTICS).filter(code => !new RegExp(`\\b${code}\\b`).test(page));
        expect(missing, 'codes docs/language/diagnostics.md does not index').toEqual([]);
        const unknown = [...new Set(page.match(/\bPDX_[A-Z0-9_]+\b/g) ?? [])].filter(code => !(code in DIAGNOSTICS));
        expect(unknown, 'codes the catalogue does not have').toEqual([]);
    });

    it('names only diagnostic codes that exist, on every page', () => {
        const found: string[] = [];
        for (const page of PAGES.filter(p => existsSync(join(LANGUAGE, p)))) {
            for (const code of new Set(read(page).match(/\bPDX_[A-Z0-9_]+\b/g) ?? [])) if (!(code in DIAGNOSTICS)) found.push(`${page}: ${code}`);
        }
        expect(found, 'codes the catalogue does not have').toEqual([]);
    });
});

describe('the library @variant rules the reference shows (#626, #627, #629)', () => {
    it('are read by the design build with the hosts they name, and no host read as an axis', () => {
        const fences = [...read('styles.md').matchAll(/^```css\n([\s\S]*?)^```/gm)].map(m => m[1]);
        const found: string[] = [];
        let rules = 0;
        for (const css of fences) {
            // Match: a `@variant` prelude up to its `{`, its hosts first. Groups: [1]=the prelude
            for (const m of css.matchAll(/@variant\s+([^{};]+)\{/g)) {
                rules++;
                const written = /^(pdx-[\w-]+)|^:is\(([^)]*)\)/.exec(m[1]);
                const hosts = written ? (written[1] ? [written[1]] : written[2].split(',').map(s => s.trim())) : ['pdx-implied'];
                const tests = libraryVariantTests(m[0] + '}', 'pdx-implied');
                const read = [...new Set(tests.map(t => t.tag))];
                if (read.join() !== hosts.join()) found.push(`${m[1].trim()}: read the hosts ${read.join(', ')}`);
                if (tests.some(t => t.axis === 'is')) found.push(`${m[1].trim()}: read :is() as an axis`);
            }
        }
        expect(rules, 'the reference shows library rules').toBeGreaterThanOrEqual(3);
        expect(found).toEqual([]);
    });

    it('compile to the selectors the reference says they compile to', () => {
        // The axes the examples assume, as a component's descriptor would declare them.
        const AXES: Record<string, LibraryAxis[]> = {
            'pdx-checkbox': [{ name: 'size', values: ['md', 'sm', 'lg'], default: 'md', native: { md: '.pdx-checkbox-md', sm: '.pdx-checkbox-sm', lg: '.pdx-checkbox-lg' } }],
        };
        const page = read('styles.md');
        const pairs: [path: string, css: string, compiled: string][] = [];
        // Match: a css fence. Groups: [1]=its body
        for (const fence of page.matchAll(/^```css\n([\s\S]*?)^```\n/gm)) {
            // Match: the fence's first line naming a variant source. Groups: [1]=its path
            const named = /^\/\* packages\/design\/variant-sources\/([\w/-]+)\.css \*\/\n/.exec(fence[1]);
            // Match: the paragraph right after the fence, «It compiles to `…`». Groups: [1]=the selector
            const compiled = /^\nIt compiles to `([^`]+)`/.exec(page.slice(fence.index! + fence[0].length))?.[1];
            if (named && compiled) pairs.push([named[1], fence[1].slice(named[0].length), compiled]);
        }
        expect(pairs.length, 'the reference shows compiled examples').toBeGreaterThanOrEqual(2);
        for (const [path, css, compiled] of pairs) {
            const implied = /^components\/([\w-]+)$/.exec(path)?.[1];
            const out = expandLibraryVariants(css, implied ? `pdx-${implied}` : undefined, (tag) => AXES[tag]);
            // The selector the rule compiles to, before its block.
            expect(out.slice(0, out.indexOf('{')).trim(), path).toBe(compiled);
        }
    });
});

describe('the reference\'s examples', () => {
    const all = existsSync(LANGUAGE) ? languageExamples() : [];
    const compileOf = (f: { source: string; filename: string }) => compile(f.source, `C:/docs/language/${f.filename}`, [], resolveStub);

    it('are whole files', () => {
        const partial = all.filter(f => !/<template[\s>]/i.test(f.source) && !/<script[\s>]/i.test(f.source)).map(f => f.where);
        expect(partial, 'a pdx fence in the reference is a whole .pdx, not a fragment').toEqual([]);
    });

    it('compile without a warning or an error', () => {
        const found: string[] = [];
        for (const f of all) {
            try {
                for (const w of compileOf(f).warnings) {
                    if (w.severity === 'warn' || w.severity === 'error') found.push(`${f.where}: ${w.code} — ${w.message.slice(0, 100)}`);
                }
            } catch (e) {
                found.push(`${f.where}: does not compile — ${String(e).split('\n')[0].slice(0, 100)}`);
            }
        }
        expect(found, 'reference examples that raise diagnostics').toEqual([]);
    });

    it('emit a module that parses', () => {
        const broken: string[] = [];
        for (const f of all) {
            let code: string;
            try {
                code = compileOf(f).code;
            } catch {
                continue; // reported above
            }
            const body = code.split('\n').filter(l => !/^\s*(import|export)\s/.test(l)).join('\n');
            try {
                new Function(body);
            } catch (e) {
                broken.push(`${f.where}: ${(e as Error).message}`);
            }
        }
        expect(broken, 'reference examples that compile to a module that does not parse').toEqual([]);
    });
});

// The docs named `@layout 'admin'` `pdx-admin-layout`, a tag in the library's reserved prefix that
// no app has: an application's tags take its own prefix, `app` by default (#1957). The tags the
// pages name are the ones the compiler resolves, read from `layoutChain` itself.
describe('the layout tags the docs name are the compiler\'s', () => {
    const fromFile = layoutChain('admin')[0];
    const fromComponent = layoutChain('admin', (tag) => tag === 'app-admin')[0];
    const site = readFileSync(join(LANGUAGE, '..', '..', 'packages', 'site', 'content', 'docs', 'router.md'), 'utf-8');

    it('the resolver names them with the app prefix', () => {
        expect([fromFile, fromComponent]).toEqual(['app-admin-layout', 'app-admin']);
    });

    for (const [name, text] of [['docs/language/routing.md', read('routing.md')], ['the site\'s router page', site]] as const) {
        it(`${name} names both, and no layout in the library's prefix`, () => {
            expect(text).toContain(`\`${fromFile}\``);
            expect(text).toContain(`\`${fromComponent}\``);
            expect(text.match(/pdx-[a-z-]+-layout/g) ?? [], 'a layout tag in the reserved prefix').toEqual([]);
        });
    }
});
