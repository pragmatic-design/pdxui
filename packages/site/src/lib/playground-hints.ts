import type { CodeContext, CodeHint } from '@pdxui/ui/code-editor/document';
import { allComponents, loadDeclaration } from './manifest';

const html = 'template script style div span button input label p section article header main nav ul li form h1 h2 h3 a img strong';
const css = 'background background-color color display gap padding margin border border-radius width height font-size font-weight flex align-items justify-content grid-template-columns position';
const script = '$signal $derived $effect const let function return async await import export true false null';

export async function playgroundHints(ctx: CodeContext, source: string, signal: AbortSignal): Promise<CodeHint[]> {
    const { before, prefix } = ctx;
    const matches = new Map<string, CodeHint>();
    const needle = prefix.toLowerCase();
    const add = (label: string, detail: string, consumed = '', signature?: string) => {
        if (!label.toLowerCase().startsWith(consumed + needle) || matches.has(label)) return;
        matches.set(label, { label, detail, insert: label.slice(consumed.length), signature });
    };
    const words = (list: string, detail: string) => list.split(' ').forEach(name => add(name, detail));
    const local = () => {
        for (const match of source.matchAll(/\b(const|let|function|class|type|interface|prop|model)\s+([\w$]+)(\([^()\n]{0,192}\))?/g)) {
            add(match[2], match[1], '', match[3] && match[2] + match[3]);
        }
    };
    const style = before.lastIndexOf('<style');
    const logic = before.lastIndexOf('<script');
    const tag = /<([\w-]*)$/.exec(before);
    const attr = /<(pdx-[\w-]+)\s+([^<>]*)$/.exec(before);
    if (style > before.lastIndexOf('</style>')) {
        const part = /[-\w]*$/.exec(before)![0];
        for (const name of css.split(' ')) add(name, 'CSS', part.slice(0, part.length - prefix.length));
    } else if (logic > before.lastIndexOf('</script>')) {
        if (before.endsWith('@' + prefix)) words('prop model event expose slot host', 'PDX');
        else { local(); words(script, 'Script'); }
    } else if (tag) {
        const consumed = tag[1].slice(0, tag[1].length - prefix.length);
        for (const item of allComponents()) if (item.package === '@pdxui/ui') add(item.tagName, item.category, consumed);
        words(html, 'HTML');
    } else if (attr && !/["'][^"']*$/.test(attr[2].replace(/"[^"]*"|'[^']*'/g, ''))) {
        const declaration = await loadDeclaration(attr[1]);
        if (signal.aborted) return [];
        const partial = /[@:\w-]*$/.exec(attr[2])![0];
        const consumed = partial.slice(0, partial.length - prefix.length);
        const event = partial.startsWith('@');
        if (event) {
            for (const item of declaration?.events ?? []) add('@' + item.name, 'Event', consumed);
            for (const name of ['click', 'input', 'change', 'keydown', 'focus', 'blur']) add('@' + name, 'Event', consumed);
        } else {
            const binding = partial.startsWith('::') ? '::' : partial.startsWith(':') ? ':' : '';
            for (const item of declaration?.attributes ?? []) add(binding + item.name, item.type?.text ?? 'Property', consumed);
            words('class id title aria-label', 'HTML');
        }
    } else if (before.endsWith('@' + prefix)) {
        words('if else for empty let defer switch case', 'PDX');
    } else {
        local();
    }
    return [...matches.values()];
}
