// PDX_UNKNOWN_ENTITY (#1497): a character reference the HTML standard does not have, `&tims;`. The
// browser leaves it as written, and so does the compiler: what a reader sees is the typo, and until
// this said so nothing did.

import { unknownEntities } from './html-entities';
import type { ValidationWarning } from './validate';

/**
 * Warn once per unknown reference in an html node's markup, text and attribute values alike. A bound
 * value (`:title="…"`, `@click="…"`) is an expression, not markup: a reference there is the script's.
 * `at` maps an offset in `content` to its position in the file.
 */
export function checkUnknownEntities(
    content: string,
    at: (offset: number) => { line: number; column: number } | undefined,
    warnings: ValidationWarning[],
): void {
    // Match: a bound attribute's quoted value   Groups: none — only its span is used
    const bound = [...content.matchAll(/\s(?::{1,2}|@)[^\s=>]*\s*=\s*(?:"[^"]*"|'[^']*')/g)]
        .map((m) => [m.index!, m.index! + m[0].length] as const);
    for (const { text, index } of unknownEntities(content)) {
        if (bound.some(([from, to]) => index >= from && index < to)) continue;
        warnings.push({
            code: 'PDX_UNKNOWN_ENTITY',
            severity: 'warn',
            message: `'${text}' is not a character reference HTML knows: it is shown as written.`,
            hint: `Check the name (the standard's list: https://html.spec.whatwg.org/entities.json), or write the character, or '&amp;' for a literal '&'.`,
            ...(at(index) ?? {}),
        });
    }
}
