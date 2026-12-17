// PDX_NAME_RESERVED (#542, #545): a `@prop`, `@model` or typed `@slot` named after a member of the element
// class, or after one of the HTMLElement members whose replacement breaks the element. Each becomes a
// property of the element, defined over the member of the same name: `@slot body: ();` replaced the
// method that renders the component, `@prop style` the element's CSSStyleDeclaration. The lists are
// `reserved-element-names.ts` and `reserved-dom-names.ts`.
//
// And the script's own declarations (#1957): each is copied onto the setup context, where the code the
// compiler writes calls the context's members — `let el = $signal(null)` replaced `ctx.el`, and a
// listener in an `@for` threw at `delegate(ctx.el, …)`. A word the template never reads as the
// component's, `let of` read in `{{ of }}`, was a ReferenceError.

import type { ScriptAnalysis } from './script-analyzer';
import type { ValidationWarning } from './validate';
import { RESERVED_ELEMENT_NAMES } from './reserved-element-names';
import { RESERVED_DOM_MEMBERS, DOM_EVENT_HANDLERS } from './reserved-dom-names';
import { NEVER_PREFIX } from './codegen-prefix';

/**
 * The members of the component's setup context that the code the compiler writes calls after the
 * setup has returned, when the declarations it returned have been copied over them: `ctx.el` in the
 * template's listeners (`delegate`, `eventHandler`), always; `ctx.emit` in an `@event`'s emitter, when
 * the component declares one; `ctx.state` in a write to an `@state` binding, when it declares one —
 * `let state = $store({…})` is the store's own example, and harmless where nothing calls `ctx.state`.
 * The other members, `track`, `frame`, `expose`, `states`, are called only while the setup runs,
 * before anything is copied, so a part or a variable may take their names (`@part track` is the
 * slider's public part).
 */
export function contextMembersCalledLater(analysis: ScriptAnalysis): ReadonlySet<string> {
    const names = new Set(['el']);
    if (analysis.events.length > 0) names.add('emit');
    if (analysis.states.some((s) => s.binding !== undefined)) names.add('state');
    return names;
}

/** PDX_NAME_RESERVED for each declaration whose name is a member of the element class, or a reserved DOM member. */
export function checkReservedNames(analysis: ScriptAnalysis): ValidationWarning[] {
    const declared = [
        ...analysis.props.map(p => ({ name: p.name, rune: p.model ? '@model' : '@prop' })),
        // An object-form `@slot` generates nothing; a typed snippet is a property of the element.
        ...analysis.slots.filter(s => s.signature !== undefined).map(s => ({ name: s.name, rune: '@slot' })),
        // The host's name (#750) is returned to the template beside the declarations above.
        ...(analysis.hostName ? [{ name: analysis.hostName, rune: '@host' }] : []),
    ];
    const warnings: ValidationWarning[] = [];
    for (const d of declared) {
        if (RESERVED_ELEMENT_NAMES.has(d.name)) {
            warnings.push({
                code: 'PDX_NAME_RESERVED',
                severity: 'error',
                message: `${d.rune} '${d.name}' is named after a member of the element, which it would replace: the component may not render.`,
                hint: `Rename it — '${d.name}' is the element's own ${d.name.startsWith('_') ? 'internal' : 'member'}.`,
            });
        } else if (RESERVED_DOM_MEMBERS.has(d.name) || DOM_EVENT_HANDLERS.has(d.name)) {
            const what = DOM_EVENT_HANDLERS.has(d.name) ? 'event handler' : 'DOM property';
            warnings.push({
                code: 'PDX_NAME_RESERVED',
                severity: 'error',
                message: `${d.rune} '${d.name}' is named after the element's ${what}, which it would replace: code that uses the element's '${d.name}' breaks.`,
                hint: `Rename it — '${d.name}' is HTMLElement's own ${what}.`,
            });
        }
    }
    const partNames = new Set(analysis.signals.filter((s) => s.part).map((s) => s.name));
    const calledLater = contextMembersCalledLater(analysis);
    for (const { name } of analysis.exports) {
        // `@host el;` names the host: the context's `el` is that same element, and it is returned as is.
        if (name === analysis.hostName) continue;
        if (calledLater.has(name)) {
            warnings.push({
                code: 'PDX_NAME_RESERVED',
                severity: 'error',
                message: `The script declares '${name}', a member of the component's setup context, which it would replace: the code the compiler writes calls the context's '${name}'.`,
                hint: `Rename it — '${name}' is the setup context's own.`,
            });
        } else if (NEVER_PREFIX.has(name) && !partNames.has(name)) {
            // A part's name is the template's and the theme's (`data-part="delete"`); the script reads it,
            // the template never does, so a word the template keeps for itself costs it nothing.
            warnings.push({
                code: 'PDX_NAME_RESERVED',
                severity: 'error',
                message: `The script declares '${name}', a word the template never reads as the component's: '${name}' in the template is not this declaration.`,
                hint: `Rename it — the template reads '${name}' as JavaScript's or as its own.`,
            });
        }
    }
    return warnings;
}
