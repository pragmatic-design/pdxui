import { readFileSync } from 'node:fs';
import type { Manifest } from 'vite';

/** Match the exact production request, even when a chunk has only a content hash.
 * Read at test time: global setup generates the SSG build after test discovery. */
export function dynamicAsset(source: string, build: 'dist' | 'dist-ssg' = 'dist'): string {
    const file = new URL(`../${build}/.vite/manifest.json`, import.meta.url);
    const entry = (JSON.parse(readFileSync(file, 'utf8')) as Manifest)[source];
    if (!entry?.isDynamicEntry) throw new Error(`${source} is not a dynamic entry of ${build}`);
    return '/' + entry.file;
}
