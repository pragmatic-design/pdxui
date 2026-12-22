// The fixes a finding carries, as text edits into the .pdx source.
//
// A fix is built from the finding's position — the declaration it is about — as offset edits, the
// shape of an LSP TextEdit, so `pdx check --fix` and the editor apply the same thing. A string to
// find and a string to put in its place, applied to the first occurrence in the file, would rewrite
// whichever of two `let count = 0` in different scopes came first.

import type { ValidationWarning, FixProposal } from './validate';
import {
    offsetOf, rawInterpolationFix, interpolationInBindingFix, boundNameFix, eventNameFix, tagRenameFix,
    undeclaredRefFix, fetchTypeColonFix, routeFieldQuotedFix, singlePipeFix,
} from './fix-builders';
import { oneWayEditedFieldFix } from './validate-one-way-field';
import ts from 'typescript';
import { parseTs } from './parse-ts';
import { parseSFC } from '../parser/sfc';

/** Parse a declaration in isolation so PDX runes elsewhere cannot change its range. */
function initialiserAt(source: string, nameStart: number, name: string): [number, number] | undefined {
    if (source.slice(nameStart, nameStart + name.length) !== name) return undefined;
    const end = parseSFC(source).script?.end;
    const prefix = 'let ';
    const tree = parseTs(prefix + source.slice(nameStart, end));
    const first = tree.statements[0];
    if (!first || !ts.isVariableStatement(first)) return undefined;
    const decl = first.declarationList.declarations[0];
    if (!decl?.initializer || decl.type || decl.initializer.getWidth(tree) === 0) return undefined;
    const offset = nameStart - prefix.length;
    return [offset + decl.initializer.getStart(tree), offset + decl.initializer.end];
}

/** PDX_NON_REACTIVE: `let count = 0` → `let count = $signal(0)`, at the declaration the finding points at. */
function nonReactiveFix(source: string, w: ValidationWarning): FixProposal | undefined {
    const name = /'([\w$]+)'/.exec(w.message)?.[1];
    if (!name || w.line === undefined || w.column === undefined) return undefined;
    const at = offsetOf(source, w.line, w.column);
    if (at === undefined) return undefined;
    const init = initialiserAt(source, at, name);
    if (!init) return undefined;
    return {
        title: `Declare '${name}' with $signal`,
        edits: [
            { start: init[0], end: init[0], newText: '$signal(' },
            { start: init[1], end: init[1], newText: ')' },
        ],
    };
}

const BUILDERS: Record<string, (source: string, w: ValidationWarning) => FixProposal | undefined> = {
    PDX_NON_REACTIVE: nonReactiveFix,
    PDX_RAW_INTERPOLATION: rawInterpolationFix,
    PDX_RAW_INTERPOLATION_IN_BINDING: interpolationInBindingFix,
    PDX_UNKNOWN_PROP: boundNameFix,
    PDX_PROP_NAME_CASE: boundNameFix,
    PDX_EVENT_NAME_CASE: eventNameFix,
    PDX_UNRESOLVED_COMPONENT: tagRenameFix,
    PDX_FETCH_TYPE_COLON: fetchTypeColonFix,
    PDX_ROUTE_FIELD_INVALID: routeFieldQuotedFix,
    PDX_PIPE_SINGLE: singlePipeFix,
    PDX_ONE_WAY_EDITED_FIELD: oneWayEditedFieldFix,
};

/**
 * Attach to each positioned finding the fix its code knows how to build, as edits into `source`.
 * A finding that already carries one keeps it.
 */
export function proposeFixes(source: string, warnings: ValidationWarning[], starts?: number[]): ValidationWarning[] {
    for (const w of warnings) {
        if (w.fix) continue;
        const fix = w.code === 'PDX_UNDECLARED_REF'
            ? undeclaredRefFix(source, w, starts)
            : BUILDERS[w.code]?.(source, w);
        if (fix) w.fix = fix;
    }
    return warnings;
}
