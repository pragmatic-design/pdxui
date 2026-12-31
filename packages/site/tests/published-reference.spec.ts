import { test, expect, hydrated } from './fixture';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const site = fileURLToPath(new URL('../', import.meta.url));
const docs = join(site, 'content/docs');
interface Component {
    tagName: string;
    events?: { name: string; detail?: string }[];
    members?: { kind: string; name: string; parameters?: { name: string; optional?: boolean; type?: { text: string } }[] }[];
}
const components: Component[] = ['ui', 'router'].flatMap(pkg => JSON.parse(readFileSync(join(site, '..', pkg, 'custom-elements.json'), 'utf8')).modules
    .map((m: { declarations: Component[] }) => m.declarations[0]));
const tags = components.map(c => c.tagName);

for (const javaScriptEnabled of [false, true]) {
    test('API links and headings survive HTML parsing, JS ' + javaScriptEnabled, async ({ browser, baseURL }) => {
        const page = await browser.newPage({ baseURL, javaScriptEnabled });
        try {
            await page.goto('/docs/api', { waitUntil: 'domcontentloaded' });
            const links = await page.locator('.doc-body a[href*="#"]').evaluateAll(els => els.map(el => [el.getAttribute('href')!, el.textContent!]));
            const modules = readdirSync(docs).filter(f => /^api-.*\.md$/.test(f));
            expect(modules).toHaveLength(13);
            for (const file of modules) {
                const url = '/docs/' + file.slice(0, -3);
                await page.goto(url, { waitUntil: 'domcontentloaded' });
                if (javaScriptEnabled) await hydrated(page);
                const body = page.locator('.doc-body');
                const headings = await body.locator('h2').evaluateAll(nodes => nodes.map(n => [n.id, n.textContent]));
                const expected = [...readFileSync(join(docs, file), 'utf8').matchAll(/^## `([^`]+)`/gm)].map(m => m[1]);
                expect.soft(headings.map(h => h[1]), file).toEqual(expected);
                expect.soft(new Set(headings.map(h => h[0])).size, file).toBe(expected.length);
                const destinations = new Map(links.filter(([href]) => href.startsWith(url + '#')).map(([href, name]) => [name, href.split('#')[1]]));
                expect.soft(headings.map(([id, name]) => destinations.get(name!) === id), file).toEqual(expected.map(() => true));
                await expect.soft(body.locator('style, input, button:not(.md-copy), script')).toHaveCount(0, { timeout: 500 });
                if (file === 'api-browser.md') await expect.soft(body.locator('#usestorage')).toBeVisible({ timeout: 700 });
            }
        } finally { await page.close(); }
    });
}

test('late web fonts cannot reflow an already visible guide', async ({ page }) => {
    await page.goto('/docs/concepts');
    const sheets = await page.locator('link[rel=stylesheet][href*="fonts.googleapis.com"]').evaluateAll(
        links => links.map(link => new URL((link as HTMLLinkElement).href).searchParams.get('display')),
    );
    expect(sheets).toEqual(['optional']);
});

test('each link to a guide heading has one static target, including h4 sections', () => {
    const pages = ['/docs', ...readdirSync(docs).filter(f => f.endsWith('.md')).map(f => '/docs/' + f.slice(0, -3))];
    const ids = new Map<string, string[]>();
    const links: { from: string; path: string; hash: string }[] = [];
    for (const from of pages) {
        const html = readFileSync(join(site, 'dist', from, 'index.html'), 'utf8');
        ids.set(from, Array.from(html.matchAll(/<h[234]\b[^>]*?\bid="([^"]+)"/g), m => m[1]));
        for (const [, path, hash] of html.matchAll(/<a [^>]*?href="(\/docs(?:\/[^"#]+)?)?#([^"]+)"/g)) {
            links.push({ from, path: path || from, hash });
        }
    }
    expect(links.some(link => link.hash === 'reordering-and-the-space-that-opens')).toBe(true);
    expect(links.filter(({ path, hash }) => ids.get(path)?.filter(id => id === hash).length !== 1)).toEqual([]);
});

test('published pages have their own description, canonical and unique anchors', async ({ page }) => {
    const seen = new Set<string>();
    for (const path of ['docs/concepts', 'docs/api-browser', 'components/pdx-button', 'components/pdx-chart', 'infra/motion', 'infra/network']) {
        const html = readFileSync(join(site, 'dist', path, 'index.html'), 'utf8').split('</head>')[0];
        const description = [...html.matchAll(/<meta name="description" content="([^"]+)"/g)];
        expect(description, path).toHaveLength(1);
        expect(html).toContain('property="og:description" content="' + description[0][1] + '"');
        expect(html).toContain('name="twitter:description" content="' + description[0][1] + '"');
        seen.add(description[0][1]);
    }
    expect(seen.size).toBe(6);
    await page.goto('/docs/getting-started');
    await hydrated(page);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://pdxui.com/docs');
    await page.locator('.doc-nav-link[href="/docs/concepts"]').first().click();
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /signals/i);
});

test('global search ranks tags, services, blocks, diagnostics and signatures by exact name', async ({ page }) => {
    await page.goto('/search');
    await hydrated(page);
    const input = page.locator('.search-input');
    const first = page.locator('.search-item').first();
    for (const [q, url] of [['Pivot Grid','/components/pdx-pivot-grid'], ['Data Grid','/components/pdx-data-grid'],
        ['createAudioCue','/infra/commands'], ['PDX_AGENT_ACTION_UNBOUND','/docs/diagnostics#pdx_agent_action_unbound'],
        ['RouteParams','/docs/api-router#routeparams-2'], ['routeParams','/docs/api-router#routeparams'],
        ['Data Grid startEdit','/components/pdx-data-grid#method-startEdit'], ['Chart pdx-drill','/components/pdx-chart#event-pdx-drill']]) {
        await input.fill(q);
        await expect(first, q).toHaveAttribute('href', url);
    }
    const topics: { title: string; label: string; slug: string; api: string[] }[] = JSON.parse(readFileSync(join(site, 'src/demos/infra-index.json'), 'utf8'));
    const blocks: { slug: string; items: { title: string; name: string }[] }[] = JSON.parse(readFileSync(join(site, 'src/demos/blocks-index.json'), 'utf8'));
    const cases = [
        ...tags.map(tag => ({ query: tag.slice(4).replaceAll('-', ' '), url: '/components/' + tag, first: true })),
        ...topics.flatMap(t => [t.title, t.label, ...t.api].map(query => ({ query, url: '/infra/' + t.slug, first: false }))),
        ...blocks.flatMap(b => b.items.map(i => ({ query: i.title, url: '/blocks/' + b.slug + '#block-' + i.name, first: false }))),
    ];
    const missing = await page.evaluate(cases => {
        const field = document.querySelector<HTMLInputElement>('.search-input')!;
        return cases.filter(({ query, url, first }) => {
            field.value = query;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            const links = Array.from(document.querySelectorAll('.search-item'), a => a.getAttribute('href'));
            return first ? links[0] !== url : !links.includes(url);
        });
    }, cases);
    expect(missing).toEqual([]);
});

test('ported gallery links lead to the site routes', async ({ page }) => {
    for (const [from, to, title] of [
        ['/design/feedback', '/design/toast', 'Toast (CSS)'],
        ['/blocks/navigation', '/components/pdx-app-shell', 'App Shell'],
    ]) {
        await page.goto(from);
        await hydrated(page);
        await page.locator('a[href="' + to + '"]').first().click();
        await expect(page).toHaveURL(to);
        await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
        await expect(page.locator('#headline')).toHaveCount(0);
    }
});

test('copy the complete contract from the API tab without navigating away', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: async (value: string) => { document.documentElement.dataset.copied = value; } },
        });
    });
    await page.goto('/components/pdx-button#api');
    await hydrated(page);
    await expect(page.getByRole('link', { name: 'Markdown', exact: true })).toHaveAttribute('href', '/reference/pdx-button.md');
    await page.getByRole('button', { name: 'Copy Markdown' }).click();
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    const card = readFileSync(join(site, 'dist/reference/pdx-button.md'), 'utf8');
    expect(await page.evaluate(() => document.documentElement.dataset.copied)).toEqual(card);
    await expect(page).toHaveURL('/components/pdx-button#api');
});

test('machine-readable component contracts include event details and native activation', () => {
    const full = readFileSync(join(site,'dist/llms-full.txt'), 'utf8');
    expect(full).toContain('CustomEvent<{ path: string[] }>');
    for (const { tagName: tag, events, members } of components) {
        const card = readFileSync(join(site,'dist','reference',tag + '.md'), 'utf8');
        expect(card).toContain('https://pdxui.com/components/' + tag);
        for (const event of events ?? []) {
            expect(card, tag).toContain(event.name + ': ' + (event.detail ? 'CustomEvent<' + event.detail + '>' : ''));
        }
        for (const method of members ?? []) {
            if (method.kind !== 'method') continue;
            const params = method.parameters?.map(p => p.name + (p.optional ? '?' : '') + ': ' + (p.type?.text ?? 'unknown'));
            expect(card, tag).toContain(method.name + '(' + (params?.join(', ') ?? '...args') + '): ');
        }
        if (tag === 'pdx-button') expect(card).toContain('onclick');
    }
});
