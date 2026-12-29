// `pdx({ hydrate: true })` (#160, part 5b): the page installs hydration before the app's own script
// runs, so a component the build pre-rendered takes over its markup instead of rendering over it.
//
// A module the plugin serves, put first in the head: module scripts run in document order, and a host
// that connected before `installHydration()` would render over the server's markup. With `@page`
// routes it also installs the outlet's adoption (`@pdxui/router/hydrate`), without which the outlet
// would build its route beside the one the page holds.
//
// The script is in the html BEFORE Vite reads it (`order: 'pre'`), so a build bundles it with the
// app's entry and a dev server serves it like any module: nothing inline, nothing a strict CSP
// refuses, and no bare specifier left for the browser to resolve.

import type { Plugin } from 'vite';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { injectAfterHeadOpen } from './plugin-utils';

/** The URL the page loads hydration from, and the module that answers it. */
export const HYDRATE_ENTRY_URL = '/@pdx/hydrate.js';
const RESOLVED_HYDRATE_ENTRY = '\0pdx-hydrate-entry';

/**
 * The module: hydration, and the outlet's adoption when the app has routes. The compiled hydration
 * (#1595): each module the plugin compiles registers the blocks it takes over, so the entry adds none.
 */
export function hydrateEntryModule(hasRoutes: boolean): string {
    return hasRoutes
        ? `import { installCompiledHydration } from '@pdxui/core/hydrate';\nimport { installRouteAdoption } from '@pdxui/router/hydrate';\ninstallCompiledHydration();\ninstallRouteAdoption();\n`
        : `import { installCompiledHydration } from '@pdxui/core/hydrate';\ninstallCompiledHydration();\n`;
}

/**
 * What a build's page announces, and what each route's first screen would (#160): the `modulepreload`
 * and style `preload` tags the plugin wrote into `index.html` for the landing routes (`preloadRoutes`),
 * and the tags for each route pattern.
 */
export interface RoutePreloads {
    readonly landing: string;
    readonly routes: ReadonlyMap<string, string>;
    readonly styles?: (route: string, tags: readonly string[]) => string;
}

/**
 * What the plugin offers a static build (`pdx build --ssg`), through Vite's `api` field on a plugin.
 */
export interface HydrateApi {
    /**
     * `html`, a page generated for the route `route`, announcing that route's chunks in place of the
     * landing route's — or, when the page announced none because no landing route was found (an app
     * with no `/`), before `</head>`, where those would be (#966). A generated page is the first screen
     * of its own route. Unchanged before a build has written the tags, or when the app announces none
     * (`preloadRoutes: []`).
     */
    retargetPreloads(html: string, route: string, tags?: readonly string[]): string;
}

/**
 * The plugin that puts hydration in the page. `hasRoutes` is asked when the module is loaded, after
 * the build has scanned the project's `@page` declarations; `preloads`, once a build has written the
 * page.
 */
export function hydrateEntryPlugin(hasRoutes: () => boolean, preloads: () => RoutePreloads | null = () => null): Plugin & { api: HydrateApi } {
    return {
        name: 'pragmatic-pdx-hydrate',
        api: {
            retargetPreloads(html: string, route: string, tags = []): string {
                const p = preloads();
                const base = p?.routes.get(route);
                if (!p || base === undefined) return html;
                const own = base + (tags.length && p.styles ? p.styles(route, tags) : '');
                if (p.landing) return html.includes(p.landing) ? html.replace(p.landing, () => own) : html;
                // No landing tags to replace: the route's own go where the plugin puts them.
                return own && html.includes('</head>') ? html.replace('</head>', () => `${own}\n</head>`) : html;
            },
        },
        transformIndexHtml: {
            order: 'pre',
            handler(html: string) {
                if (html.includes(HYDRATE_ENTRY_URL)) return html;
                return injectAfterHeadOpen(html, `<script type="module" src="${HYDRATE_ENTRY_URL}"></script>`);
            },
        },
        // `vite preview` of a generated app: `/about` is the page `pdx build --ssg` wrote,
        // `about/index.html`. Vite's own fallback looks for `about.html` and then answers with the app's
        // `index.html`, so the preview showed the home page under every address and the client rendered
        // the route over it — a generated page was never what a preview, or a test on one, looked at.
        // Ahead of Vite's middlewares, as a production server's rewrite would be (the site's web.config).
        configurePreviewServer(server) {
            const outDir = resolve(server.config.root, server.config.build.outDir);
            server.middlewares.use((req, _res, next) => {
                if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.url) return next();
                const at = req.url.search(/[?#]/);
                const path = at < 0 ? req.url : req.url.slice(0, at);
                // A file (`app.js`) or a folder's own address (`/about/`) is Vite's to answer.
                if (path.endsWith('/') || /\.[^/]+$/.test(path)) return next();
                let page: string;
                try { page = join(outDir, decodeURIComponent(path), 'index.html'); } catch { return next(); }
                if (page.startsWith(outDir) && existsSync(page)) req.url = `${path}/index.html${at < 0 ? '' : req.url.slice(at)}`;
                next();
            });
        },
        resolveId(id: string) {
            return id === HYDRATE_ENTRY_URL ? RESOLVED_HYDRATE_ENTRY : undefined;
        },
        load(id: string) {
            return id === RESOLVED_HYDRATE_ENTRY ? hydrateEntryModule(hasRoutes()) : undefined;
        },
    };
}
