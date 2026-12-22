// Hydration, for an app whose pages are generated (#160): `@pdxui/core/hydrate`. Kept out of the
// barrel, so an app that is not generated carries none of it. `pdx({ hydrate: true })` calls it in
// the page before the app's own script; an app without the plugin calls it itself, first.
//
// What a .pdx compiled to hydrate calls (`hydrationRange`, `placePart`…) stays in the barrel: the
// compiled module imports it from `@pdxui/core` like the rest of its runtime. The adoption of the
// blocks it uses (#1595) it imports from here: in the barrel, it changed how a bundler splits core
// for an app that never hydrates.

export { installHydration, installCompiledHydration } from './host';
export { listenHydrated } from './mode';
export { useAdoption, type BlockAdoption, type HydrationBlock } from './adoption';
export {
    adoptWhen, adoptChain, adoptMatch, adoptShow, adoptList, adoptVirtualList, adoptDefer, adoptAwait,
    adoptBoundary, adoptPortal, adoptSnippet, adoptHydrateOn, adoptDynamic,
} from './blocks';
