// Which blocks a hydration can take over (#1595). Each kind of helper block — a branch, a list, a
// virtual list, `@defer`, `@await`, `@try`, a snippet, `<component :is>`, a part hydrated later — has
// its adoption in hydrate/blocks.ts, each a value of its own, and is registered here by what uses it:
// a module compiled to hydrate registers the kinds its template calls, so an app carries the adoption
// of the blocks it has and no other. `installHydration()` registers every kind, for a page whose
// components the compiler did not write (html``).
//
// A kind's adoption also says how its block is built as the client builds it, for a hydration that
// cannot adopt it: the helper's call made again. It lives here and not in the helper so that an app
// that never hydrates carries none of it.
//
// A block whose kind nothing registered is not taken over: the component it is in renders afresh, as
// it does when its markup is not what its render makes (hydrate/adopt.ts).

import type { BlockVisitor } from '../renderer/deferred-block';
import type { Adopter } from './mode';

/** A block's adoption: from `at` on in `parent`, before `end`; returns the node after what it took. */
export type BlockAdopt = (a: Adopter, parent: Node, at: Node | null, end: Node | null) => Node | null;

/**
 * What a hydration does with one block: `adopt` takes over the server's markup for it, and `build`
 * makes it as the client makes it, out of the hydration — `buildNode` builds a node the call holds
 * already made, `show()`'s content, the same way.
 */
export interface HydrationBlock {
    readonly adopt: BlockAdopt;
    readonly build: (buildNode: (node: Node) => Node) => DocumentFragment;
}

/** The adoption of one kind of block, or of several: what a module registers for the helpers it calls. */
export type BlockAdoption = Partial<BlockVisitor<HydrationBlock>>;

const registered: BlockAdoption = {};

/** Take over the kinds of block `adoptions` name from now on. A module compiled to hydrate calls it. */
export function useAdoption(...adoptions: BlockAdoption[]): void {
    for (const adoption of adoptions) Object.assign(registered, adoption);
}

/** The visitor a deferred block is read with while hydrating: its kind's, or null when none is registered. */
export const adoptionVisitor: BlockVisitor<HydrationBlock | null> = {
    when: (condition, thenFn, elseFn, options) => registered.when?.(condition, thenFn, elseFn, options) ?? null,
    chain: (select, branches) => registered.chain?.(select, branches) ?? null,
    match: (value, cases) => registered.match?.(value, cases) ?? null,
    show: (condition, content) => registered.show?.(condition, content) ?? null,
    list: (items, keyFn, renderer, options) => registered.list?.(items, keyFn, renderer, options) ?? null,
    virtual: (call) => registered.virtual?.(call) ?? null,
    defer: (options, loadFn, renderFn) => registered.defer?.(options, loadFn, renderFn) ?? null,
    await: (source, thenFn, loadingFn, errorFn, options) => registered.await?.(source, thenFn, loadingFn, errorFn, options) ?? null,
    boundary: (contentFn, fallbackFn, options) => registered.boundary?.(contentFn, fallbackFn, options) ?? null,
    portal: (contentFn, target, options) => registered.portal?.(contentFn, target, options) ?? null,
    snippet: (source, args, fallback) => registered.snippet?.(source, args, fallback) ?? null,
    dynamic: (tagFn, propsFn, options) => registered.dynamic?.(tagFn, propsFn, options) ?? null,
    hydrateOn: (options, renderFn) => registered.hydrateOn?.(options, renderFn) ?? null,
};
