// The preload of the route a visitor actually lands on (#1975).
//
// `index.html` names the files of the routes in `preloadRoutes` (`/` by default), so a cold load of
// those starts its route's chunk beside the entry. Any other address — a deep link, a bookmark, a
// reload on `/tickets` — learns its files only once the entry has run and the router has matched:
// one more round trip, and on HTTP/1.1 a queue of requests that started late. Measured on the
// showcase on slow 4G with the HTML swapped in flight: `/tickets` −160 ms over HTTP/1.1 and −60 over
// HTTP/2, `/customers` −196 and −76, with the shell left out of the probe.
//
// The HTML is the same file for every address, so the choice is made in the page: a small inline
// script, before the entry, reads `location.pathname`, matches it the way the router will, and
// writes the `modulepreload` and style `preload` links for that route. The table it reads is built
// here from the route table and the bundle: each route's chunk and static imports, with those of the
// routes it renders inside, minus what the head already names.
//
// A site whose CSP forbids inline scripts refuses it and loads as before; `scriptHash` is the value
// its `script-src` takes to allow it.

import { createHash } from 'crypto';
import { routePreloadFiles, type BundleChunk, type ScannedRoute } from './plugin-utils';

/** One segment of a pattern: a literal, or a param with its constraint as a regex source (or none). */
type Segment = string | [constraint: string | 0];

/** A dynamic pattern: its segments, whether a trailing `*` takes the rest, and its file indexes. */
type DynamicEntry = [segments: Segment[], rest: 0 | 1, files: number[]];

/**
 * The inline script for these routes, or `''` when no route adds a file to what the head names.
 * `named` are the files the head already preloads or loads (the landing routes', the entry's).
 */
export function landingPreloadScript(
    bundle: Record<string, BundleChunk>,
    routes: ScannedRoute[],
    named: Set<string>,
    base: string,
): string {
    const files: string[] = [];
    const indexOf = (f: string): number => {
        const at = files.indexOf(f);
        return at >= 0 ? at : files.push(f) - 1;
    };
    // The router's table: statics by path, first declaration winning; dynamics in declared order.
    const statics: Record<string, number[]> = {};
    const dynamics: DynamicEntry[] = [];
    for (const route of routes) {
        if (route.redirect || !route.file) continue;
        const chain = [...routes.filter((r) => r.hasOutlet && !r.redirect && isSegmentPrefix(r.path, route.path))
            .sort((a, b) => a.path.length - b.path.length).map((r) => r.path), route.path];
        const own = routePreloadFiles(bundle, routes, chain).filter((f) => !named.has(f)).map(indexOf);
        const dynamic = route.path.includes(':') || route.path.includes('*');
        if (!dynamic) {
            if (!(route.path in statics)) statics[route.path] = own;
            continue;
        }
        const pattern = wholeSegments(route.path);
        // A pattern that is not made of whole segments keeps today's behaviour: no preload.
        if (pattern) dynamics.push([pattern.segments, pattern.rest ? 1 : 0, own]);
    }
    if (![...Object.values(statics), ...dynamics.map((d) => d[2])].some((f) => f.length > 0)) return '';

    const prefix = base.endsWith('/') ? base : `${base}/`;
    // Written for size: it is in every page's HTML. `m` matches one dynamic entry against the path's
    // segments as the router's `matchSegments` does — a param takes one non-empty segment and its
    // constraint tests the segment as written; a trailing `*` takes at least one more.
    return `(function(){var f=${JSON.stringify(files)},s=${JSON.stringify(statics)},d=${JSON.stringify(dynamics)},`
        + `p=location.pathname;if(p.length>1&&p.slice(-1)=='/')p=p.slice(0,-1);var h=s[p];`
        + `if(!h){var g=p=='/'?[]:p.slice(1).split('/');for(var i=0;i<d.length&&!h;i++){var e=d[i],n=e[0].length,ok=e[1]?g.length>n:g.length==n;`
        + `for(var j=0;ok&&j<n;j++){var t=e[0][j];ok=typeof t=='string'?g[j]==t:g[j]!=''&&(!t[0]||new RegExp('^(?:'+t[0]+')$').test(g[j]))}if(ok)h=e[2]}}`
        + `if(h)for(var k=0;k<h.length;k++){var l=document.createElement('link'),u=f[h[k]];`
        + `if(/\\.css$/.test(u)){l.rel='preload';l.as='style'}else l.rel='modulepreload';`
        + `l.crossOrigin='';l.href=${JSON.stringify(prefix)}+u;document.head.appendChild(l)}})()`;
}

/** The `script-src` source that allows this inline script under a CSP. */
export function scriptHash(script: string): string {
    return `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
}

/** Is `parent` a SEGMENT prefix of `child`, as the router reads a chain? `/` is nobody's parent. */
function isSegmentPrefix(parent: string, child: string): boolean {
    if (parent === child || parent === '/') return false;
    const p = parent.endsWith('/') ? parent.slice(0, -1) : parent;
    return child.startsWith(`${p}/`);
}

/**
 * A pattern as the router's segment matcher reads it, or null when it is not made of whole segments
 * (`/files/:name.:ext`, a `*` before the end, a constraint holding a `/`), which the router matches
 * with a regex instead.
 */
function wholeSegments(path: string): { segments: Segment[]; rest: boolean } | null {
    const parts = path === '/' ? [] : path.replace(/^\//, '').split('/');
    // A constraint holding a `/` was split across segments: the router reads that one with a regex.
    if (parts.some((p) => p.includes('(') !== p.includes(')'))) return null;
    const segments: Segment[] = [];
    let rest = false;
    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part === '*' && i === parts.length - 1) { rest = true; continue; }
        // Match: `:name` or `:name(constraint)`, the whole segment, the constraint ending at the first `)`.
        // Groups: [1]=the constraint
        const param = /^:[A-Za-z0-9_]+(?:\(([^)]+)\))?$/.exec(part);
        if (param) { segments.push([constraintSource(param[1] ?? '')]); continue; }
        if (part.includes(':') || part.includes('*')) return null;
        segments.push(part);
    }
    return { segments, rest };
}

/** The router's four named constraints (`router/src/matcher.ts`), or the developer's own regex. */
function constraintSource(constraint: string): string | 0 {
    return constraint === '' || constraint === 'string' ? 0
        : constraint === 'number' ? '[0-9]+'
        : constraint === 'uuid' ? '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
        : constraint === 'slug' ? '[a-z0-9]+(?:-[a-z0-9]+)*'
        : constraint;
}
