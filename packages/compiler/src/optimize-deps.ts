import { existsSync } from 'fs';
import { dirname, join } from 'path';

/** Whether `name` is installed where Node would find it from `root`: a `node_modules` on the way up. */
function installed(root: string, name: string): string | undefined {
    for (let dir = root; ; dir = dirname(dir)) {
        if (existsSync(join(dir, 'node_modules', name, 'package.json'))) return join(dir, 'node_modules', name);
        if (dirname(dir) === dir) return undefined;
    }
}

/**
 * What the dev server must pre-bundle, or leave alone, for `@pdxui/pdf` to work in `vite dev`.
 *
 * - `@pdxui/pdf` starts pdf.js's worker with `new Worker(new URL('./pdf-worker.js', import.meta.url))`.
 *   Pre-bundled, the module moves to `.vite/deps/` and the URL points at nothing: it is excluded.
 * - Excluded, its imports are not scanned, and neither is a worker's: `pdfjs-dist` and the worker
 *   module would be found when the first PDF opens, and the server reloads the page to optimise them
 *   (measured by `packages/pdf/tests/conformance.ts` in the dev server). They are named up front instead — only when
 *   the app has pdf.js installed, since naming a missing dependency fails the server's start.
 *
 * `root` is the app's root, where its `node_modules` are found.
 */
/**
 * What the dev server must pre-bundle for the devtools: `@pdxui/core/devtools`, which the plugin's
 * virtual module imports (#1957). That module is injected into the served HTML, and the dependency
 * scan never sees it: the import was found when the page first ran it, the server optimised it then
 * and reloaded the page, and the modules of the first load defined their components a second time.
 * Named up front instead, when the app has `@pdxui/core` installed and the plugin does not alias it to
 * the sources (the monorepo, where a pre-bundled copy would be a second core beside the source one).
 */
export function devtoolsOptimizeDeps(root: string, devtools: boolean, coreAliased: boolean): string[] {
    return devtools && !coreAliased && installed(root, '@pdxui/core') ? ['@pdxui/core/devtools'] : [];
}

export function pdfOptimizeDeps(root: string, engine?: string): { include: string[]; exclude: string[]; alias?: string } {
    // In a pnpm workspace the aliased PDF engine may have its own installation,
    // invisible from the site root. Pre-bundle that same copy, including its worker.
    const app = installed(root, 'pdfjs-dist');
    const alias = !app && engine ? installed(dirname(engine), 'pdfjs-dist') : undefined;
    const include = app || alias ? ['pdfjs-dist', 'pdfjs-dist/build/pdf.worker.min.mjs'] : [];
    return { include, exclude: ['@pdxui/pdf'], ...(alias && { alias: alias.replaceAll('\\', '/') }) };
}
