/**
 * The site is generated: `pdx build --ssg` writes a page for every route, which the app takes over.
 *
 * Before, every address was served the same index.html: the home page's preloads, the title
 * "PDX UI" and the canonical https://pdxui.com/ on every page, and a body that only the script
 * filled. A search engine read the same page under every address.
 *
 * Node-side, the files themselves: each docs, component and design page holds its own content, title
 * and canonical. In the browser: a page holds its content with no script at all, and the app takes it
 * over and moves on from it.
 */
import { test, expect, hydrated } from './fixture';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const page = (path: string) => readFileSync(join(dist, path.replace(/^\//, ''), 'index.html'), 'utf8');
/** The first `## ` heading of a docs page's markdown: text its generated page must hold. */
const firstHeading = (slug: string) =>
    readFileSync(fileURLToPath(new URL(`../content/docs/${slug}.md`, import.meta.url)), 'utf8').match(/^## (.+)$/m)![1].replace(/`/g, '');

test('the landing page counts UI tags from the manifest without loading the catalogue', () => {
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../../ui/custom-elements.json', import.meta.url)), 'utf8'));
    const count = manifest.modules.flatMap((m: { declarations: { tagName: string }[] }) => m.declarations).length;
    expect(count).toBeGreaterThanOrEqual(150);
    const html = page('/');
    expect(html.slice(html.indexOf('<body'))).toContain(`${count} UI components`);
    for (const meta of ['name="description"', 'property="og:description"']) {
        const description = html.split('<meta ' + meta + ' content="')[1]?.split('"')[0];
        expect(description, meta).toContain(`${count} UI components`);
    }
});

test('every component link in llms.txt has its own static page and canonical address', () => {
    const index = readFileSync(join(dist, 'llms.txt'), 'utf8');
    const paths = Array.from(index.matchAll(/^- \[pdx-[\w-]+\]\((\/components\/[\w-]+)\)/gm), match => match[1]);
    expect(paths).toEqual(expect.arrayContaining(['/components/pdx-button', '/components/pdx-link', '/components/pdx-router-outlet']));
    const missing = paths.filter(path => !existsSync(join(dist, path, 'index.html')));
    expect(missing).toEqual([]);
    for (const path of paths) {
        expect(page(path).includes(`<link rel="canonical" href="https://pdxui.com${path}"`), path).toBe(true);
    }
});

test('a page is written for every doc, component and design topic', () => {
    const docs = readdirSync(fileURLToPath(new URL('../content/docs/', import.meta.url))).filter((f) => f.endsWith('.md'));
    expect(docs.length, 'no docs found: the folder this test reads has moved').toBeGreaterThan(10);
    const missing = docs.map((f) => `docs/${f.slice(0, -3)}`).filter((p) => !existsSync(join(dist, p, 'index.html')));
    expect(missing, 'docs with no page of their own').toEqual([]);
    for (const p of ['components/pdx-button', 'components/pdx-data-grid', 'design/buttons', 'playground', 'integrations', 'search']) {
        expect(existsSync(join(dist, p, 'index.html')), `${p} has no page`).toBe(true);
    }
});

test('every service example link has one target before hydration, including deferred examples', () => {
    const topics = readdirSync(join(dist, 'infra'), { withFileTypes: true }).filter(entry => entry.isDirectory());
    expect(topics.length).toBeGreaterThan(0);
    for (const { name } of topics) {
        const html = page('/infra/' + name);
        const links = Array.from(html.matchAll(/href="#(sec-[\w-]+)"/g), match => match[1]);
        expect(links.length, name).toBeGreaterThan(0);
        for (const id of links) expect(html.split(`id="${id}"`).length - 1, name + '#' + id).toBe(1);
    }
});

test('a docs page holds its doc, its title and its own address', () => {
    const html = page('/docs/router');
    expect(html, 'the doc is not in its page').toContain(firstHeading('router'));
    expect(html).toContain('<title>Router — Docs — PDX</title>');
    expect(html.match(/<link rel="canonical" href="([^"]*)"/g)).toEqual(['<link rel="canonical" href="https://pdxui.com/docs/router"']);
    expect(html.match(/<meta property="og:url" content="([^"]*)"/g)).toEqual(['<meta property="og:url" content="https://pdxui.com/docs/router"']);
    // Its own chunks are announced, not the home page's.
    expect(html, 'the home page is preloaded on a docs page').not.toMatch(/rel="modulepreload"[^>]*landing-/);
    expect(html, 'a generated page shows no splash').not.toContain('id="pdx-splash"');
});

test('a component page holds its header and API, and a design page its topic', () => {
    const button = page('/components/pdx-button');
    expect(button).toContain('<title>Button — Components — PDX</title>');
    expect(button).toMatch(/<h1 class="cmp-title[^"]*">(<!--pdx-->)?Button/);
    expect(button, 'the API section is not in the page').toContain('id="api"');
    // The first tab's gallery is generated with the page, and the app takes it over (#1594).
    expect(button, 'the gallery is not in the generated page').toMatch(/<app-comp-button\b[^>]*data-pdx-ssr/);
    const buttons = page('/design/buttons');
    expect(buttons).toContain('<title>Buttons — Design — PDX</title>');
    expect(buttons, 'the topic is not in the page').toMatch(/<app-design-buttons\b/);
});

test.describe('with no script', () => {
    test.use({ javaScriptEnabled: false });

    test('a docs page and a component page show their content', async ({ page: tab }) => {
        await tab.goto('/docs/router');
        await expect(tab.locator('.doc-body h2', { hasText: firstHeading('router') })).toBeVisible();
        await expect(tab.locator('.doc-toc a').first()).toBeVisible();
        await tab.goto('/components/pdx-button');
        await expect(tab.locator('.cmp-title')).toHaveText('Button');
        await expect(tab.locator('#api h2')).toBeVisible();
    });
});

test('a component page mounts its gallery once the app has taken the page over', async ({ page: tab }) => {
    await tab.goto('/components/pdx-button');
    await expect(tab.locator('app-comp-button section').first()).toBeVisible();
    await expect(tab.locator('.cmp-toc-link').first()).toBeVisible();
});

test('a hydrated gallery keeps none of the server\'s slot markers', async ({ page: tab }) => {
    // A slot given static text only — `<pdx-button>Open Dialog</pdx-button>` — left its
    // `<!--pdx-slot-->` comments in the page: 60 of them on this one (#1625).
    await tab.goto('/components/pdx-dialog', { waitUntil: 'domcontentloaded' });
    await tab.locator('.cmp-gallery section').first().waitFor();
    await hydrated(tab);
    const left = await tab.locator('.cmp-gallery').evaluate((root) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
        let count = 0;
        for (let c = walker.nextNode(); c; c = walker.nextNode()) if (/^\/?pdx-slot/.test((c as Comment).data)) count++;
        return count;
    });
    expect(left, 'pdx-slot markers left in the hydrated gallery').toBe(0);
});

test('the app takes a generated page over, with no error, and moves on from it', async ({ page: tab }) => {
    const errors: string[] = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    tab.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await tab.goto('/docs/router');
    const heading = tab.locator('.doc-body h2', { hasText: firstHeading('router') });
    await expect(heading).toBeVisible();
    // Taken over, not rendered again: the heading the server wrote is the one still on the page.
    await heading.evaluate((h) => { (h as HTMLElement).dataset.fromServer = '1'; });
    await tab.waitForFunction(() => !document.body.hasAttribute('aria-busy'));
    await expect(tab.locator('.doc-body h2[data-from-server="1"]')).toHaveCount(1);
    // And it navigates: another doc replaces this one.
    await tab.locator('.doc-nav a', { hasText: 'Reactivity (API)' }).click();
    await expect(tab).toHaveURL(/\/docs\/reactivity$/);
    await expect(tab.locator('.doc-body h2', { hasText: firstHeading('router') })).toHaveCount(0);
    await expect(tab).toHaveTitle(/ — Docs — PDX$/);
    await expect(tab.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://pdxui.com/docs/reactivity');
    expect(errors).toEqual([]);
});
