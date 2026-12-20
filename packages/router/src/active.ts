// The router that is running: the surface the package's modules import it from.
//
// There is one router, `./runtime`, in TypeScript. What a build adds is DATA: the route table the
// compiler emits from the project's `@page` declarations (`virtual:pdx-routes`) — paths, lazy
// `import()`s, layouts, guards, redirects, meta, labels. A production build installs it in the
// module that holds it, `./route-table` (#1994: this file was the door until then, and the published
// package has no file of it, so an app built from npm got no routes). The router builds its matcher
// from the table once, when the outlet starts it; a navigation does no parsing.
//
// Dev gets the same table from a module the plugin puts in `index.html` (`route-table.ts` says
// why that door), and an app with no plugin passes its routes to `createRouter`.

export {
    createRouter, createRouterFromTable, configureRouter, destroyRouter, navigate,
    currentPath, currentParams, currentQuery, currentSearch, currentMeta, currentState,
    loaderData, loaderState, loaderError, loaderSource, currentRoute, currentNavError,
    currentNavErrorDepth, navigation,
    onBeforeNavigate, onAfterNavigate, retryNavigation, redirect, notFound,
    registerGuardChecker, setQuery, setQueryParam, navigationInFlight, activeGuardChecker,
    installRouteTable, routeTable, pageModule, toRouteConfig,
} from './runtime';

export type { RouteConfig, ResolvedRoute, RouterOptions, NavigationHop, RouteTable, TableRoute, LoaderContext, LoaderSource } from './runtime';
