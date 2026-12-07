// The component folders and the prefix a project's build uses, as the editor reads them (#1746): the
// compiler's rule (`projectComponents`), the one `pdx check` follows, run with the project's own Vite.
//
// The server brings no Vite of its own (the extension's .vsix has no node_modules): it loads the one the
// project installs, which is also the one its build runs. Its ES module build, as `import` resolves it:
// the CommonJS one is deprecated in Vite 6 and says so on load.

import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';
import { projectComponents, readPdxConfigComponents, type ProjectComponents, type ViteConfigLoader } from '@pdxui/compiler';

/** The ES module entry of the Vite the project at `root` installs; null when it installs none. */
export function projectViteEntry(root: string): string | null {
    let pkgFile: string;
    try {
        pkgFile = createRequire(join(root, 'package.json')).resolve('vite/package.json');
    } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'MODULE_NOT_FOUND') return null; // no Vite: no config to read
        throw e;
    }
    const entry = (JSON.parse(readFileSync(pkgFile, 'utf-8')) as { exports?: { '.'?: { import?: unknown } } }).exports?.['.']?.import;
    if (typeof entry !== 'string') throw new Error(`${pkgFile}: no ES module entry under exports["."].import`);
    return join(dirname(pkgFile), entry);
}

/**
 * The component folders and the prefix of the project at `root`; null when it installs no Vite, and
 * the build's own folders and prefix are then the defaults the registry starts with.
 */
export async function loadProjectComponents(root: string): Promise<ProjectComponents | null> {
    const entry = projectViteEntry(root);
    if (!entry) return null;
    // A URL, not a bare specifier: the server's bundle would otherwise resolve Vite from where it lives.
    const vite: ViteConfigLoader = await import(pathToFileURL(entry).href);
    return projectComponents(vite, root, await readPdxConfigComponents(vite, root));
}
