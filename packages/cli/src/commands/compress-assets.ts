// The brotli copy of each file a build writes, for a server that sends a precompressed file as it is.
//
// A server that compresses on the fly picks a quick level, and many do not speak brotli at all; a
// file compressed once at build time can take brotli's highest one. Measured on the showcase's
// /tickets: 197.4 KB of JavaScript in gzip against 174.0 in brotli, and 39.5 KB of CSS against 33.7.

import { readdirSync, readFileSync, writeFileSync } from 'fs';
import { join, extname } from 'pathe';
import { brotliCompressSync, constants } from 'zlib';

/** The text a browser downloads; a source map is for a debugger or an error tracker, not a visitor. */
const COMPRESSIBLE = new Set(['.js', '.mjs', '.css', '.html', '.svg', '.json', '.xml', '.txt', '.webmanifest']);

export interface CompressReport {
    /** The `.br` files written. */
    files: number;
    /** The bytes of the files they stand for, and their own. */
    bytes: number;
    brotliBytes: number;
}

/**
 * Writes `<file>.br` beside every compressible file under `dir`, at brotli's highest quality. A file
 * whose brotli copy would not be smaller — a few bytes of text — gets none, so a server never picks
 * a copy that costs more than the file.
 */
export function compressAssets(dir: string): CompressReport {
    const report: CompressReport = { files: 0, bytes: 0, brotliBytes: 0 };
    for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
        if (!entry.isFile() || !COMPRESSIBLE.has(extname(entry.name))) continue;
        const path = join(entry.parentPath, entry.name);
        const source = readFileSync(path);
        const brotli = brotliCompressSync(source, {
            params: {
                [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
                [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
                [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
            },
        });
        if (brotli.length >= source.length) continue;
        writeFileSync(`${path}.br`, brotli);
        report.files++;
        report.bytes += source.length;
        report.brotliBytes += brotli.length;
    }
    return report;
}
