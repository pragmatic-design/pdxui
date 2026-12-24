/** Include the build's URL-specific hints in the same budget as static links.
 * Run the inline script from the local build against a recording head, as in
 * the compiler's landing-preload test. No network or browser cache is involved.
 */
export function routeHints(html: string, pathname: string): { href: string; rel: string }[] {
    const hints: { href: string; rel: string }[] = [];
    const document = { createElement: () => ({}), head: { appendChild: (link: typeof hints[number]) => hints.push(link) } };
    for (const [, script] of html.matchAll(/<script>([^]*?)<\/script>/g)) {
        if (script.includes('location.pathname')) new Function('location', 'document', script)({ pathname }, document);
    }
    return hints;
}

export function initialFiles(html: string, pathname: string): string[] {
    const files = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)].map(m => m[1]);
    return files.concat(routeHints(html, pathname).map(l => l.href.replace(/^\/assets\//, '')));
}
