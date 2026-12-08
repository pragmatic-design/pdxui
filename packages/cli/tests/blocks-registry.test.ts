// Every block in the registry `pdx add` ships holds to docs/architecture/blocks.md (#1682): its
// `block.json` is complete and its files exist, it compiles without a warning, it names exactly the
// components it uses, and its text is in the app's dictionary under `blocks.<name>.`.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile } from '@pdxui/compiler';
import { scanBlocks, compareVersions } from '../src/blocks/registry';
import { renderGallery, readBlocks } from '../../blocks/scripts/gen-gallery.mjs';

const BLOCKS = join(__dirname, '..', '..', 'blocks');
const blocks = scanBlocks(BLOCKS);

/** Every tag `@pdxui/ui` registers, from its generated manifest. */
const LIBRARY_TAGS = new Set(
    (JSON.parse(readFileSync(join(__dirname, '..', '..', 'ui', 'custom-elements.json'), 'utf-8')) as {
        modules: { declarations?: { tagName?: string }[] }[];
    }).modules.flatMap((m) => (m.declarations ?? []).flatMap((d) => (d.tagName ? [d.tagName] : []))),
);

describe('the block registry', () => {
    it('has blocks, each read and checked', () => {
        // A zero here would make every test below pass by checking nothing.
        expect(blocks.length).toBeGreaterThan(0);
    });

    for (const block of blocks) {
        describe(block.name, () => {
            const files = block.files.map((f) => ({ file: f, source: readFileSync(join(BLOCKS, block.name, f), 'utf-8') }));
            const pdx = files.filter((f) => f.file.endsWith('.pdx'));

            it('compiles without a warning', () => {
                const found: string[] = [];
                for (const { file, source } of pdx) {
                    for (const w of compile(source, join(BLOCKS, block.name, file)).warnings) {
                        if (w.severity === 'warn' || w.severity === 'error') found.push(`${file}: ${w.code} ${w.message}`);
                    }
                }
                expect(found).toEqual([]);
            });

            it('uses only components the library has', () => {
                // A misspelled tag compiles: it is an unknown element, which renders nothing. The
                // library's manifest is the list of tags there are.
                const unknown: string[] = [];
                for (const { file, source } of pdx) {
                    for (const m of source.matchAll(/<(pdx-[a-z0-9-]+)/g)) if (!LIBRARY_TAGS.has(m[1])) unknown.push(`${file}: <${m[1]}>`);
                }
                expect(unknown).toEqual([]);
            });

            it('names exactly the components its files use', () => {
                const used = new Set<string>();
                for (const { source } of pdx) for (const m of source.matchAll(/<(pdx-[a-z0-9-]+)/g)) used.add(m[1]);
                expect([...block.components].sort()).toEqual([...used].sort());
            });

            it('keeps its text under blocks.<name>. in the app\'s dictionary', () => {
                let calls = 0;
                for (const { file, source } of pdx) {
                    // Every `$t(` starts with a literal (a key, or the prefix of a composed one), or
                    // the i18n tooling cannot see the key.
                    calls += source.split('$t(').length - 1;
                    const literal = [...source.matchAll(/\$t\(\s*(['"`])([^'"`]*)\1/g)];
                    expect(literal.length, `${file}: a $t call that does not start with a literal key`).toBe(source.split('$t(').length - 1);
                    for (const m of literal) {
                        expect(m[2], `${file}: ${m[0]}`).toMatch(new RegExp(`^blocks\\.${block.name}\\.`));
                    }
                }
                // A block with no $t has its text hard-coded, in one language.
                expect(calls, 'the block translates nothing').toBeGreaterThan(0);
            });
        });
    }
});

describe('the blocks gallery', () => {
    it('is what gen-gallery writes from the registry', () => {
        // Generated, never written by hand (#1683): a block added, renamed or edited without running
        // the generator leaves the showcase and the site showing a stale copy.
        const stale = Object.entries(renderGallery())
            .filter(([path, content]) => !existsSync(path) || readFileSync(path, 'utf-8').replace(/\r\n/g, '\n') !== content)
            .map(([path]) => path);
        expect(stale, 'run node packages/blocks/scripts/gen-gallery.mjs').toEqual([]);
    });

    it('sends the navigation category to pdx-app-shell for what is state, not a block (#1690)', () => {
        const page = Object.entries(renderGallery()).find(([path]) => path.endsWith('blocks-navigation.pdx'))?.[1] ?? '';
        expect(page).toContain('<a href="/components/app-shell">pdx-app-shell</a>');
        expect(compile(page, 'blocks-navigation.pdx').warnings).toEqual([]);
        // A note for a category no block is in is stale, or misspelled.
        expect(() => renderGallery(readBlocks(), { Navigaton: { before: '', link: { href: '/', text: 'x' }, after: '' } }))
            .toThrow(/no block is in the category "Navigaton"/);
    });

    it('titles a category page with the category as written', () => {
        const page = (category: string) => Object.values(renderGallery([{
            ...blocks[0], category, sources: [{ file: 'x.pdx', text: '<template></template>' }],
        }], {}))[0];
        const { code, warnings } = compile(page('Sign in & up'), 'blocks-sign-in-up.pdx');
        expect(warnings).toEqual([]);
        const title = /useHead\(\{ title: ("(?:[^"\\]|\\.)*") \}\)/.exec(code)?.[1];
        expect(title && JSON.parse(title)).toBe('Blocks: Sign in & up');
        // A static @title keeps its escapes (#1745), so a quote or a backslash could not reach the
        // title as written: the generator refuses the category instead.
        for (const odd of ["Users' pages", 'A "quoted" one', String.raw`back\slash`]) {
            expect(() => page(odd), odd).toThrow(/quote or a backslash/);
        }
    });
});

describe('a block.json', () => {
    /** A registry of one block, `top`, its `block.json` with `extra` merged in. */
    function registryWith(extra: Record<string, unknown>): string {
        const dir = mkdtempSync(join(tmpdir(), 'pdx-blocks-'));
        mkdirSync(join(dir, 'top'));
        writeFileSync(join(dir, 'top', 'top.pdx'), '<template><div></div></template>');
        writeFileSync(join(dir, 'top', 'block.json'), JSON.stringify({
            name: 'top', title: 'Top', category: 'Navigation', description: 'A bar.', files: ['top.pdx'],
            requires: { '@pdxui/ui': '1.0.0-beta.2' }, components: [], ...extra,
        }));
        return dir;
    }

    it('may ask for a phone-sized preview, and nothing else (#1691)', () => {
        const phone = registryWith({ preview: 'phone' });
        const tablet = registryWith({ preview: 'tablet' });
        try {
            expect(scanBlocks(phone)[0].preview).toBe('phone');
            expect(() => scanBlocks(tablet)).toThrow(/"preview" is "tablet": a block's preview is "phone" or absent/);
        } finally {
            rmSync(phone, { recursive: true, force: true });
            rmSync(tablet, { recursive: true, force: true });
        }
    });
});

describe('compareVersions', () => {
    it('orders releases and pre-releases by semver precedence', () => {
        const sorted = ['1.0.0', '1.0.0-alpha.9', '1.0.0-beta.10', '0.9.9', '1.0.0-alpha.400', '1.0.0-beta.2', '1.0.1']
            .sort(compareVersions);
        expect(sorted).toEqual(['0.9.9', '1.0.0-alpha.9', '1.0.0-alpha.400', '1.0.0-beta.2', '1.0.0-beta.10', '1.0.0', '1.0.1']);
        expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.2')).toBe(0);
    });
});
