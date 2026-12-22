// One TypeScript parse per distinct text in a compile (#1485).
//
// A module's script, its expressions and its handlers are parsed by about thirteen passes — erasing the
// types, the rewrite, the validations, the reads of parts and runes. Measured on the library's 117
// modules, TypeScript's parse was 1.0 s of the compiler's 2.45 s, 41%, and many passes parsed the same
// text. Every pass only reads the tree: none transforms or prints it, so one `SourceFile` serves them
// all.
//
// The cache lives for one `compile()` (`withParseCache`), so nothing is kept between modules and an
// edited file is parsed again. Outside a compile — the editor, a unit test calling a pass directly —
// each call parses, as before.

import ts from 'typescript';

let cache: Map<string, ts.SourceFile> | null = null;

/**
 * Calls of `parseTs` and the parses they made: what a test reads to hold the sharing. `texts`, when a
 * test sets it, also counts the parses of each text; left null, nothing is kept.
 */
export const parseCounts: { calls: number; parses: number; texts: Map<string, number> | null } = { calls: 0, parses: 0, texts: null };

/**
 * The TypeScript tree of `text`, parent nodes set. Within a compile, the same tree for the same text.
 * The file name is not part of it: no pass reads a tree's `fileName`.
 */
export function parseTs(text: string): ts.SourceFile {
    parseCounts.calls++;
    const hit = cache?.get(text);
    if (hit) return hit;
    parseCounts.parses++;
    parseCounts.texts?.set(text, (parseCounts.texts.get(text) ?? 0) + 1);
    const sf = ts.createSourceFile('__pdx.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    cache?.set(text, sf);
    return sf;
}

/** Use the same wrapper as the signal rewriter so validation and emission share its tree. */
export function parseTsExpression(expr: string): ts.SourceFile {
    return parseTs(`(${expr})`);
}

/** Run `fn` with one parse per distinct text, the cache dropped after it. A nested call shares the outer one. */
export function withParseCache<T>(fn: () => T): T {
    if (cache) return fn();
    cache = new Map();
    try {
        return fn();
    } finally {
        cache = null;
    }
}
