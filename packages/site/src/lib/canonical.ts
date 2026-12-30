// Each page's canonical address and og:url, from the path it is at.
//
// index.html cannot carry them: one file is every page, and its `https://pdxui.com/` told a search
// engine that every page was the home page. The shell sets them instead (app.pdx):
//   - on the server, as the page head `pdx build --ssg` writes (useHead collects it there);
//   - in the browser, on the tags the generated page already holds, or new ones, each time the path
//     changes, so a page reached by a link names itself too.

import { effect, useHead } from '@pdxui/core';

export const SITE = 'https://pdxui.com';

/** The absolute address of a path on the site: no query, no trailing slash but the root's. */
export function canonicalUrl(path: string): string {
    const clean = path.split(/[?#]/)[0].replace(/\/+$/, '');
    return SITE + (clean === '/docs/getting-started' ? '/docs' : clean || '/');
}

/** Routes read their own data so descriptions stay in the page chunk. */
export function describePage(read: () => string): void {
    const tags = (content: string) => [
        { name: 'description', content },
        { property: 'og:description', content },
        { name: 'twitter:description', content },
    ];
    if (typeof window === 'undefined') {
        useHead({ meta: tags(read()) });
        return;
    }
    effect(() => {
        for (const tag of tags(read())) {
            const key = tag.property ? 'property' : 'name';
            const name = tag.property ?? tag.name!;
            const el = headTag('meta[' + key + '="' + name + '"]', () => {
                const meta = document.createElement('meta');
                meta.setAttribute(key, name);
                return meta;
            });
            el.setAttribute('content', tag.content);
        }
    });
}

/** Keep the page's canonical link and og:url on `path()`. */
export function installCanonical(path: () => string): void {
    if (typeof window === 'undefined') {
        const href = canonicalUrl(path());
        useHead({ link: [{ rel: 'canonical', href }], meta: [{ property: 'og:url', content: href }] });
        return;
    }
    effect(() => {
        const href = canonicalUrl(path());
        headTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })).setAttribute('href', href);
        headTag('meta[property="og:url"]', () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:url');
            return m;
        }).setAttribute('content', href);
    });
}

/** The head's element `selector` names, made with `make` and added when there is none. */
function headTag(selector: string, make: () => Element): Element {
    const found = document.head.querySelector(selector);
    if (found) return found;
    const el = make();
    document.head.appendChild(el);
    return el;
}
