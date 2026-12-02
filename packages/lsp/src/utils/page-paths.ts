// The paths of a page's `@page` declaration, as the projection types its loader and its params from.

/**
 * Every path `@page '/docs', '/docs/:slug' { … }` declares, in order: the quoted strings before its
 * options block. The first is the page's pattern; a loader is entered by each.
 */
export function pagePaths(declaration: string): string[] {
    const head = declaration.split('{')[0];
    // Match: a quoted path. Groups: [1]=the quote [2]=the path
    return [...head.matchAll(/(['"])([^'"\n]+)\1/g)].map((p) => p[2]);
}
