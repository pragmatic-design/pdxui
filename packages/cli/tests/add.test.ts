// `pdx add <block>` copies a block from the registry the CLI ships into an app, which then owns it
// (#1682). Run on a temporary project: the files land, a second run does not overwrite them without
// `--force`, an app on a version older than the block's `requires` gets the error and no file, and
// the catalogue lists the blocks by category.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addBlock, catalogue } from '../src/commands/add';
import { readRegistry, registryDir } from '../src/blocks/registry';

let app: string;

/** An app with `@pdxui/*` installed at these versions. */
function install(versions: Record<string, string>): void {
    for (const [name, version] of Object.entries(versions)) {
        const dir = join(app, 'node_modules', ...name.split('/'));
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version }));
    }
}

const CURRENT = { '@pdxui/ui': '1.0.0-beta.2', '@pdxui/router': '1.0.0-beta.2', '@pdxui/core': '1.0.0-beta.2' };

beforeEach(() => {
    app = mkdtempSync(join(tmpdir(), 'pdx-add-'));
    writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'shop', type: 'module' }));
});

afterEach(() => {
    rmSync(app, { recursive: true, force: true });
});

const blocks = (): string => join(app, 'src', 'blocks');

describe('pdx add result-404', () => {
    it('copies the block\'s files under --dir, each as the registry has it', () => {
        install(CURRENT);
        const result = addBlock({ block: 'result-404', dir: blocks() });
        const registry = readRegistry(registryDir()!);
        const meta = registry.blocks.find((b) => b.name === 'result-404')!;
        expect(result.written.length).toBe(meta.files.length);
        for (const file of meta.files) {
            const to = join(blocks(), 'result-404', file);
            expect(existsSync(to), `${file} was not written`).toBe(true);
            expect(readFileSync(to, 'utf-8')).toBe(readFileSync(join(registryDir()!, 'result-404', file), 'utf-8'));
        }
        expect(result.components).toEqual(meta.components);
    });

    it('refuses to overwrite a file without --force, and writes nothing', () => {
        install(CURRENT);
        addBlock({ block: 'result-404', dir: blocks() });
        const file = join(blocks(), 'result-404', 'result-404.pdx');
        writeFileSync(file, 'edited by the app');
        expect(() => addBlock({ block: 'result-404', dir: blocks() })).toThrow(/already exists.*--force/s);
        expect(readFileSync(file, 'utf-8')).toBe('edited by the app');
        addBlock({ block: 'result-404', dir: blocks(), force: true });
        expect(readFileSync(file, 'utf-8')).not.toBe('edited by the app');
    });

    it('stops with the required version when the app\'s @pdxui/ui is older, and writes nothing', () => {
        install({ ...CURRENT, '@pdxui/ui': '1.0.0-alpha.400' });
        expect(() => addBlock({ block: 'result-404', dir: blocks() }))
            .toThrow(/@pdxui\/ui 1\.0\.0-beta\.2 or later; the app has @pdxui\/ui 1\.0\.0-alpha\.400/);
        expect(existsSync(blocks())).toBe(false);
    });

    it('stops when packages the block requires are not installed, naming each', () => {
        install({ '@pdxui/core': '1.0.0-beta.2' });
        expect(() => addBlock({ block: 'result-404', dir: blocks() })).toThrow(/@pdxui\/router .*not installed.*@pdxui\/ui .*not installed/s);
        expect(existsSync(blocks())).toBe(false);
    });

    it('takes an app on exactly the required version, and on a later one', () => {
        install({ ...CURRENT, '@pdxui/ui': '1.0.0' });
        expect(addBlock({ block: 'result-404', dir: blocks() }).written.length).toBeGreaterThan(0);
    });

    it('names the blocks there are when the block is unknown', () => {
        install(CURRENT);
        expect(() => addBlock({ block: 'no-such-block', dir: blocks() })).toThrow(/no-such-block.*result-404/s);
    });
});

describe('pdx add --list', () => {
    it('prints the catalogue by category, with the sample block', () => {
        const text = catalogue(readRegistry(registryDir()!));
        expect(text).toMatch(/Results\n(.|\n)*result-404/);
    });
});
