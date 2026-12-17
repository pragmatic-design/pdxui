// pdx build — production build (SPA via Vite, its routes generated with --ssg, or standalone per-component).

import { defineCommand } from 'citty';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve, basename, dirname, join, relative } from 'pathe';
import { compile, generateDts, exposedMembers, scriptImportStatements, parseSFC, analyzeScript, deriveTag, dataPartCounts, parseTemplate } from '@pdxui/compiler';
import { loadConfigOrExit, resolveConfig } from '../config/loader';
import { scanPdxFiles } from '../manifest/scanner';
import { analyzeComponent } from '../manifest/generator';
import { logger } from '../utils/logger';
import { pdxPluginsFor, PdxConfigError } from './pdx-plugins';
import { buildSsg, SsgError, type SsgReport } from './build-ssg';
import { compressAssets } from './compress-assets';

export default defineCommand({
    meta: { name: 'build', description: 'Production build' },
    args: {
        standalone: { type: 'boolean', default: false, description: 'Compile individual .pdx files without Vite' },
        ssg: { type: 'boolean', default: false, description: 'Generate a page for every static route, which the app hydrates' },
        outDir: { type: 'string', description: 'Output directory' },
        minify: { type: 'boolean', default: true, description: 'Minify output' },
        sourcemap: { type: 'string', default: 'false', description: 'Source maps: true | hidden (no sourceMappingURL comment) | false' },
        compress: { type: 'boolean', default: true, description: 'Write a brotli copy (.br) beside each file, for a server that sends it as it is' },
    },
    async run({ args }) {
        const cwd = process.cwd();
        const sourcemap = parseSourcemap(args.sourcemap);
        if (sourcemap === null) {
            logger.error(`--sourcemap takes true, hidden or false, not "${String(args.sourcemap)}".`);
            process.exit(1);
            return;
        }
        const config = await loadConfigOrExit(cwd);
        const resolved = resolveConfig(config, cwd);
        const outDir = (args.outDir as string) ? resolve(cwd, args.outDir as string) : resolved.outDir;

        // `--no-minify` reaches every build (#1161): the SPA and static ones minified whatever was asked.
        const minify = args.minify as boolean;
        if (args.standalone) {
            await buildStandalone(resolved, outDir, minify, sourcemap);
        } else if (args.ssg) {
            if (!await runSsg(cwd, resolved, outDir, sourcemap, minify)) return;
            if (args.compress !== false) await reportCompressed(outDir);
        } else {
            await buildSpa(cwd, resolved, outDir, sourcemap, minify);
            if (args.compress !== false) await reportCompressed(outDir);
        }
    },
});

/** Writes the brotli copies after every page and asset is on disk, and says what they saved. */
async function reportCompressed(outDir: string): Promise<void> {
    const { files, bytes, brotliBytes } = await compressAssets(outDir);
    const kb = (n: number) => (n / 1024).toFixed(1);
    logger.success(`brotli: ${files} file(s), ${kb(bytes)} → ${kb(brotliBytes)} KB`);
}

/** What `--sourcemap` asks for: Vite's own `build.sourcemap` values, minus `inline`. */
type SourcemapMode = boolean | 'hidden';

/**
 * Reads `--sourcemap`. A bare `--sourcemap` (citty gives `''` or `true`) means `true`;
 * anything that is not true, hidden or false is `null`, and the command refuses it.
 */
function parseSourcemap(value: unknown): SourcemapMode | null {
    if (value === undefined || value === false || value === 'false') return false;
    if (value === true || value === '' || value === 'true') return true;
    if (value === 'hidden') return 'hidden';
    return null;
}

/** SPA build — wraps Vite build. */
async function buildSpa(
    cwd: string,
    resolved: ReturnType<typeof resolveConfig>,
    outDir: string,
    sourcemap: SourcemapMode,
    minify: boolean,
): Promise<void> {
    let vite: typeof import('vite');
    try {
        vite = await import('vite');
    } catch {
        logger.error('Vite is required for `pdx build`. Install with: pnpm add -D vite');
        process.exit(1);
    }

    await vite.build({
        root: cwd,
        plugins: await pdxPluginsFor(vite, cwd, resolved, false),
        build: {
            outDir,
            minify: minify ? 'esbuild' : false,
            target: resolved.target,
            sourcemap,
        },
    });

    logger.success(`SPA build complete → ${outDir}/`);
}

/**
 * The SSG build, and its report: what was written, what was not and why. Exit 1 when it cannot run;
 * `false` then, for a caller whose `process.exit` returns (a test's).
 */
async function runSsg(
    cwd: string,
    resolved: ReturnType<typeof resolveConfig>,
    outDir: string,
    sourcemap: SourcemapMode,
    minify: boolean,
): Promise<boolean> {
    let report: SsgReport;
    try {
        report = await buildSsg(cwd, resolved, outDir, sourcemap, undefined, minify);
    } catch (e) {
        if (!(e instanceof SsgError) && !(e instanceof PdxConfigError)) throw e;
        logger.error(`pdx build --ssg: ${e.message}`);
        process.exit(1);
        return false;
    }
    for (const page of report.pages) {
        for (const c of page.skipped) logger.warn(`${page.path}: <${c.tag}> written as an empty host, rendered by the client — ${c.reason}`);
    }
    for (const r of report.skippedRoutes) logger.warn(`${r.path}: not generated — ${r.reason}`);
    logger.success(`SSG build complete: ${report.pages.length} page(s) → ${outDir}/`);
    return true;
}

/** Standalone build — compile individual .pdx files without Vite. */
async function buildStandalone(
    resolved: ReturnType<typeof resolveConfig>,
    outDir: string,
    minify: boolean,
    sourcemap: SourcemapMode
): Promise<void> {
    const files = await scanPdxFiles(resolved.root);
    if (files.length === 0) {
        logger.warn('No .pdx files found');
        return;
    }

    mkdirSync(outDir, { recursive: true });

    const fileResolver = (srcPath: string, fromFile: string): string => {
        const dir = dirname(fromFile);
        const resolved = resolve(dir, srcPath);
        return readFileSync(resolved, 'utf-8');
    };

    let compiled = 0;
    for (const file of files) {
        try {
            const source = readFileSync(file, 'utf-8');
            const name = basename(file, '.pdx');

            // Compile to JS
            const result = compile(source, file, resolved.plugins, fileResolver, { minify, prefix: resolved.prefix });
            if (sourcemap) {
                // The compiler names the source by its basename; beside the .js it is named
                // relative to the map, so a debugger finds the .pdx on disk.
                const map = { ...result.map, file: `${name}.js`, sources: [relative(outDir, file)] };
                writeFileSync(join(outDir, `${name}.js.map`), JSON.stringify(map));
            }
            const comment = sourcemap === true ? `\n//# sourceMappingURL=${name}.js.map\n` : '';
            writeFileSync(join(outDir, `${name}.js`), result.code + comment);

            // Generate .d.ts
            const descriptor = parseSFC(source);
            const analysis = analyzeScript(descriptor.script?.content ?? '', file);
            // The tag the compiled module registers: `@tag`, else the compiler's rule.
            const tag = analysis.customTag ?? deriveTag(file, resolved.prefix);
            const dts = generateDts({
                tag,
                props: analysis.props,
                events: analysis.events,
                slots: analysis.slots,
                // A part the template renders more than once is the array of its elements (#988, #1004).
                exposed: exposedMembers(analysis, dataPartCounts(parseTemplate(descriptor.template?.content ?? ''))),
                // What its types name: the script's imports and its type parameters (#1335).
                imports: scriptImportStatements(descriptor.script?.content ?? ''),
                generics: analysis.generics,
            });
            writeFileSync(join(outDir, `${name}.d.ts`), dts);

            // Generate manifest
            const manifest = analyzeComponent(file, resolved.cwd, resolved.prefix);
            writeFileSync(join(outDir, `${name}.manifest.json`), JSON.stringify(manifest, null, 2));

            compiled++;
            if (result.warnings.length > 0) {
                logger.warn(`${name}.pdx: ${result.warnings.length} warnings`);
            }
        } catch (err) {
            logger.error(`Failed to compile ${file}: ${(err as Error).message}`);
        }
    }

    logger.success(`Standalone build: ${compiled} components → ${outDir}/`);
}
