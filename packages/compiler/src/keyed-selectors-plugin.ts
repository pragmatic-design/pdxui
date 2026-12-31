// The stylesheets of an app, with selectors a browser can file under a key (compiler/keyed-selectors.ts).
//
// Where it runs:
//   - in a build, on every stylesheet as it is emitted: after its `@import` chain is inlined and it is
//     minified, so the design system's rules, the components' and the app's own all go through;
//   - on a dev server, on a stylesheet a module imports, before Vite reads it. One that another
//     stylesheet `@import`s is inlined by Vite after this and stays as written.
// What a page computes for an element is the same either way: the rewrite is only made where the
// cascade cannot tell the difference, so dev and a build render alike and differ in how many rules the
// browser has to try.

import type { Plugin } from 'vite';
import { keySelectors } from './compiler/keyed-selectors';

/**
 * A stylesheet module as its author wrote it: not one asked for as a URL or as raw text, and not a
 * CSS Module, whose `:global()` and `:local()` are not selectors yet when this runs. A CSS Module's
 * stylesheet goes through in the build, once Vite has written its class names.
 */
function isStylesheetModule(id: string): boolean {
    const [path, query = ''] = id.split('?');
    return path.endsWith('.css') && !path.endsWith('.module.css') && !/(?:^|&)(?:raw|url)(?:&|=|$)/.test(query);
}

/** The emitted file's text, when it is a stylesheet. */
function stylesheetOf(file: { type: string; fileName: string; source?: string | Uint8Array }): string | null {
    if (file.type !== 'asset' || !file.fileName.endsWith('.css') || file.source === undefined) return null;
    return typeof file.source === 'string' ? file.source : new TextDecoder().decode(file.source);
}

export function keyedSelectorsPlugin(): Plugin {
    return {
        name: 'pragmatic-pdx-keyed-selectors',
        enforce: 'pre',
        transform(code, id) {
            if (!isStylesheetModule(id)) return null;
            const keyed = keySelectors(code);
            return keyed === code ? null : { code: keyed, map: null };
        },
        generateBundle: {
            // After Vite has emitted and minified the stylesheets.
            order: 'post',
            handler(_options, bundle) {
                for (const file of Object.values(bundle)) {
                    const css = stylesheetOf(file);
                    if (css === null) continue;
                    const keyed = keySelectors(css);
                    if (keyed !== css) (file as { source: string | Uint8Array }).source = keyed;
                }
            },
        },
    };
}
