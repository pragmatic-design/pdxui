// V8's explicit compile hint on the scripts a page runs as it starts.
//
// A browser compiles a function the first time it is called: a script that runs nearly all of itself
// as it loads pays that on the main thread, function by function, while the page waits. The comment
// `//# allFunctionsCalledOnLoad` at the top of a script tells V8 that its functions are called on
// load, and V8 compiles them ahead, off the main thread, while the script is still arriving
// (https://v8.dev/blog/explicit-compile-hints; Chrome 136 and later, a comment to every other engine).
//
// Which scripts: the entry, each route's chunk, and what those import statically. They are what runs
// when a page starts or a route is opened. Not a chunk reached only by a dynamic import from those —
// a part of a component loaded on demand, a `@defer` block — which may never run, and which V8's
// own advice is not to mark.
//
// Measured on the showcase, each script the page names marked, against the same build unmarked, on
// five routes alternated: the main thread is busy 0.90 of the time at a phone's window with the
// processor four times slower, and 0.90 at a desktop's with none.
//
// Where it is written: in `renderChunk`, after the minifier, which would take a comment out; and
// before the chunk's name is hashed, so a file's name still says what the file holds. The line it
// adds moves every later line one down, and the hook says so with a source map of its own: Rollup
// empties a chunk's map when a hook changes the text and hands back none.

import type { Plugin } from 'vite';
/** A module's path as Rollup and the route scan both can be compared by: forward slashes. */
const normalizePath = (path: string): string => path.replace(/\\/g, '/');

/** The comment, as V8 reads it: at the top of the script, with only comments before it. */
export const COMPILE_HINT = '//# allFunctionsCalledOnLoad';

/**
 * The size of script under which the comment is not written. It is the same 29 bytes on a script of
 * any size, and a small one has little to compile: on the showcase the startup scripts under this size
 * are 67 of 144 and 5% of their code, and carry half of what the comments weigh compressed (1.4 KB of
 * 3.0).
 */
export const COMPILE_HINT_MIN_BYTES = 2048;

/** What `renderChunk` is told of a chunk, as far as this plugin reads it. */
interface RenderedChunkLike {
    fileName: string;
    isEntry: boolean;
    moduleIds: string[];
    imports: string[];
}

/**
 * The chunks that run as a page starts or a route opens: the entries, the chunk of each route's
 * file, and everything those import statically. Names as `renderChunk` has them.
 */
export function startupChunks(chunks: Record<string, RenderedChunkLike>, routeFiles: readonly string[]): Set<string> {
    const routes = new Set(routeFiles.map((file) => normalizePath(file)));
    const pending = new Set<string>();
    for (const chunk of Object.values(chunks)) {
        if (chunk.isEntry || chunk.moduleIds.some((id) => routes.has(normalizePath(id)))) pending.add(chunk.fileName);
    }
    // A Set visits what is added while it is walked, once each: a circular import ends.
    for (const file of pending) for (const dep of chunks[file]?.imports ?? []) pending.add(dep);
    return pending;
}

const VLQ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** A number as a source map writes it: base 64, five bits a digit, the sign in the lowest. */
function vlq(value: number): string {
    let rest = value < 0 ? (-value << 1) | 1 : value << 1;
    let out = '';
    do {
        const digit = rest & 31;
        rest >>>= 5;
        out += VLQ[rest > 0 ? digit | 32 : digit];
    } while (rest > 0);
    return out;
}

/** A character a name or a number can hold: a letter, a digit, `_`, `$`, and everything outside ASCII. */
function isWord(code: number): boolean {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code === 36 || code > 127;
}

/**
 * The source map of `code` moved one line down and otherwise untouched: every position of the new
 * text is the same column of the line above in the old. Rollup follows each of this map's positions
 * back through the maps before it, so a position the earlier maps have and this one lacks would be
 * lost: there is one at every place a token can start, the start of each run of word characters and
 * each character that is not one.
 */
export function oneLineDownMap(code: string, file: string): { version: 3; sources: string[]; names: string[]; mappings: string } {
    const lines: string[] = [];
    // The line and the column of the old text the last position pointed at: a source map writes each
    // as the distance from the one before, across lines.
    let previousLine = 0;
    let previousColumn = 0;
    code.split('\n').forEach((line, index) => {
        let out = '';
        let generated = 0;
        for (let column = 0; column < line.length; column++) {
            if (isWord(line.charCodeAt(column)) && column > 0 && isWord(line.charCodeAt(column - 1))) continue;
            // The column in the new text, from the last one of this line; the source, always the
            // first; the old line; the old column.
            out += (out ? ',' : '') + vlq(column - generated) + 'A' + vlq(index - previousLine) + vlq(column - previousColumn);
            generated = column;
            previousLine = index;
            previousColumn = column;
        }
        lines.push(out);
    });
    // The comment's own line maps to nothing.
    return { version: 3, sources: [file], names: [], mappings: ';' + lines.join(';') };
}

export function compileHintsPlugin(routeFiles: () => readonly string[]): Plugin {
    /** The startup chunks of the output being rendered, found once for it. */
    const found = new WeakMap<object, Set<string>>();
    return {
        name: 'pragmatic-pdx-compile-hints',
        apply: 'build',
        renderChunk: {
            // After the minifier: it would take the comment for one of its own to drop.
            order: 'post',
            handler(code, chunk, options, meta) {
                // A script a browser loads as a module or a classic script; not a server's bundle.
                if (options.format !== 'es' && options.format !== 'iife') return null;
                let startup = found.get(meta.chunks);
                if (!startup) found.set(meta.chunks, startup = startupChunks(meta.chunks, routeFiles()));
                if (!startup.has(chunk.fileName) || code.length < COMPILE_HINT_MIN_BYTES || code.startsWith(COMPILE_HINT)) return null;
                return { code: `${COMPILE_HINT}\n${code}`, map: options.sourcemap ? oneLineDownMap(code, chunk.fileName) : null };
            },
        },
        generateBundle: {
            // After Vite has written, as the first line of a script that loads others, the list of the
            // files they need: the comment is then the second line, where V8 does not read it. The
            // two lines change places. Neither is code a source map points into, and every line after
            // them stays where it was; and the text a file's name was hashed from already held the
            // comment, so the same name is still the same file.
            order: 'post',
            handler(_options, bundle) {
                const second = `\n${COMPILE_HINT}\n`;
                for (const file of Object.values(bundle)) {
                    if (file.type !== 'chunk') continue;
                    const at = file.code.indexOf(second);
                    if (at < 0 || file.code.lastIndexOf('\n', at - 1) !== -1) continue;
                    file.code = `${COMPILE_HINT}\n${file.code.slice(0, at + 1)}${file.code.slice(at + second.length)}`;
                }
            },
        },
    };
}
