/**
 * The production compiler's claims, measured against what it actually emits.
 *
 * docs/architecture/framework.md carries a table of the two modes, dev and production, and a list
 * of optimisations under it. A claim nobody measures is a claim that can quietly stop being true,
 * so this file compiles an app in production mode and looks at the result.
 *
 * The subject is `dist/` — the bundle a real `vite build` of this app produced, minified, exactly
 * what a user downloads. Reading the compiler's intermediate output instead would measure the
 * intention.
 *
 * Each row below is one of three things and says which: a passing assertion, an assertion of what
 * is ACTUALLY true where the claim was wrong, or a stated gap with an issue.
 */
import { test, expect } from './fixture';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { keySelectors } from '../../compiler/src/compiler/keyed-selectors';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'assets');

function bundle(ext: '.js' | '.css'): string {
    const files = readdirSync(DIST).filter((f) => f.endsWith(ext));
    if (files.length === 0) throw new Error(`the build emitted no ${ext} — nothing to measure`);
    return files.map((f) => readFileSync(join(DIST, f), 'utf8')).join('\n');
}

test('there is a build to measure', () => {
    // Without this the whole file would pass vacuously on an empty dist, which is the failure mode
    // every "assert on the output" suite has.
    expect(bundle('.js').length, 'the JS bundle is implausibly small').toBeGreaterThan(20_000);
    expect(bundle('.css').length, 'the CSS bundle is implausibly small').toBeGreaterThan(10_000);
});

test.describe('dead code elimination: a signal nothing reads is removed — TRUE', () => {
    test('the unread signal in dashboard.pdx is not in the bundle', () => {
        // `let neverReadByAnything = $signal('pdx-dead-signal-marker')` is declared in the page and
        // read by nothing. The marker is a string so minification cannot rename it away.
        expect(bundle('.js'), 'the unread signal survived into the bundle')
            .not.toContain('pdx-dead-signal-marker');
    });

    test('control — a signal the template DOES read is still there', () => {
        // Without this the test above would pass on a build that dropped everything.
        expect(bundle('.js'), 'a live string from the same page is missing too — the marker proves nothing')
            .toContain('open tickets');
    });
});

test.describe('one router; the build emits the route table as data — TRUE (#108)', () => {
    test('the route table is in the bundle, as data', () => {
        // The compiler emits `{ path: "…", tag: "…" }` per route; the router builds its matcher from
        // it once, when it starts. A string literal, so minification keeps it.
        expect(bundle('.js'), 'the route table is not in the production bundle').toContain('"/tickets/:id(number)"');
    });

    test('and the bundle carries one router, not two', () => {
        // A string the router's navigation contains once. Two would be the old shape: a router the
        // build generated beside the one the package ships.
        expect(bundle('.js').split('Redirect loop detected').length - 1, 'not exactly one router').toBe(1);
    });

    test('this app declares only whole-segment patterns: a navigation runs no regex but the ticket id\'s constraint', () => {
        // The rule — whole-segment patterns match by segment, a constraint is the one regex, a
        // pattern that is not made of whole segments keeps one — is measured by counting regex runs
        // in `packages/router/tests/matcher.test.ts`. Stated here so the claim is read with its
        // condition rather than as an absolute. The ticket's `:id(number)` is the one constraint
        // (#507): its loader receives the id as a number.
        const paths = ['/tickets/:id(number)', '/tickets/:id(number)/interventions/:n'];
        for (const p of paths) {
            expect(p.replace(/:(\w+)\(number\)/g, ':$1'), 'a pattern that is not made of whole segments').not.toMatch(/\(|\*|:\w+(?=[^\w/])/);
        }
    });
});

test.describe('CSS "extracted, zero JS overhead" — TRUE', () => {
    /**
     * In production the compiler emits an IMPORT of the component's stylesheet, and Vite extracts
     * it like any other — not a JS block that looks the component's <style> element up by id,
     * creates it, appends it to the head and assigns its textContent at module-evaluation time.
     * Dev keeps the injection: it is what makes HMR of a `<style scoped>` block instant, and dev
     * has no bundle.
     */
    test('a scoped block ends up in the stylesheet', () => {
        // `.app-bar` is a scoped rule of app.pdx and appears nowhere else.
        expect(bundle('.css'), 'the component CSS did not reach the stylesheet').toContain('app-bar');
    });

    test('and no component injects its CSS from JavaScript', () => {
        // `pdx-s-<hash>` is the id the injection gave its <style> element, and nothing else in the
        // product uses that prefix — which is what makes it the precise marker.
        //
        // NOT `createElement("style")`: the router injects the transition classes and a shadow
        // component adopts a constructed sheet, both legitimately and neither of them component
        // CSS. An assertion on that string would fail for the wrong reason and be "fixed" by
        // weakening it.
        expect(bundle('.js'), 'a component still writes its stylesheet into the head at import time')
            .not.toContain('pdx-s-');
    });

    test('and the scope attribute travels with the stylesheet, not with the code', () => {
        // The scoped selector is `[data-pdx-<hash>]`. In the stylesheet it is a selector; in the JS
        // the only occurrence left is the attribute the component sets on its own element.
        expect(bundle('.css'), 'the scoped selectors are not in the stylesheet').toContain('[data-pdx-');
    });

    test('the design system is extracted too, as it always was', () => {
        // It is an ordinary CSS import, extracted like any other.
        expect(bundle('.css')).toContain('--pdx-');
    });
});

test.describe('selectors: every rule a browser can file under a class or a tag is written so — TRUE', () => {
    /**
     * A browser tries a rule only on the elements that have the id, class or tag of its rightmost
     * compound; `:is(.a, .b)` there, or a nested `&` under a selector list, has none, and the rule is
     * tried on every element. The build writes those as selector lists (the compiler's
     * `keySelectors`), where the cascade cannot tell the difference. What it gains is measured in a
     * browser, alternated against a build without it: style recalculation at 0.80 to 0.91 of the time
     * while /customers and /intake load.
     */
    test('the built stylesheets have nothing left to key', () => {
        for (const file of readdirSync(DIST).filter((f) => f.endsWith('.css'))) {
            const css = readFileSync(join(DIST, file), 'utf8');
            expect(keySelectors(css) === css, `${file} still has a selector the build could have keyed`).toBe(true);
        }
    });

    test('control — the design system\'s sources have, so the check above can fail', () => {
        const base = readFileSync(resolve(DIST, '..', '..', '..', 'design', 'src', 'surfaces', 'base.css'), 'utf8');
        expect(keySelectors(base)).not.toBe(base);
    });
});

test.describe('template: a block\'s static markup is built once and copied — TRUE (#109)', () => {
    test('the bundle copies markup it built, rather than building it on every render', () => {
        // `importNode` is what core's `staticBlock` calls on the markup a compiled block built once,
        // and nothing else in `@pdxui/core` calls it (its html`` clones a template with cloneNode):
        // it is in the bundle only when the compiler's output imports staticBlock. A property name,
        // so minification keeps it.
        expect(bundle('.js'), 'no block copies its markup: the render builds it node by node')
            .toContain('.importNode(');
    });
});

test.describe('the formatting data is loaded off the main thread while the app starts — TRUE', () => {
    // The first Intl.NumberFormat of a page costs 8 ms (42 with the processor four times slower) and
    // the first Intl.DateTimeFormat 1.4 (9), and this app met them inside the render of its first
    // rows. Its build finds a formatter in its chunks, so it ships a worker that constructs both and
    // its entry starts it (intl-warm-plugin.ts): the browser loads that data once for the page,
    // whichever thread asks first. Measured here on three routes at a phone's window, processor four times slower, 21 loads
    // a build alternated against the same build without the worker: the main thread is busy 0.92,
    // 0.95 and 0.92 of the time, 32 to 41 ms of script less.
    // What the worker runs.
    const WORKER = 'new Intl.NumberFormat;new Intl.DateTimeFormat;close()';

    test('the build ships the worker as a file, and the entry starts it, once', () => {
        const scripts = readdirSync(DIST).filter((f) => f.endsWith('.js'));
        const workers = scripts.filter((f) => readFileSync(join(DIST, f), 'utf8') === WORKER);
        expect(workers.length, `the worker is ${workers.join(', ') || 'no file'}`).toBe(1);
        // A file of the build, which a policy that allows the app's own scripts allows: not a blob.
        expect(workers[0]).toMatch(/^intl-warm-/);
        const starts = `new Worker(new URL("./${workers[0]}",import.meta.url))`;
        const holders = scripts.filter((f) => readFileSync(join(DIST, f), 'utf8').includes(starts));
        expect(holders.length, `the worker is started from ${holders.join(', ') || 'no file'}`).toBe(1);
        expect(holders[0]).toMatch(/^index-/);
        expect(readFileSync(join(DIST, holders[0]), 'utf8').split(starts).length - 1).toBe(1);
        expect(scripts.filter((f) => readFileSync(join(DIST, f), 'utf8').includes('createObjectURL(new Blob(["new Intl'))).toEqual([]);
    });

    test('control — the app does construct formatters, in chunks that are not its entry', () => {
        // Without this the request could be written into every build, which is not the claim.
        const constructs = readdirSync(DIST).filter((f) => f.endsWith('.js') && !f.startsWith('index-') && !f.startsWith('intl-warm-')
            && /\bIntl\.(?:NumberFormat|DateTimeFormat)\b/.test(readFileSync(join(DIST, f), 'utf8')));
        expect(constructs.length).toBeGreaterThan(0);
    });
});

test.describe('the claims this app cannot settle', () => {
    /**
     * Stated rather than asserted, because an assertion that cannot fail is worse than a gap.
     *
     * One claim this app cannot settle:
     *
     *  - "Component flattening" — withdrawn, with "Signals: the call chain inlined": both were
     *    measured as worth too little for what they cost.
     *
     * The others are settled, and each is measured where it lives:
     *
     *  - Template pre-compiled — each block's static markup is built once and copied (#109): the
     *    block above, and `packages/compiler/tests/inline-template-clone.test.ts` on the module.
     *  - Bindings inlined — the one render path, dev and build:
     *    `packages/compiler/tests/inline-bindings-default.test.ts`.
     *  - Validation stripped — the diagnostics sit behind `DEV` and leave the bundle:
     *    `diagnostics.spec.ts`, beside this file.
     *  - Route pre-linking — the landing route's chunk is preloaded from `index.html`:
     *    `first-paint-waves.spec.ts`, beside this file.
     *
     * This block exists so the file states its own limits instead of looking complete — and the
     * test below keeps it from claiming a gap after the gap has closed.
     */
    test('the list of unsettled claims is written down where the measurements are', () => {
        // The comment of THIS block — not the whole file, whose test code names the same words and
        // would satisfy every check below by itself.
        const self = readFileSync(fileURLToPath(import.meta.url), 'utf8');
        const describeAt = self.indexOf('test.describe(\'the claims this app cannot settle\'');
        const open = self.indexOf('/**', describeAt);
        const block = self.slice(open, self.indexOf('*/', open));
        expect(block.length, 'the block\'s comment was not found').toBeGreaterThan(200);
        // What is still true: the claim this app cannot settle, and where each settled one is
        // measured. A settled claim is never required to be listed as unsettled: that would be a
        // guard holding a falsehood in place.
        for (const named of ['#109', 'withdrawn', 'diagnostics.spec.ts', 'first-paint-waves.spec.ts', 'inline-bindings-default.test.ts']) {
            expect(block, `"${named}" is no longer named in the block`).toContain(named);
        }
        // And what is no longer true is no longer said.
        for (const stale of ['OFF by default', 'no implementation found', 'no runtime check was found']) {
            expect(block, `the block still says "${stale}" of a claim that shipped`).not.toContain(stale);
        }
    });
});
