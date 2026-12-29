import { test, expect, hydrated, type Page } from './fixture';

const path = '/components/pdx-share';
const article = 'https://example.org/journal/coast';
const basic = 'app-demo-comp-share-basic pdx-share';

async function open(page: Page) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const bar = page.locator(basic);
    await expect(bar).toBeVisible();
    return bar;
}

test('a share rail follows its article, mirrors in RTL and stacks in a narrow panel', async ({ page }) => {
    await open(page);
    const panel = page.locator('#story-pane');
    await page.evaluate(() => {
        const pane = document.createElement('div');
        pane.id = 'story-pane';
        pane.style.cssText = 'position:fixed;inset:0 auto auto 0;width:720px;height:340px;overflow:auto;z-index:100';
        pane.innerHTML = '<pdx-share placement="start" icon-only url="https://example.org/post"><article style="height:1400px">Story</article></pdx-share>';
        document.body.append(pane);
    });
    const bar = panel.getByRole('group');
    const article = panel.locator('article');
    await expect(article).toBeVisible();
    await expect(bar).toHaveCSS('position', 'sticky');
    const side = () => panel.evaluate(el => {
        const content = el.querySelector('article')!.getBoundingClientRect();
        const actions = el.querySelector('[role=group]')!.getBoundingClientRect();
        return actions.right <= content.left ? 'left' : actions.left >= content.right ? 'right' : 'stacked';
    });
    expect(await side()).toBe('left');
    await panel.evaluate(el => { el.scrollTop = 500; });
    await expect(bar).toBeInViewport();
    await panel.evaluate(el => el.setAttribute('dir', 'rtl'));
    expect(await side()).toBe('right');
    await panel.locator('pdx-share').evaluate(el => el.setAttribute('placement', 'end'));
    await expect.poll(side).toBe('left');
    await panel.evaluate(el => { el.style.width = '320px'; el.scrollTop = 0; });
    await expect.poll(side).toBe('stacked');
    await expect(bar).toHaveCSS('position', 'static');
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('follow opens profiles and the separate sign-in block reports the chosen provider', async ({ page }) => {
    await open(page);
    const footer = page.locator('app-demo-comp-share-footer');
    const profiles = footer.getByRole('navigation', { name: 'Follow the publisher' });
    const networks = ['Instagram', 'YouTube', 'TikTok', 'GitHub', 'LinkedIn', 'Facebook', 'X', 'WhatsApp',
        'Telegram', 'Bluesky', 'Mastodon', 'Threads', 'Reddit', 'Pinterest', 'Tumblr', 'LINE', 'Hacker News'];
    await expect(profiles.getByRole('link')).toHaveCount(networks.length);
    for (const name of networks) {
        const link = profiles.getByRole('link', { name: 'Follow on ' + name, exact: true });
        await expect(link).toHaveAttribute('rel', 'me noopener noreferrer');
        await expect(link).toHaveAttribute('href', /^https:\/\//);
        await expect(link.locator('svg')).toBeVisible();
        expect(await link.getAttribute('href')).not.toMatch(/intent|sharer|share-offsite|\/submit\?|journal\/coast/);
    }
    await expect(footer.locator('app-login-sso')).toHaveCount(0);
    await footer.getByRole('button', { name: 'Show sign-in options' }).click();
    const login = footer.locator('app-login-sso');
    await expect(login.locator('input')).toHaveCount(0);
    await login.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(footer.locator('output')).toContainText('google');
    await expect(footer.getByText('GET /auth/google/start', { exact: true })).toBeVisible();
    await expect(footer.getByText('Waiting for a backend. You are still signed out.', { exact: true })).toBeVisible();
    await login.getByRole('button', { name: 'Continue with GitHub' }).click();
    await expect(footer.locator('output')).toContainText('github');
    expect(new URL(page.url()).pathname).toBe(path);
});

test('article links and social profiles stay local until activation and expose only public permalinks', async ({ page }) => {
    const requests: string[] = [];
    await page.route(/^https?:\/\/(?:[^/]+\.)?(facebook\.com|linkedin\.com|wa\.me|twitter\.com|x\.com|example\.org)\//, route => {
        requests.push(route.request().url());
        return route.abort();
    });
    const bar = await open(page);
    const names = await bar.locator('a,button').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
    expect(names).toEqual(['Share', 'Copy link', 'Email']);
    const email = new URL((await bar.getByRole('link', { name: 'Email' }).getAttribute('href'))!);
    expect(email.searchParams.get('subject')).toBe('Salt & light');
    expect(email.searchParams.get('body')).toContain(article);
    const footer = page.locator('app-demo-comp-share-footer');
    const social = footer.locator('pdx-share');
    const links = await social.getByRole('link').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
    expect(links).toHaveLength(4);
    for (const link of links) {
        expect(decodeURIComponent(link!)).toContain(article);
        expect(link).not.toContain('private');
    }
    await expect(social.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(footer.getByRole('link', { name: 'Follow on LinkedIn' })).toHaveAttribute('href', /^https:\/\/www\.linkedin\.com\/company\//);
    await expect(page.locator('app-comp-share details.source-block')).toHaveCount(4);
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-share a')).toHaveAttribute('href', /^mailto:/);
    await expect(page.locator('.pp-source app-code')).toContainText('https://example.org/journal/coast');
    expect(requests).toEqual([]);
});

test('native dismissal never copies and a denied clipboard write offers manual selection', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => {
            document.body.dataset.shared = JSON.stringify(data);
            throw new DOMException('Dismissed', 'AbortError');
        } });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {
            document.body.dataset.written = 'attempted';
            throw new DOMException('Denied', 'NotAllowedError');
        } } });
    });
    const bar = await open(page);
    await bar.getByRole('button', { name: 'Share', exact: true }).press('Enter');
    await expect(bar.locator('[aria-live]')).toHaveText('Sharing cancelled');
    expect(JSON.parse((await page.locator('body').getAttribute('data-shared'))!).url).toBe(article);
    await expect(page.locator('body')).not.toHaveAttribute('data-written');
    await bar.getByRole('button', { name: 'Copy link' }).press('Space');
    const field = bar.getByRole('textbox');
    await expect(field).toHaveValue(article);
    await field.focus();
    expect(await field.evaluate(node => (node as HTMLInputElement).selectionEnd)).toBe(article.length);
});

test.describe('phone', () => {
    test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });
    test('profile links and all sign-in choices keep their touch targets in RTL', async ({ page }) => {
        await open(page);
        const footer = page.locator('app-demo-comp-share-footer');
        await footer.evaluate(el => el.setAttribute('dir', 'rtl'));
        await footer.getByRole('button', { name: 'Show sign-in options' }).tap();
        const choices = footer.locator('app-login-sso button');
        await expect(choices).toHaveCount(9);
        const buttons = footer.locator('nav a, app-login-sso button');
        await expect(buttons).toHaveCount(26);
        for (const button of await buttons.all()) {
            const box = (await button.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(360);
        }
        const iconWidths = await footer.locator('app-login-sso .login-other').evaluateAll(nodes =>
            nodes.map(el => Math.round(el.getBoundingClientRect().width)));
        expect(new Set(iconWidths).size).toBe(1);
        await choices.last().tap();
        await expect(footer.locator('output')).toHaveText(/provider .* x$/);
    });

    test('a single action follows the selected product and remains usable in RTL', async ({ page }) => {
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (url: string) => {
                document.body.dataset.copied = url;
            } } });
        });
        await open(page);
        const product = page.locator('app-demo-comp-share-product');
        await product.evaluate(el => el.setAttribute('dir', 'rtl'));
        const bar = product.locator('pdx-share');
        const mug = product.getByRole('button', { name: 'Studio mug' });
        const lamp = product.getByRole('button', { name: 'Desk lamp' });
        await expect(mug).toHaveAttribute('aria-pressed', 'true');
        await expect(lamp).toHaveAttribute('aria-pressed', 'false');
        await expect.poll(async () => product.locator('.products button').evaluateAll(nodes =>
            new Set(nodes.map(el => getComputedStyle(el).backgroundColor)).size)).toBe(2);
        await expect(bar.locator('a,button')).toHaveCount(1);
        await bar.getByRole('button').tap();
        await expect(page.locator('body')).toHaveAttribute('data-copied', 'https://example.org/shop/mug');
        await lamp.tap();
        await expect(lamp).toHaveAttribute('aria-pressed', 'true');
        await expect(mug).toHaveAttribute('aria-pressed', 'false');
        await expect(bar.locator('[aria-live]')).toHaveText('');
        await bar.getByRole('button').tap();
        await expect(page.locator('body')).toHaveAttribute('data-copied', 'https://example.org/shop/lamp');
        for (const action of await page.locator('app-comp-share .demo-section pdx-share [data-part=action]').all()) {
            const box = (await action.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(360);
        }
    });
});
