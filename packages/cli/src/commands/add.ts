// pdx add <block> — copy a block from the registry this CLI ships into the app, which then owns it
// (#1682). What a block is: docs/architecture/blocks.md.

import { defineCommand } from 'citty';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'pathe';
import { logger } from '../utils/logger';
import { compareVersions, readRegistry, registryDir, type BlockMeta, type Registry } from '../blocks/registry';

export default defineCommand({
    meta: { name: 'add', description: 'Copy a block (a ready composition of components) into the app' },
    args: {
        block: { type: 'positional', description: 'The block to copy; without it, the catalogue', required: false },
        dir: { type: 'string', description: 'Where the block\'s folder goes', default: 'src/blocks' },
        force: { type: 'boolean', description: 'Overwrite files that already exist', default: false },
        list: { type: 'boolean', description: 'Print the catalogue of blocks by category', default: false },
    },
    run({ args }) {
        const dir = registryDir();
        if (!dir) {
            logger.error('This CLI has no block registry: reinstall @pdxui/cli.');
            process.exit(1);
        }
        const block = args.block as string | undefined;
        if (args.list || !block) {
            process.stdout.write(catalogue(readRegistry(dir)));
            return;
        }
        try {
            const result = addBlock({ block, dir: resolve(args.dir as string), force: args.force as boolean });
            for (const file of result.written) logger.success(`Wrote ${file}`);
            if (result.components.length) logger.info(`It uses ${result.components.join(', ')}.`);
        } catch (error) {
            logger.error((error as Error).message);
            process.exit(1);
        }
    },
});

export interface AddOptions {
    block: string;
    /** The folder the block's own folder goes in. */
    dir: string;
    force?: boolean;
}

/**
 * Copies `block` into `dir/<block>/`. Throws, having written nothing, when the block is unknown, when
 * the app's `@pdxui/*` packages are missing or older than the block requires, or when a file it would
 * write exists and `force` is off. The packages are looked up from `dir` upwards, as Node would.
 */
export function addBlock(options: AddOptions): { written: string[]; components: string[] } {
    const registry = registryDir();
    if (!registry) throw new Error('This CLI has no block registry: reinstall @pdxui/cli.');
    const { blocks } = readRegistry(registry);
    const meta = blocks.find((b) => b.name === options.block);
    if (!meta) {
        throw new Error(`There is no block "${options.block}". The blocks are: ${blocks.map((b) => b.name).join(', ')}.`);
    }

    // Every package that falls short, said at once: one at a time would take a run per package.
    const short: string[] = [];
    for (const [name, minimum] of Object.entries(meta.requires)) {
        const installed = installedVersion(name, options.dir);
        if (!installed) short.push(`${name} ${minimum} or later, which is not installed`);
        else if (compareVersions(installed, minimum) < 0) short.push(`${name} ${minimum} or later; the app has ${name} ${installed}`);
    }
    if (short.length) {
        throw new Error(`${meta.name} needs ${short.join('; and ')}. Nothing was written: install or update, then run pdx add again.`);
    }

    const target = join(options.dir, meta.name);
    const pairs = meta.files.map((file) => ({ from: join(registry, meta.name, file), to: join(target, file) }));
    const existing = pairs.filter((p) => existsSync(p.to)).map((p) => p.to);
    if (existing.length && !options.force) {
        throw new Error(`${existing.join(', ')} already exists. Nothing was written; run again with --force to overwrite.`);
    }
    for (const { from, to } of pairs) {
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(from, to);
    }
    return { written: pairs.map((p) => p.to), components: meta.components };
}

/** The version of package `name` installed for `from`: the first `node_modules` holding it, upwards. */
function installedVersion(name: string, from: string): string | null {
    let dir = resolve(from);
    for (;;) {
        const pkg = join(dir, 'node_modules', name, 'package.json');
        if (existsSync(pkg)) return (JSON.parse(readFileSync(pkg, 'utf-8')) as { version?: string }).version ?? null;
        const parent = dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
}

/** The catalogue, a heading per category and a line per block. */
export function catalogue(registry: Registry): string {
    const byCategory = new Map<string, BlockMeta[]>();
    for (const block of registry.blocks) {
        byCategory.set(block.category, [...(byCategory.get(block.category) ?? []), block]);
    }
    const width = Math.max(0, ...registry.blocks.map((b) => b.name.length));
    let out = '';
    for (const [category, blocks] of byCategory) {
        out += `${category}\n`;
        for (const b of blocks) out += `  ${b.name.padEnd(width)}  ${b.description}\n`;
        out += '\n';
    }
    return `${out}Copy one with: pdx add <block> [--dir src/blocks]\n`;
}
