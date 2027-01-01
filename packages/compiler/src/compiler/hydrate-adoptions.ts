// The adoption of the blocks a module compiled to hydrate calls (#1595).
//
// Hydration takes a helper's block over by its kind — a branch, a list, `@defer`… — and core keeps each
// kind's adoption in a value of its own (core's hydrate/blocks.ts), registered with `useAdoption`. A
// module registers the kinds whose helpers it imports, so an app's bundle holds the adoption of the
// blocks its modules use and no other: a hydrated page that has no virtual list, `@defer`, `@await`,
// `@try` or `<component :is>` carries none of their code.

/** Core's helper → the adoption of the block it makes, as core exports both. */
const ADOPTION_OF: Readonly<Record<string, string>> = {
    whenBlock: 'adoptWhen',
    whenChain: 'adoptChain',
    match: 'adoptMatch',
    show: 'adoptShow',
    portal: 'adoptPortal',
    // Every list is mountList's block: the helpers that make one.
    repeat: 'adoptList',
    repeatRows: 'adoptList',
    mountList: 'adoptList',
    each: 'adoptList',
    eachRow: 'adoptList',
    eachStatic: 'adoptList',
    eachDestructured: 'adoptList',
    eachRowSync: 'adoptList',
    eachStaticSync: 'adoptList',
    eachDestructuredSync: 'adoptList',
    repeatWithSlot: 'adoptList',
    eachVirtual: 'adoptVirtualList',
    defer: 'adoptDefer',
    awaitBlock: 'adoptAwait',
    errorBoundary: 'adoptBoundary',
    renderSnippet: 'adoptSnippet',
    dynamic: 'adoptDynamic',
    hydrateOn: 'adoptHydrateOn',
};

/** The adoptions a module that imports `imports` from core registers, in a stable order. */
export function adoptionsFor(imports: ReadonlySet<string>): string[] {
    const out = new Set<string>();
    for (const name of imports) {
        const adoption = ADOPTION_OF[name];
        if (adoption) out.add(adoption);
    }
    return [...out].sort();
}
