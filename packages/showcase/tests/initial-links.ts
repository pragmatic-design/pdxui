import { elementBodies } from '../../compiler/src/text-scan';

/** Include the build's URL-specific hints in the same budget as static links.
 * Run the inline script from the local build against a recording head, as in
 * the compiler's landing-preload test. No network or browser cache is involved.
 */
export function routeHints(html: string, pathname: string): { href: string; rel: string }[] {
    const hints: { href: string; rel: string }[] = [];
    const document = { createElement: () => ({}), head: { appendChild: (link: typeof hints[number]) => hints.push(link) } };
    // The compiler's own scanner: a script element as a browser reads one, in any case.
    for (const script of elementBodies(html, 'script')) {
        if (script.includes('location.pathname')) new Function('location', 'document', script)({ pathname }, document);
    }
    return hints;
}

/** Walk the emitted graph independently of the compiler's preload hints. */
export function staticRouteFiles(manifest: Record<string, { file: string; imports?: string[]; css?: string[] }>, key: string): string[] {
    const graph = new Set([key]);
    for (const id of graph) {
        for (const dep of manifest[id].imports ?? []) graph.add(dep);
    }
    return [...graph].flatMap(id => [manifest[id].file, ...manifest[id].css ?? []]);
}

export function initialFiles(html: string, pathname: string): string[] {
    const files = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)].map(m => m[1]);
    return files.concat(routeHints(html, pathname).map(l => l.href.replace(/^\/assets\//, '')));
}
