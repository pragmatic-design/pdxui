// Every block in the registry `pdx add` ships holds to docs/architecture/blocks.md (#1682): its
// `block.json` is complete and its files exist, it compiles without a warning, it names exactly the
// components it uses, and its text is in the app's dictionary under `blocks.<name>.`.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '@pdxui/compiler';
import { scanBlocks, compareVersions } from '../src/blocks/registry';

const BLOCKS = join(__dirname, '..', '..', 'blocks');
const blocks = scanBlocks(BLOCKS);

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

describe('compareVersions', () => {
    it('orders releases and pre-releases by semver precedence', () => {
        const sorted = ['1.0.0', '1.0.0-alpha.9', '1.0.0-beta.10', '0.9.9', '1.0.0-alpha.400', '1.0.0-beta.2', '1.0.1']
            .sort(compareVersions);
        expect(sorted).toEqual(['0.9.9', '1.0.0-alpha.9', '1.0.0-alpha.400', '1.0.0-beta.2', '1.0.0-beta.10', '1.0.0', '1.0.1']);
        expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.2')).toBe(0);
    });
});
