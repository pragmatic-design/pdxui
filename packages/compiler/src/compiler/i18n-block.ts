// The `@i18n { … }` block: the app's locales and how its texts and formats are set up (#1655).
//
// The block is read as a set of keys, each with the text of its value, at the top level of the braces
// — not one regex per key it knows, which dropped any other key without a word: a block's
// `numberFormats` was lost that way, and `$n(x, 'money')` showed a plain number. Entries are split on
// `,`, `;` or a line end outside brackets and strings, so both spellings the docs use read alike.

import type { I18nInfo } from './script-analyzer-types';

/** The keys the block takes. */
export const I18N_KEYS = ['locales', 'default', 'translations', 'detect', 'persist', 'numberFormats', 'dateFormats'] as const;
const KNOWN: ReadonlySet<string> = new Set(I18N_KEYS);

/** What a block says: its configuration, and the keys it holds that are not the block's. */
export interface I18nBlock {
    info: I18nInfo;
    unknown: string[];
}

/** Parse an `@i18n` block, as the analyzer extracts it: `@i18n {`, its entries, and the closing brace. */
export function parseI18nBlock(block: string): I18nBlock {
    const info: I18nInfo = { locales: [], default: 'en', translationsPath: './translations' };
    const unknown: string[] = [];
    const open = block.indexOf('{');
    const close = block.lastIndexOf('}');
    const content = open >= 0 && close > open ? block.slice(open + 1, close) : block;
    for (const [key, value] of topLevelEntries(content)) {
        if (!KNOWN.has(key)) {
            unknown.push(key);
            continue;
        }
        if (key === 'locales') info.locales = stringsOf(value);
        else if (key === 'default') info.default = stringOf(value) ?? info.default;
        else if (key === 'translations') info.translationsPath = stringOf(value) ?? info.translationsPath;
        else if (key === 'detect' && (value === 'true' || value === 'false')) info.detect = value === 'true';
        else if (key === 'persist') {
            if (value === 'true' || value === 'false') info.persist = value === 'true';
            else if (stringOf(value) === 'session') info.persist = 'session';
        } else if (key === 'numberFormats') info.numberFormats = value;
        else if (key === 'dateFormats') info.dateFormats = value;
    }
    return { info, unknown };
}

/** A quoted string's text, or undefined when the value is not one string. */
function stringOf(value: string): string | undefined {
    // Match: one string in single or double quotes. Groups: [1]=its text
    return value.match(/^['"]([^'"]*)['"]$/)?.[1];
}

/** The strings of an array literal: `['en', 'it']` → `['en', 'it']`. */
function stringsOf(value: string): string[] {
    const inner = value.trim().replace(/^\[/, '').replace(/\]$/, '');
    return inner.split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
}

/**
 * The block's top-level `key: value` entries, in order, each value trimmed and as written. An entry
 * ends at a `,`, a `;` or a line end that is outside any bracket, brace, parenthesis or string.
 */
function topLevelEntries(content: string): Array<[string, string]> {
    const entries: string[] = [];
    let depth = 0;
    let quote = '';
    let start = 0;
    for (let i = 0; i < content.length; i++) {
        const c = content[i];
        if (quote) {
            if (c === '\\') i++;
            else if (c === quote) quote = '';
            continue;
        }
        if (c === '"' || c === "'" || c === '`') quote = c;
        else if (c === '{' || c === '[' || c === '(') depth++;
        else if (c === '}' || c === ']' || c === ')') depth--;
        else if (depth === 0 && (c === ',' || c === ';' || c === '\n')) {
            entries.push(content.slice(start, i));
            start = i + 1;
        }
    }
    entries.push(content.slice(start));
    const out: Array<[string, string]> = [];
    for (const entry of entries) {
        // Match: `key: value`, the key a bare or quoted name. Groups: [1]=bare key [2]=quoted key [3]=value
        const m = entry.trim().match(/^(?:(\w+)|['"](\w+)['"])\s*:\s*([\s\S]*)$/);
        if (m) out.push([m[1] ?? m[2], m[3].trim()]);
    }
    return out;
}
