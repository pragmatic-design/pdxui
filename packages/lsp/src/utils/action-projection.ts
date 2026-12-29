import { parseActionDecl } from '@pdxui/compiler';
import { QUOTED_ATTRIBUTE } from './template-attributes';

/**
 * An `@action` (#501) projected: `inPlace`, the same length as `text`, with the head turned into
 * `;async(params)=>` before the body and everything after the body blanked — the body is checked
 * where it is written — and `decl`, appended after the script, which declares `name` as core's
 * Mutation typed by the first parameter and by what a copy of the body returns. Null when the text is
 * not a form of `@action` (the compiler reports it), or the head is too short to hold the arrow.
 */
export function projectAction(text: string): { inPlace: string; decl: string } | null {
    const d = parseActionDecl(text);
    if (!d) return null;
    const arrow = `;async(${d.params})=>`;
    if (arrow.length > d.bodyStart) return null;
    const keep = (str: string) => str.replace(/[^\n]/g, ' ');
    const inPlace = arrow + keep(text.slice(arrow.length, d.bodyStart)) + text.slice(d.bodyStart, d.end) + keep(text.slice(d.end));
    // The copy types `{ signal }`, which the script's lenient check leaves `any` in place.
    const typedParams = d.params.replace(/\{\s*signal\s*\}\s*$/, '{ signal }: { signal: AbortSignal }');
    const fn = `__pdx_action_${d.name}`;
    // The function signature already accounts for defaults, optional parameters
    // and destructuring. A default initializer is not part of a type annotation.
    const input = d.hasInput ? `Parameters<typeof ${fn}>[0]` : 'void';
    const decl = `var ${d.name}: import('@pdxui/core').Mutation<Awaited<ReturnType<typeof ${fn}>>, ${input}>; async function ${fn}(${typedParams}) {${d.body}}`;
    return { inPlace, decl };
}

/** Resolve just the simple paths safe to repeat in the virtual call to execute. */
export function buttonAction(attrs: string): { target: string; omitted: boolean; id?: string } | null {
    if (!attrs.includes(':action')) return null;
    let target = '', omitted = true;
    let id: string | undefined;
    for (const attr of attrs.matchAll(QUOTED_ATTRIBUTE)) {
        if (attr[1] === 'id') id = attr[2] ?? attr[3];
        if (attr[1] === ':action') target = (attr[2] ?? attr[3]).trim();
        // A ref can supply the argument imperatively.
        if (/^(?:slot|:slot|:ref|:{0,2}action(?:-arg|Arg))$/.test(attr[1])) omitted = false;
    }
    return /^[\w$]+(?:\??\.[\w$]+)*$/.test(target) ? { target, omitted, id } : null;
}
