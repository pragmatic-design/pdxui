// The five sidebar blocks (#1690) do what each one is for, measured in Chromium on its certification
// scenario: the simple one lights the entry of the current path, the grouped one folds its groups, the
// search one filters its menu, the workspace one switches workspace, the user one opens its menu.
// axe, Tab reach and the visual baseline are the block certification's (docs/architecture/blocks.md);
// this is what a block's purpose adds to them.
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { scenarioPage } from './contracts/generated/manifests';

const SCOPE = 'section:not([hidden]) [data-test="block"]';

async function open(page: Page, block: string): Promise<void> {
    const scenario = `block-${block}`;
    expect(scenarioPage[scenario], `no certification scenario for the block ${block}`).toBeTruthy();
    await goToScenario(page, scenario, 'neutral', { page: scenarioPage[scenario] });
    await settle(page);
}

const entry = (page: Page, label: string) =>
    page.locator(`${SCOPE} [data-part="item"]`).filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) });

/** Move the address without a router, the way the back button does: `locationPath()` follows popstate. */
async function goTo(page: Page, path: string): Promise<void> {
    await page.evaluate((p) => {
        history.pushState(null, '', p);
        window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
}

test('sidebar-simple: the entry of the current path is the current page, and follows the address', async ({ page }) => {
    await open(page, 'sidebar-simple');
    await expect(page.locator(`${SCOPE} .sidebar-brand`)).toBeVisible();
    await goTo(page, '/projects');
    await expect(entry(page, 'Projects')).toHaveAttribute('aria-current', 'page');
    // Under the entry's path: a record of the list still lights the list.
    await goTo(page, '/tasks/42');
    await expect(entry(page, 'Tasks')).toHaveAttribute('aria-current', 'page');
    await expect(entry(page, 'Projects')).not.toHaveAttribute('aria-current', 'page');
});

test('sidebar-groups: group headings, and a group folds and unfolds', async ({ page }) => {
    await open(page, 'sidebar-groups');
    await expect(page.locator(`${SCOPE} [data-part="heading"]`).first()).toBeVisible();
    const group = entry(page, 'Reports');
    await expect(group).toHaveAttribute('aria-expanded', 'false');
    await group.click();
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await expect(entry(page, 'Revenue')).toBeVisible();
});

test('sidebar-search: the search box filters the menu, and clearing it brings the entries back', async ({ page }) => {
    await open(page, 'sidebar-search');
    const search = page.locator(`${SCOPE} pdx-search-input input`);
    const entries = page.locator(`${SCOPE} [data-part="item"]`);
    const before = await entries.count();
    await search.fill('perm');
    await expect(entry(page, 'Permissions')).toBeVisible();
    await expect(page.locator(`${SCOPE} mark`)).toHaveText(['Perm']);
    await expect.poll(() => entries.count()).toBeLessThan(before);
    await search.fill('');
    await expect.poll(() => entries.count()).toBe(before);
});

test('sidebar-workspace: a named workspace switcher above the menu', async ({ page }) => {
    await open(page, 'sidebar-workspace');
    const select = page.locator(`${SCOPE} pdx-select`);
    await expect(select.locator('[role="combobox"]')).toHaveAccessibleName('Workspace');
    await expect(select.locator('[role="combobox"]')).toContainText('Acme Inc.');
    const order = await page.locator(SCOPE).evaluate((root) => {
        const s = root.querySelector('pdx-select')!.getBoundingClientRect().top;
        const n = root.querySelector('pdx-nav-menu')!.getBoundingClientRect().top;
        return s < n;
    });
    expect(order, 'the switcher is above the menu').toBe(true);
});

test('sidebar-user: the signed-in user at the bottom opens a menu with profile and sign out', async ({ page }) => {
    await open(page, 'sidebar-user');
    const trigger = page.locator(`${SCOPE} .sidebar-user-trigger`);
    await expect(trigger).toContainText('Jane Doe');
    const below = await page.locator(SCOPE).evaluate((root) => {
        const t = root.querySelector('.sidebar-user-trigger')!.getBoundingClientRect().top;
        const n = root.querySelector('pdx-nav-menu')!.getBoundingClientRect().bottom;
        return t >= n;
    });
    expect(below, 'the user is below the menu').toBe(true);
    await trigger.click();
    await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
});
