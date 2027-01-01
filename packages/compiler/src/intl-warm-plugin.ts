// The browser's formatting data, loaded off the main thread while the app starts (a build only).
//
// The first `Intl.NumberFormat` a page constructs costs 8 ms on a desktop and 42 with the processor
// four times slower, whatever its locale and options, and the first `Intl.DateTimeFormat` 1.4 and 9:
// the browser loads its formatting data then. Every one after it costs a tenth of a millisecond. An
// app meets that cost inside the first render with a number or a date in it, which is the render its
// data was waited for.
//
// That data is loaded once for the page's process, not for each of its threads: after a worker has
// constructed the two formatters, the page's own first ones cost 0.3 and 0.8 ms (measured on an empty
// page, processor four times slower). A build knows whether the app constructs one: its chunks say
// so. When one does, it ships a worker of one line that constructs both and closes, and the entry
// starts it. The formatters are not kept and format nothing, so no locale's digits or calendar depend
// on them. An app that formats nothing gets neither the file nor the line.
//
// The worker is a file of the build, beside the entry, and not a blob the entry makes: a Content
// Security Policy that allows the app's own scripts (`script-src 'self'`) allows it, where a blob
// needs `blob:` in `worker-src` and, refused, writes a violation in the console at every load.
//
// Where the worker cannot start — a browser without workers, a file that does not arrive — the entry
// asks for one formatter the first time the browser is idle, as it did before this: that moves the
// cost out of the render when the page has an idle moment before it, and not otherwise. Only where
// `requestIdleCallback` exists: a timer in its place would run before the first paint. An entry that
// is not a module has no address to find the worker from, and asks at idle too.
//
// A dev server serves modules one by one and has no bundle to read: it starts as it did. A library's
// build has an entry for each thing it exports, which is not where an app starts, and a server's build
// has no browser: neither gets the line.

import type { Plugin } from 'vite';

/** What the worker runs: the two formatters whose data a page waits for, thrown away. */
export const INTL_WORKER = 'new Intl.NumberFormat;new Intl.DateTimeFormat;close()';

/** What an entry runs where it cannot start the worker: one formatter, at idle, thrown away. */
export const INTL_IDLE = 'globalThis.requestIdleCallback?.(()=>{new Intl.NumberFormat});';

/**
 * What a module entry runs: the worker at `path`, an address relative to the entry's own, and the
 * idle request where it cannot start. A worker whose file does not arrive fails with an `error` event,
 * not an exception; a browser without `Worker` throws.
 */
export function intlWarm(path: string): string {
    return '{const i=()=>{' + INTL_IDLE + '};'
        + `try{new Worker(new URL(${JSON.stringify(path)},import.meta.url)).onerror=i}catch{i()}}`;
}

// Match: a use of the number or the date formatter's constructor. Groups: none
const CONSTRUCTS_FORMATTER = /\bIntl\.(?:NumberFormat|DateTimeFormat)\b/;
// Match: the source map comment a chunk ends with, and the blank space after it. Groups: none
const MAP_COMMENT = /\n\/\/# sourceMappingURL=[^\n]*\s*$/;

/** The emitted file as a script chunk, or null. */
function chunkOf(file: { type: string }): { code: string; isEntry: boolean; fileName: string } | null {
    return file.type === 'chunk' ? (file as unknown as { code: string; isEntry: boolean; fileName: string }) : null;
}

/** `code` with `statement` as its last, before its source map comment when it has one. */
export function withIntlWarm(code: string, statement: string): string {
    if (code.includes(statement)) return code;
    const comment = MAP_COMMENT.exec(code);
    return comment
        ? `${code.slice(0, comment.index)}\n${statement}${code.slice(comment.index)}`
        : `${code.trimEnd()}\n${statement}\n`;
}

/** The address of `to` as a module at `from` names it: both are paths of files of the build. */
export function relativeTo(from: string, to: string): string {
    const here = from.split('/').slice(0, -1);
    const there = to.split('/');
    let shared = 0;
    while (shared < here.length && shared < there.length - 1 && here[shared] === there[shared]) shared++;
    return [...here.slice(shared).map(() => '..'), ...there.slice(shared)].join('/').replace(/^(?!\.\.\/)/, './');
}

export function intlWarmPlugin(): Plugin {
    let app = true;
    /** Whether a module of this build constructs a formatter, read before the chunks are named. */
    let formats = false;
    return {
        name: 'pragmatic-pdx-intl-warm',
        apply: 'build',
        configResolved(config) {
            app = !config.build.lib && !config.build.ssr;
        },
        renderStart() {
            formats = false;
            for (const id of this.getModuleIds()) {
                if (CONSTRUCTS_FORMATTER.test(this.getModuleInfo(id)?.code ?? '')) { formats = true; return; }
            }
        },
        // The line is written when the bundle is generated, after the entry has its name: the name is
        // hashed from the text without it. So what the line is made of enters the hash here, and an
        // entry that gains it, loses it or gets another wording of it is another file. The modules are
        // read, not the chunks, which are not written yet: a formatter the bundler then drops as unused
        // changes the name and not the text, which costs a download and breaks nothing.
        augmentChunkHash(chunk) {
            return app && formats && chunk.isEntry ? intlWarm(INTL_WORKER) + INTL_IDLE : undefined;
        },
        generateBundle: {
            // After the chunks are minified: what is read is what the app ships.
            order: 'post',
            handler(options, bundle) {
                if (!app) return;
                const chunks = Object.values(bundle).map(chunkOf).filter((chunk) => chunk !== null);
                if (!chunks.some((chunk) => CONSTRUCTS_FORMATTER.test(chunk.code))) return;
                const entries = chunks.filter((chunk) => chunk.isEntry);
                // `import.meta.url` is a module's: another format has no address to find a file from.
                if (options.format !== 'es') {
                    for (const entry of entries) entry.code = withIntlWarm(entry.code, INTL_IDLE);
                    return;
                }
                // Named by its text, as every asset of the build: the same worker is the same file.
                const worker = this.getFileName(this.emitFile({ type: 'asset', name: 'intl-warm.js', source: INTL_WORKER }));
                // In a build with source maps every script has one beside it, and what reads a build
                // (an error tracker's upload, a test that lists each script's sources) opens it. The
                // worker has no source to point at: its map says so. Not inline, where there is no file.
                if (options.sourcemap && options.sourcemap !== 'inline') {
                    const map = { version: 3, file: worker.split('/').pop(), sources: [], names: [], mappings: '' };
                    this.emitFile({ type: 'asset', fileName: `${worker}.map`, source: JSON.stringify(map) });
                }
                for (const entry of entries) entry.code = withIntlWarm(entry.code, intlWarm(relativeTo(entry.fileName, worker)));
            },
        },
    };
}
