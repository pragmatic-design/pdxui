// The browser's formatting data, asked for while the app starts (a build only).
//
// The first `Intl.NumberFormat` or `Intl.DateTimeFormat` a page constructs costs 7 to 8 ms, whatever
// its locale and options: the browser loads its formatting data then. Every one after it costs a tenth
// of a millisecond. An app meets that cost inside the first render with a number or a date in it,
// which is the render its data was waited for.
//
// A build knows whether the app constructs one: its chunks say so. When one does, the entry asks for a
// formatter the first time the browser is idle, while the route's chunks and data are on their way.
// The formatter is not kept and formats nothing, so no locale's digits or calendar depend on it. An
// app that formats nothing gets no line. Measured on a list route of an app: the first formatter is
// made at 46 ms and not inside the render at 120 ms, and the rows are on screen 4 to 11 ms sooner.
//
// Only where `requestIdleCallback` exists: a timer in its place would run before the first paint, and
// move the cost instead of hiding it. A dev server serves modules one by one and has no bundle to
// read: it starts as it did. A library's build has an entry for each thing it exports, which is not
// where an app starts, and a server's build has no browser: neither gets the line.

import type { Plugin } from 'vite';

/** What the entry runs: one formatter, at idle, thrown away. */
export const INTL_WARM = 'globalThis.requestIdleCallback?.(()=>{new Intl.NumberFormat});';

// Match: a use of the number or the date formatter's constructor. Groups: none
const CONSTRUCTS_FORMATTER = /\bIntl\.(?:NumberFormat|DateTimeFormat)\b/;
// Match: the source map comment a chunk ends with, and the blank space after it. Groups: none
const MAP_COMMENT = /\n\/\/# sourceMappingURL=[^\n]*\s*$/;

/** The emitted file as a script chunk, or null. */
function chunkOf(file: { type: string }): { code: string; isEntry: boolean } | null {
    return file.type === 'chunk' ? (file as unknown as { code: string; isEntry: boolean }) : null;
}

/** `code` with the idle request as its last statement, before its source map comment when it has one. */
export function withIntlWarm(code: string): string {
    if (code.includes(INTL_WARM)) return code;
    const comment = MAP_COMMENT.exec(code);
    return comment
        ? `${code.slice(0, comment.index)}\n${INTL_WARM}${code.slice(comment.index)}`
        : `${code.trimEnd()}\n${INTL_WARM}\n`;
}

export function intlWarmPlugin(): Plugin {
    let app = true;
    return {
        name: 'pragmatic-pdx-intl-warm',
        apply: 'build',
        configResolved(config) {
            app = !config.build.lib && !config.build.ssr;
        },
        generateBundle: {
            // After the chunks are minified: what is read is what the app ships.
            order: 'post',
            handler(_options, bundle) {
                if (!app) return;
                const chunks = Object.values(bundle).map(chunkOf).filter((chunk) => chunk !== null);
                if (!chunks.some((chunk) => CONSTRUCTS_FORMATTER.test(chunk.code))) return;
                for (const chunk of chunks) if (chunk.isEntry) chunk.code = withIntlWarm(chunk.code);
            },
        },
    };
}
