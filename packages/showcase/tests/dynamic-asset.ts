import { readFileSync } from 'node:fs';
import type { Manifest } from 'vite';

/** Match the exact production request, even when a chunk has only a content hash.
 * Read at test time: global setup generates the SSG build after test discovery. */
export function dynamicAsset(source: string, build: 'dist' | 'dist-ssg' = 'dist'): string {
    const file = new URL(`../${build}/.vite/manifest.json`, import.meta.url);
    const manifest: Manifest = JSON.parse(readFileSync(file, 'utf8'));
    if (manifest[source]?.isDynamicEntry) return '/' + manifest[source].file;

    // Rollup can fold a dynamic entry into a shared chunk when a deferred
    // dependency imports from it (chart and special-plots). Vite then omits
    // src. Require both the dynamic flag and the exact source in the map.
    const expected = new URL(source, new URL('../', import.meta.url)).href;
    const matches = Object.values(manifest).filter(chunk => {
        if (!chunk.isDynamicEntry || chunk.src || !chunk.file.endsWith('.js')) return false;
        const map = new URL('../' + chunk.file + '.map', file);
        const { sources }: { sources: string[] } = JSON.parse(readFileSync(map, 'utf8'));
        return sources.some(path => new URL(path, map).href === expected);
    });
    if (matches.length !== 1) throw new Error(`${source} is not a unique dynamic entry of ${build}`);
    return '/' + matches[0].file;
}
