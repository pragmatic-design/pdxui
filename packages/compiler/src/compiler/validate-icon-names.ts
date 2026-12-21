// PDX_UNKNOWN_ICON (#1996): a literal icon name the «pragmatic» set does not publish. It imports
// nothing and draws an empty icon; the only word of it was a console warning in development (#1029),
// so `pdx check` passed `<pdx-icon name="refresh-cw">`.

import { iconNamesIn } from '../icon-imports';
import { levenshtein } from './edit-distance';
import type { ValidationWarning } from './validate';
import type { PropsLookup } from './compile-context';

/** The icon set a compile checks names against: its names, and the component props that name one. */
export interface IconSet {
    iconNames: ReadonlySet<string>;
    iconPropsOf: PropsLookup;
}

/** Where the set's names are listed, the end of every hint. */
const CATALOGUE = "The set's names: getPragmaticIconNames() from '@pdxui/ui/icon/pragmatic-icons'.";

/**
 * Up to three names of the set near `name`: within three edits, or sharing its first or its last
 * hyphen-separated word (`refresh-cw` → `refresh`, `rotate-cw`), nearest first.
 */
function nearIcons(name: string, names: ReadonlySet<string>): string[] {
    const words = name.split('-');
    const first = words[0], last = words.length > 1 ? words[words.length - 1] : null;
    const scored: [string, number][] = [];
    for (const n of names) {
        const d = levenshtein(name, n);
        const parts = n.split('-');
        const sharesWord = parts[0] === first || (last !== null && parts.length > 1 && parts[parts.length - 1] === last);
        if (d <= 3 || sharesWord) scored.push([n, d]);
    }
    return scored.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([n]) => n);
}

/**
 * PDX_UNKNOWN_ICON for each literal icon name in `template` the set does not have, once per name, at
 * the line and column of its first use's value. `template` is the template block's text and `templateStart` its offset
 * in `source`. HTML comments are blanked first, keeping offsets: an icon in a comment is not drawn.
 */
export function checkIconNames(template: string, templateStart: number, source: string, set: IconSet): ValidationWarning[] {
    if (set.iconNames.size === 0) return [];
    const markup = template.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
    const seen = new Set<string>();
    const out: ValidationWarning[] = [];
    for (const { name, offset } of iconNamesIn(markup, (tag) => set.iconPropsOf(tag) ?? null)) {
        if (name === '' || set.iconNames.has(name) || seen.has(name)) continue;
        seen.add(name);
        const near = nearIcons(name, set.iconNames);
        const at = templateStart + offset;
        out.push({
            code: 'PDX_UNKNOWN_ICON',
            severity: 'warn',
            message: `The icon "${name}" is not in the pragmatic set: nothing is drawn.`,
            hint: near.length ? `Did you mean ${near.join(', ')}? ${CATALOGUE}` : CATALOGUE,
            line: source.slice(0, at).split('\n').length,
            column: at - source.lastIndexOf('\n', at - 1),
        });
    }
    return out;
}
