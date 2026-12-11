// The registry of blocks `pdx add` copies from (#1682): a folder per block, each with a `block.json`
// and the files it names. The CLI's build copies `packages/blocks` into `dist/blocks/` with an
// `index.json` written by `writeIndex` below, so the registry is always this CLI's own version; in
// this repository the source folder answers instead. What a block is: docs/architecture/blocks.md.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { findCliPackage } from '../mcp/docs';

/** A block's `block.json`. */
export interface BlockMeta {
    /** The folder's name, and what `pdx add <name>` takes. */
    name: string;
    title: string;
    /** What the catalogue groups it under: «Results», «Navigation»… */
    category: string;
    description: string;
    /** The files `pdx add` copies, relative to the block's folder. */
    files: string[];
    /** The minimum version of each `@pdxui/*` package the block needs. */
    requires: Record<string, string>;
    /** The tags of the components it uses. */
    components: string[];
    /**
     * How the gallery and its certification show it: absent, at the page's width; `phone`, in a
     * phone-sized screen of its own, for a block that is a small screen's layout and pins a bar to the
     * screen's edge (#1691).
     */
    preview?: 'phone';
    /**
     * How the gallery shows a block whose value is its configuration: once per example, rendered with
     * its attributes, in a frame of its size. Absent, the block is shown once, as `preview` says.
     */
    examples?: BlockExample[];
}

/** One configuration of a block, as the gallery shows it. */
export interface BlockExample {
    title: string;
    /** What this configuration shows. */
    description: string;
    /** The attributes the block's tag is written with, as template markup: `scheme="menu" compact`. */
    attributes: string;
    /** The frame's height and width in px; absent, the block's own height and the page's width. */
    height?: number;
    width?: number;
}

export interface Registry {
    blocks: BlockMeta[];
}

const INDEX = 'index.json';

/** Where the registry is: `dist/blocks` beside the built CLI, or `packages/blocks` in this repository. */
export function registryDir(): string | null {
    const cli = findCliPackage();
    if (!cli) return null;
    for (const candidate of [join(cli.dir, 'dist', 'blocks'), join(cli.dir, '..', 'blocks')]) {
        if (existsSync(candidate)) return candidate;
    }
    return null;
}

/** The registry in `dir`: its `index.json` when it has one (the built CLI), its folders otherwise. */
export function readRegistry(dir: string): Registry {
    const index = join(dir, INDEX);
    if (existsSync(index)) return JSON.parse(readFileSync(index, 'utf-8')) as Registry;
    return { blocks: scanBlocks(dir) };
}

/** Every block folder of `dir`, its `block.json` read and checked; throws on the first that is wrong. */
export function scanBlocks(dir: string): BlockMeta[] {
    const blocks: BlockMeta[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const folder = join(dir, entry.name);
        const metaPath = join(folder, 'block.json');
        if (!existsSync(metaPath)) continue;
        const meta = JSON.parse(readFileSync(metaPath, 'utf-8')) as BlockMeta;
        const problem = problemOf(meta, entry.name, folder);
        if (problem) throw new Error(`${metaPath}: ${problem}`);
        blocks.push(meta);
    }
    return blocks.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

/** What is wrong with a block's metadata, or `null`. */
function problemOf(meta: BlockMeta, folderName: string, folder: string): string | null {
    if (meta.name !== folderName) return `name "${meta.name}" is not its folder's name, "${folderName}"`;
    for (const key of ['title', 'category', 'description'] as const) {
        if (typeof meta[key] !== 'string' || !meta[key]) return `"${key}" is missing`;
    }
    if (!Array.isArray(meta.files) || meta.files.length === 0) return '"files" names no file';
    for (const file of meta.files) {
        // A file is the block's own: never a path that climbs out of its folder.
        const at = resolve(folder, file);
        if (!at.startsWith(folder + sep)) return `"${file}" is outside the block's folder`;
        if (!existsSync(at)) return `"${file}" does not exist`;
    }
    if (!meta.requires || typeof meta.requires !== 'object') return '"requires" is missing';
    for (const [name, version] of Object.entries(meta.requires)) {
        if (!name.startsWith('@pdxui/') || !parseVersion(version)) return `"requires" names ${name} ${version}, not an @pdxui/* package at a version`;
    }
    if (!Array.isArray(meta.components)) return '"components" is missing';
    if (meta.preview !== undefined && meta.preview !== 'phone') {
        return `"preview" is ${JSON.stringify(meta.preview)}: a block's preview is "phone" or absent`;
    }
    if (meta.examples !== undefined) return problemOfExamples(meta.examples);
    return null;
}

/** What is wrong with a block's `examples`, or `null`. */
function problemOfExamples(examples: unknown): string | null {
    if (!Array.isArray(examples) || examples.length === 0) return '"examples" is not a list of examples';
    for (const [i, example] of (examples as BlockExample[]).entries()) {
        for (const key of ['title', 'description', 'attributes'] as const) {
            if (typeof example[key] !== 'string' || !example[key]) return `example ${i + 1}: "${key}" is missing`;
        }
        for (const key of ['height', 'width'] as const) {
            const size = example[key];
            if (size !== undefined && (typeof size !== 'number' || !(size > 0))) return `example ${i + 1}: "${key}" is not a size in px`;
        }
    }
    return null;
}

/** Writes `dir/index.json` from the folders of `dir`, for the built CLI. Returns the blocks. */
export function writeIndex(dir: string): BlockMeta[] {
    const blocks = scanBlocks(dir);
    writeFileSync(join(dir, INDEX), `${JSON.stringify({ blocks } satisfies Registry, null, 2)}\n`);
    return blocks;
}

interface Version { core: number[]; pre: string[] }

/** `1.0.0-beta.2` → its numbers and its pre-release identifiers; `null` when it is not a version. */
function parseVersion(text: string): Version | null {
    // Match: MAJOR.MINOR.PATCH, then an optional -pre.release; build metadata (+…) ignored.
    // Groups: [1]=major.minor.patch [2]=pre-release
    const m = /^v?(\d+\.\d+\.\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(text.trim());
    if (!m) return null;
    return { core: m[1].split('.').map(Number), pre: m[2] ? m[2].split('.') : [] };
}

/**
 * Semver precedence of two versions: negative when `a` is older than `b`. A pre-release is older than
 * its release; pre-release identifiers compare numerically when both are numbers, as text otherwise,
 * and a number is older than text (`alpha.400` < `beta.2`).
 */
export function compareVersions(a: string, b: string): number {
    const va = parseVersion(a);
    const vb = parseVersion(b);
    if (!va || !vb) throw new Error(`not a version: ${!va ? a : b}`);
    for (let i = 0; i < 3; i++) if (va.core[i] !== vb.core[i]) return va.core[i] - vb.core[i];
    if (va.pre.length === 0 || vb.pre.length === 0) return vb.pre.length - va.pre.length;
    for (let i = 0; i < Math.min(va.pre.length, vb.pre.length); i++) {
        const x = va.pre[i];
        const y = vb.pre[i];
        if (x === y) continue;
        const nx = /^\d+$/.test(x);
        const ny = /^\d+$/.test(y);
        if (nx && ny) return Number(x) - Number(y);
        if (nx !== ny) return nx ? -1 : 1;
        return x < y ? -1 : 1;
    }
    return va.pre.length - vb.pre.length;
}
