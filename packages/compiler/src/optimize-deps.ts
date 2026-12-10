import { existsSync } from 'fs';
import { dirname, join } from 'path';

/** Whether `name` is installed where Node would find it from `root`: a `node_modules` on the way up. */
function installed(root: string, name: string): boolean {
    for (let dir = root; ; dir = dirname(dir)) {
        if (existsSync(join(dir, 'node_modules', name, 'package.json'))) return true;
        if (dirname(dir) === dir) return false;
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
export function pdfOptimizeDeps(root: string): { include: string[]; exclude: string[] } {
    const include = installed(root, 'pdfjs-dist') ? ['pdfjs-dist', 'pdfjs-dist/build/pdf.worker.min.mjs'] : [];
    return { include, exclude: ['@pdxui/pdf'] };
}
