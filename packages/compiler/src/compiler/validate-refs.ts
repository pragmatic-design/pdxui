// PDX_UNDECLARED_REF — a name the template reads that the component does not declare.
//
// `{{ missingThing }}` or `@click="incremnt"` reads nothing, and `pdx check`, the dev server and the
// editor all say so. It is measured here on the template the compiler parses, with the identifiers `collectTemplateIdentifiers` already
// extracts for the other checks — loop and slot variables, `@catch`/`@await` names and arrow
// parameters are the template's own.

import type { ScriptAnalysis } from './script-analyzer';
import type { ValidationWarning } from './validate';
import { onlyNear } from './edit-distance';
import { escapeForRegExp } from './regexp-escape';
import { TEMPLATE_DOLLAR_NAMES } from './codegen-prefix';

/** JS words and browser globals an expression may name without the component declaring them. */
const AMBIENT = new Set([
    'true', 'false', 'null', 'undefined', 'NaN', 'Infinity', 'typeof', 'new', 'instanceof', 'in', 'of',
    'void', 'await', 'async', 'this', 'delete', 'yield', 'as', 'function', 'return', 'if', 'else',
    'Math', 'Date', 'JSON', 'Array', 'Object', 'Number', 'String', 'Boolean', 'console', 'window',
    'document', 'localStorage', 'sessionStorage', 'navigator', 'location', 'history', 'Promise', 'Map',
    'Set', 'WeakMap', 'WeakSet', 'Intl', 'RegExp', 'Error', 'Symbol', 'BigInt', 'URL', 'URLSearchParams',
    'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent',
    'structuredClone', 'requestAnimationFrame', 'alert', 'confirm', 'event', 'globalThis',
]);

/** The router's readers a template reaches with no import: the compiler writes it (navigation-import.ts). */
const ROUTER_READS = new Set(['navigation']);

/** Another framework's implicit loop variables (Angular's `@for`): a PDX row names its index itself. */
const LOOP_IMPLICIT = new Set(['$index', '$count', '$first', '$last', '$even', '$odd']);

/** Every name the component's script declares for its template to read. */
export function declaredNames(analysis: ScriptAnalysis): Set<string> {
    const s = new Set<string>();
    for (const p of analysis.props) s.add(p.name);
    // The template calls an event's emitter: a quoted name's is its camelCase (#749).
    for (const e of analysis.events) s.add(e.emitter ?? e.name);
    for (const sig of analysis.signals) s.add(sig.name);
    for (const d of analysis.deriveds) s.add(d.name);
    for (const st of analysis.stores) s.add(st.name);
    for (const f of analysis.forms) s.add(f.name);
    for (const f of analysis.fetches) s.add(f.name);
    for (const inj of analysis.injects) s.add(inj.name);
    for (const e of analysis.exports) s.add(e.name);
    // A template `@snippet` of the script is a function of the render (#489).
    for (const sn of analysis.snippets) s.add(sn.name);
    // A typed `@slot` is the snippet the parent passes, a prop of the host: the template may test it or
    // hand it to a child.
    for (const sl of analysis.slots) if (sl.signature) s.add(sl.name);
    for (const n of analysis.importedNames ?? []) s.add(n);
    for (const n of analysis.coreImportNames) s.add(n);
    return s;
}

/**
 * The names the template reaches whatever they are called: props and event emitters are on the host,
 * imports are the module's, snippets the render's, and `exports` is what the setup returns. A name of
 * the script outside these, starting with `_`, is private to it (docs/language/script.md).
 */
function publicNames(analysis: ScriptAnalysis): Set<string> {
    const s = new Set<string>();
    for (const p of analysis.props) s.add(p.name);
    for (const e of analysis.events) s.add(e.emitter ?? e.name);
    for (const sn of analysis.snippets) s.add(sn.name);
    for (const sl of analysis.slots) if (sl.signature) s.add(sl.name);
    for (const e of analysis.exports) s.add(e.name);
    for (const n of analysis.importedNames ?? []) s.add(n);
    for (const n of analysis.coreImportNames) s.add(n);
    return s;
}

/**
 * The template reads of names the component does not declare, each once, with the one declared
 * name within 2 edits as its suggestion when there is exactly one. A name that appears as a word
 * anywhere in the script's code is taken as declared there — a destructured const, a local
 * function — so the check misses rather than invents.
 */
export function checkUndeclaredRefs(analysis: ScriptAnalysis, templateIds: ReadonlySet<string>, warnings: ValidationWarning[]): void {
    const declared = declaredNames(analysis);
    const reachable = publicNames(analysis);
    const script = [analysis.body, ...analysis.userImports,
        ...analysis.lifecycle.onMount, ...analysis.lifecycle.onDestroy, ...analysis.effects].join('\n');
    for (const id of templateIds) {
        const inScript = declared.has(id) || new RegExp(`(?<![\\w$])${escapeForRegExp(id)}(?![\\w$])`).test(script);
        // PDX_PRIVATE_REF (#1016): the script has it, and keeps it — the setup does not return it, so the
        // template's read is `ctx._x`, undefined at runtime.
        if (id.startsWith('_') && inScript && !reachable.has(id)) {
            const bare = id.replace(/^_+/, '');
            warnings.push({
                code: 'PDX_PRIVATE_REF',
                severity: 'error',
                message: `'${id}' starts with _, so it is private to <script> and the template cannot read it.`,
                hint: bare ? `Rename it ${bare}, in the script and here, to give it to the template.` : `Give it a name that does not start with _.`,
                ...(bare ? { suggestion: bare } : {}),
            });
            continue;
        }
        if (declared.has(id) || AMBIENT.has(id) || ROUTER_READS.has(id) || TEMPLATE_DOLLAR_NAMES.has(id)) continue;
        if (inScript) continue;
        const meant = onlyNear(id, declared, 2);
        warnings.push({
            code: 'PDX_UNDECLARED_REF',
            severity: 'error',
            message: `'${id}' is used in the template but is not declared in <script>.${meant ? ` Did you mean '${meant}'?` : ''}`,
            hint: meant ? `Write ${meant}, or declare ${id}.`
                : LOOP_IMPLICIT.has(id) ? `A @for row has no ${id}: name its index after the item, @for (items as item, i; track i), and read i.`
                : `Declare it — a $signal, a @prop, a function — or fix the spelling.`,
            ...(meant ? { suggestion: meant } : {}),
        });
    }
}
