/**
 * The site's entry chunk stays under a stated budget.
 *
 * Two imports can bloat it: the compiler (which parses with TypeScript, ~9.3 MB of `typescript.js`)
 * pulled in eagerly by the playground route, on every page of the site — the entry is then 5.4 MB,
 * 1.4 MB gzip; and every docs page's pre-rendered HTML (848 kB, `api.md` alone 605 kB), imported
 * eagerly by the docs and search routes.
 *
 * The budget is on the gzipped size, which is what a first visit downloads. It runs on the dist the
 * suite's web server just built. Node-side: no browser.
 */
import { test, expect } from './fixture';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

/**
 * gzip kB the entry chunk may weigh. First measured at 782 kB, 182.5 kB gzip — the runtime, the
 * router and its route table, the shell, and then the UI manifest (custom-elements.json, read by the
 * component pages). No route: each is its own chunk (#303; with the
 * routes imported eagerly it was 1008 kB, 240 kB gzip). The budget leaves ~25% for growth and is
 * still well below either regression it guards: the routes back in the entry are ~58 kB gzip more,
 * TypeScript ~900 kB.
 *
 * 228 → 232 with pdx-scheduler (#1020, owner's decision): main stood at ~227.7, and the entry grew
 * with every component through the manifest alone.
 *
 * 232 → 152 with #1067: the two components that read the manifest are no longer registered by the
 * entry, and the manifest (533.6 kB, 92.3 kB gzip) is a chunk the component pages load. Measured at
 * 357.5 kB, 121.25 kB gzip; the budget keeps the same ~25% for growth.
 *
 * 152 → 62 when the playground's preview became a build of its own (playground-frame.ts). Its
 * `import * as core` kept every export of core, and Rollup put them in the entry, which reaches
 * core's index through every page: 366 kB, 124.5 kB gzip, nearly all of it core the pages never call
 * (forms, data sources, xlsx, the calendar engine, the debug inspector). Measured after at 145.6 kB,
 * 49.5 kB gzip; the budget keeps ~25% for growth.
 *
 * 62 → 84 when the site became generated (`pdx build --ssg`, `pdx({ hydrate: true })`): the entry
 * carries the hydration, which takes over each page. Measured at 198.4 kB, 67.15 kB gzip; the budget
 * keeps the same ~25%. Most of the 17.6 kB is the adoption of every kind of block, a virtual list
 * and @defer among them, whether the site uses it or not: #1595, which brings this back down.
 *
 * 84 → 77 with #1595: each module compiled to hydrate registers the adoption of the blocks it uses,
 * and the entry installs none (`installCompiledHydration()`). Measured at 183.1 kB, 61.55 kB gzip,
 * and no virtual list's code in it; the budget keeps the same ~25%.
 *
 * 77 → 78 with pdx-image-editor (#1713): measured at 228.7 kB, 77.06 kB gzip (77.04 in CI). What the
 * component adds to the entry is names only: Vite's preload map lists its chunk, its stylesheet and
 * its four new icons. Its page, its summary and its code are not in the entry. The ~1 kB above the
 * measure is CI's margin, not room for growth.
 *
 * 78 → 79 with #1957's slotted blocks: measured at 78.04 kB gzip in CI. The site compiles to hydrate,
 * where no block is wrapped; what reaches the entry is the projection's seam in core's slots and part
 * nodes, on an entry that had grown to the edge of its budget. The ~1 kB above the
 * measure is CI's margin, as before.
 *
 * 79 → 80 with the lighter row build: measured at 79.13 kB gzip in CI. Core builds a list row with
 * less work for each binding and replaces a list in bulk whatever its size, which costs about
 * 0.13 kB on a page with a list; the entry had already grown to the edge of its budget. The ~1 kB
 * above the measure is CI's margin, as before.
 */
const ENTRY_BUDGET_KB = 80;

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

test('the scheduler stylesheet belongs to its generated page and stays off the landing page', () => {
    const home = readFileSync(join(dist, 'index.html'), 'utf8');
    const page = readFileSync(join(dist, 'components/pdx-scheduler/index.html'), 'utf8');
    const sheets = Array.from(home.matchAll(/<link rel="stylesheet"[^>]+href="\/?(assets\/[^"]+\.css)"/g), match => match[1]);
    expect(sheets.length).toBeGreaterThan(0);
    // Common CSS is 41.7 KiB gzip, down from 105.6 KiB with all component styles.
    const bytes = sheets.reduce((sum, file) => sum + gzipSync(readFileSync(join(dist, file))).length, 0);
    expect(bytes).toBeLessThan(46 * 1024);
    const scheduler = /(?:\bpdx-scheduler(?=[\s[.#:>+~,{)])|\.pdx-sch-)/;
    expect(scheduler.test(':is(pdx-scheduler)')).toBe(true);
    expect(Array.from(page.matchAll(/<style data-pdx-route-css="[^"]+">([\s\S]*?)<\/style>/g))
        .some(match => scheduler.test(match[1])), 'initial style before hydration').toBe(true);
    for (const sheet of sheets) {
        expect(scheduler.test(readFileSync(join(dist, sheet), 'utf8')), sheet).toBe(false);
    }
});

test('shared styles travel with the gallery that first needs them', async ({ page }) => {
    for (const tag of ['input', 'tag-input']) {
        await page.goto('/components/pdx-' + tag, { waitUntil: 'networkidle' });
        const warning = page.locator('.cmp-gallery .pdx-field-warning').first();
        const success = page.locator('.cmp-gallery .pdx-field-success').first();
        await expect(warning).toBeVisible();
        await expect(warning).toHaveCSS('font-size', await success.evaluate(el => getComputedStyle(el).fontSize));
        expect(await warning.evaluate(el => getComputedStyle(el).color !== getComputedStyle(el.parentElement!).color)).toBe(true);
    }
    await page.goto('/components/pdx-list', { waitUntil: 'networkidle' });
    const empty = page.locator('app-demo-comp-list-empty pdx-list .pdx-empty-state-icon');
    await expect(empty).toBeVisible();
    await expect(empty).toHaveCSS('opacity', '0.5');
});

test('the entry chunk is under the budget', () => {
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const src = html.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)?.[1];
    expect(src, 'no module entry script in dist/index.html').toBeTruthy();
    const bytes = readFileSync(join(dist, src!));
    const gzipKb = gzipSync(bytes).length / 1024;
    expect(gzipKb, `${src}: ${(bytes.length / 1024).toFixed(0)} kB, ${gzipKb.toFixed(0)} kB gzip`).toBeLessThanOrEqual(ENTRY_BUDGET_KB);
});

/**
 * kB a docs page's chunk may weigh: Vite's own warning threshold. A page loads only when it is
 * opened, but it is one download to read one section of it. The API reference was one page, 636 kB
 * to look up one export; it is one page per module now (scripts/gen-api.mjs, MODULE_PAGES).
 */
const DOC_CHUNK_KB = 500;

test('no docs page is a chunk over the budget', () => {
    const docs = readdirSync(fileURLToPath(new URL('../content/docs/', import.meta.url)))
        .filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
    const chunks = readdirSync(join(dist, 'assets')).filter(f => f.endsWith('.js'));
    const sizes: string[] = [];
    let found = 0;
    for (const slug of docs) {
        // Vite names a doc's chunk after its file: `api-reactivity-<hash>.js`.
        const chunk = chunks.find(f => new RegExp(`^${slug}-[\\w-]{8}\\.js$`).test(f));
        if (!chunk) continue;
        found++;
        const kb = statSync(join(dist, 'assets', chunk)).size / 1024;
        if (kb > DOC_CHUNK_KB) sizes.push(`${chunk}: ${kb.toFixed(0)} kB`);
    }
    expect(found, 'no docs chunk found: the naming this test reads has changed').toBeGreaterThan(10);
    expect(sizes, 'docs chunks over the budget').toEqual([]);
});

test('no route is in the entry chunk — the route table loads each one', () => {
    // A route in the entry is a component registered there: `component("app-docs", { … })`, which
    // minifies to `("app-docs",{props:` or `{setup:`. The route TABLE names every route too, as
    // `tag:"app-docs"`, and that is meant to be in the entry: it is how the router knows a route
    // it has not loaded. An eager `import.meta.glob` of the routes in index.html put all eight in
    // the entry, the lazy `import()`s of the table bought nothing, and Vite said so in a warning.
    const routes = readdirSync(fileURLToPath(new URL('../src/routes/', import.meta.url)))
        .filter(f => f.endsWith('.pdx')).map(f => `app-${f.replace(/\.pdx$/, '')}`);
    expect(routes.length, 'no routes found: the folder this test reads has moved').toBeGreaterThan(5);
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const src = html.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)![1];
    const code = readFileSync(join(dist, src), 'utf8');
    const inEntry = routes.filter(tag => new RegExp(`\\(["']${tag}["'],\\{(props|setup|render|styles)\\b`).test(code));
    expect(inEntry, 'routes registered in the entry chunk').toEqual([]);
    // Control: the table is there, naming them — so the assertion above is not passing on an entry
    // that lost the router altogether.
    expect(routes.filter(tag => !code.includes(`tag:"${tag}"`)), 'routes the entry\'s route table does not name').toEqual([]);
});

test('the UI manifest is not in the entry chunk — the pages that read it load it (#1067)', () => {
    // A component's description is in the manifest and nowhere else the site ships: in the entry, it
    // is the whole manifest in the entry, and every component grows the first download. The nav needs
    // only names and categories.
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../../ui/custom-elements.json', import.meta.url)), 'utf8')) as
        { modules: { declarations: { tagName?: string; description?: string }[] }[] };
    // The first 60 characters of a long description: JSON escapes nothing in them (no quote, no newline).
    const marks = manifest.modules.map((m) => m.declarations[0]?.description ?? '')
        .filter((d) => d.length > 120).map((d) => d.slice(0, 60)).filter((d) => !/["\\\n]/.test(d));
    expect(marks.length, 'no long descriptions found: the manifest this test reads has changed').toBeGreaterThan(20);
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const src = html.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)![1];
    const entry = readFileSync(join(dist, src), 'utf8');
    expect(marks.filter((d) => entry.includes(d)).length, 'component descriptions in the entry chunk').toBe(0);
    // Control: the manifest is shipped, in a chunk of its own the component pages load.
    const shipped = readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.js'))
        .some((f) => readFileSync(join(dist, 'assets', f), 'utf8').includes(marks[0]));
    expect(shipped, 'the manifest is in no chunk at all').toBe(true);
});

test('core the pages never call is not in the entry chunk — the playground\'s frame carries it', () => {
    // A namespace import of core anywhere in the site's build keeps all of core, and Rollup puts it in
    // the entry, since the pages reach core's index. The playground's preview needs that namespace, so
    // it is a build of its own. Core's xlsx writer is the probe: no page of the site calls it.
    const MARK = 'xl/worksheets/sheet1.xml';
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const src = html.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)![1];
    expect(readFileSync(join(dist, src), 'utf8').includes(MARK), 'core\'s xlsx writer is in the entry chunk').toBe(false);
    // Control: the frame is built, and carries it.
    const frame = readFileSync(join(dist, 'playground-frame', 'index.html'), 'utf8');
    const frameSrc = frame.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)?.[1];
    expect(frameSrc, 'no module entry script in dist/playground-frame/index.html').toBeTruthy();
    expect(readFileSync(join(dist, frameSrc!), 'utf8').includes(MARK), 'the frame does not carry core\'s namespace').toBe(true);
});

test('the initial playground preview leaves the editor compiler and unused component styles on demand', () => {
    const frame = readFileSync(join(dist, 'playground-frame', 'index.html'), 'utf8');
    const entries = Array.from(frame.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/g), match => match[1]);
    for (const ext of ['js', 'css']) {
        const assets = entries.filter(path => path.endsWith('.' + ext));
        expect(assets.length).toBeGreaterThan(0);
        const size = assets.reduce((n, path) => n + gzipSync(readFileSync(join(dist, path))).length, 0);
        // 149 KiB JS and 37 KiB CSS with the precompiled example, formerly 1,758 and 171.
        expect(size, ext + ' gzip bytes').toBeLessThan((ext === 'js' ? 160 : 42) * 1024);
    }
});

test('the compiler and TypeScript are not in the entry chunk', () => {
    // The playground loads its browser compiler on edit. No other page needs it.
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const src = html.match(/<script[^>]+type="module"[^>]+src="\/?([^"]+\.js)"/)![1];
    const code = readFileSync(join(dist, src), 'utf8');
    // Strings only TypeScript's own source carries, and one only the PDX compiler's codegen does: the
    // error a misplaced `@snippet` raises (it was the hoisted scoped slot's `__pdxSlot_`, gone with #492).
    expect(code.includes('ts.ScriptTarget') || code.includes('createSourceFile'), 'TypeScript is in the entry chunk').toBe(false);
    expect(code.includes('it fills a slot of the component it is written in'), 'the PDX compiler is in the entry chunk').toBe(false);
});
