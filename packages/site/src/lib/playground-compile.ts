// In-browser PDX compile for the playground.
// compileSFC is a pure string→string transform (no Node deps) → it runs in the browser.
// The generated module imports from '@pdxui/core'; we rewrite that import to inject the
// already-loaded core namespace, strip other imports/exports, and run the body via new Function.
// Each build uses a fresh tag (the compiler derives it from a unique filename) so re-defining a
// custom element never throws while the user types.

import * as core from '@pdxui/core';

export const loadCompiler = () => import('./playground-codegen');

let seq = 0;

// The caller drops superseded edits before running their code.
export async function compilePdx(src: string) {
    const { generate } = await loadCompiler();
    let code = generate(src, `pg-${++seq}.pdx`);

    // Match: the tag the module defines, `defineComponent('pg-1'` (#1246). Groups: [1]=the tag
    const m = code.match(/\bdefineComponent\(\s*['"]([a-z][a-z0-9-]*)['"]/);
    if (!m) throw new Error('No component found. The playground compiles a single component (template + script setup).');
    const tag = m[1];

    code = code
        .replace(/import\s*\{([^}]*)\}\s*from\s*['"]@pdxui\/core['"];?/g, 'const {$1} = __core;')
        .replace(/^\s*import\s+.*$/gm, '')                 // drop any other imports
        .replace(/^\s*export\s+default\s+/gm, 'void ')      // neutralize default export
        .replace(/^\s*export\s+\{[^}]*\};?\s*$/gm, '')      // drop named re-exports
        .replace(/^\s*export\s+/gm, '');                    // export const/function → local

    // ── INVARIANT: `src` comes from the textarea and from nowhere else. ──────────────────────────
    //
    // This runs user code with `new Function`, on the site's own origin, with no sandbox. That is
    // fine while the only person who can supply the source is the person reading the screen: they
    // are running their own code, which is the entire point of a playground.
    //
    // It stops being fine the moment the source can come from somewhere else. The obvious feature to
    // add here is "share this snippet" via the URL — every playground has one — and reading the
    // snippet from location.hash, localStorage, a postMessage or a fetch turns this line into a
    // same-origin XSS that is triggered by sending someone a link to the site.
    //
    // If sharing is wanted, the fix is NOT to sanitise the snippet; there is no sanitiser for
    // arbitrary JavaScript. Execute it on a SEPARATE ORIGIN — an iframe served from a different
    // host, the way CodePen and JSFiddle do — so that what the snippet can reach is not this site.
    //
    // packages/core/tests/playground-invariant.test.ts fails if this file or playground.pdx starts
    // reading any of those channels. Deleting that test is deleting the only thing that says so.

    // eslint-disable-next-line no-new-func
    const register = new Function('__core', code);
    return { tag, register: () => register(core) };
}
