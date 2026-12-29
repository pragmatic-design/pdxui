import { test, expect } from './fixture';

test('services are reachable from Components and examples share the same source and actions', async ({ page }) => {
    await page.goto('/components', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: /Explore shared services/ }).click();
    const nav = page.getByRole('navigation', { name: 'Services and infrastructure' });
    await nav.getByRole('link', { name: 'Commands and feedback' }).click();
    const order = page.getByRole('group', { name: 'Order' });
    const add = order.getByText('Add seat');
    await add.click();
    await expect(order.locator('output')).toHaveText('3 seats · €45');
    await page.keyboard.press('Control+z');
    await expect(order.locator('output')).toHaveText('2 seats · €30');
    await order.getByText('Redo').click();
    await expect(order.locator('output')).toHaveText('3 seats · €45');
    await expect(page.locator('.cmp-gallery details.source-block')).toHaveCount(3);
    await expect(page.locator('app-demo-comp-toast-sound')).toBeVisible();
    await nav.getByRole('link', { name: 'Browser services' }).click();
    await expect(page.locator('app-demo-infra-browser-status output')).toContainText('Online');
    await page.getByRole('button', { name: 'Start timer' }).click();
    await expect(page.locator('app-demo-infra-browser-idle output')).toHaveText(/\d+ s/);
    await page.getByRole('button', { name: 'Stop timer' }).click();
    await expect(page.locator('app-demo-infra-browser-idle output')).toHaveCount(0);
});

test('direct visit renders each service topic with its demo sources', async ({ page }) => {
    await page.goto('/infra', { waitUntil: 'networkidle' });
    const links = page.getByRole('navigation', { name: 'Services and infrastructure' }).getByRole('link');
    const urls = await links.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')!));
    expect(urls.length).toBeGreaterThanOrEqual(19);
    await expect(page.locator('.problems a span')).toHaveCount(urls.length);
    for (const url of urls) {
        await page.goto(url, { waitUntil: 'networkidle' });
        const sections = page.locator('.cmp-gallery .demo-section');
        expect(await sections.count(), url).toBeGreaterThanOrEqual(2);
        await expect(page.locator('[data-service-problem]')).toBeVisible();
        await expect(page.locator('[data-service-choice]')).toBeVisible();
        await expect(sections.first()).toBeVisible();
        const examples = page.getByRole('navigation', { name: 'Examples' }).getByRole('link');
        await expect(examples.first()).toBeVisible();
        const ids = await examples.evaluateAll(links => links.map(link => link.getAttribute('href')?.slice(1)));
        expect(ids.length).toBeGreaterThanOrEqual(await sections.count());
        expect(new Set(ids).size).toBe(ids.length);
        const related = page.getByRole('navigation', { name: 'Related components' });
        await expect(related.getByRole('link').first()).toHaveAttribute('href', /^\/components\/pdx-/);
        await expect(page.locator('.cmp-gallery details.source-block')).toHaveCount(await sections.count());
    }
});

for (const [component, title, gallery] of [
    ['dialog', 'Overlay stack', 'overlay-stack'],
    ['number-input', 'Number and mask', 'number-masked'],
    ['spinner', 'Skeleton', 'skeleton'],
]) {
    test('the ' + gallery + ' examples are accessible from the library', async ({ page }) => {
        await page.goto('/components/pdx-' + component, { waitUntil: 'networkidle' });
        // Once the network is idle the local tab must be actionable within the normal assertion budget.
        await page.getByRole('tab', { name: title, exact: true }).click({ timeout: 5000 });
        const demo = page.locator('.cmp-gallery app-comp-' + gallery);
        await expect(demo.locator('.demo-section').first()).toBeVisible();
        // A section can also have a separate reference disclosure, e.g. Skeleton's Pattern.
        const sources = demo.locator('.demo-section details.source-block > summary').filter({ hasText: /^Source$/ });
        await expect(sources).toHaveCount(await demo.locator('.demo-section').count());
    });
}

test('access is isolated to the commands example, storage survives a reload in the same tab', async ({ page }) => {
    await page.goto('/infra/commands', { waitUntil: 'networkidle' });
    const access = page.locator('app-demo-infra-commands-publish').first();
    const publish = access.getByRole('button', { name: 'Publish', exact: true });
    await expect(publish).toBeDisabled();
    // A second instance in the same document would inherit a module-wide grant.
    await access.evaluate(el => el.after(document.createElement(el.localName)));
    const other = page.locator('app-demo-infra-commands-publish').last();
    await access.getByRole('switch', { name: 'Publisher role' }).click();
    await publish.click();
    await expect(access.locator('output')).toHaveText('Preview published');
    await access.getByRole('switch', { name: 'Preview release' }).click();
    await publish.click();
    await expect(access.locator('output')).toHaveText('Published');
    await expect(other.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    await expect(other.locator('output')).toHaveText('Draft');
    await page.goto('/infra/browser', { waitUntil: 'networkidle' });
    const compact = page.getByRole('switch', { name: 'Compact rows' });
    await compact.click();
    await expect(compact).toBeChecked();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(compact).toBeChecked();
});
