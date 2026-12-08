// The four top-bar blocks (#1691) do what each one is for, measured in Chromium on its certification
// scenario: the simple one marks the link of the current path, the search one opens the command palette
// on Ctrl+K and from its field, the sections one marks the current section, the mobile one keeps its
// sections in a bar at the bottom of its screen. axe, Tab reach and the visual baseline are the block
// certification's (docs/architecture/blocks.md); this is what a block's purpose adds to them.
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

/** Move the address without a router, the way the back button does: `locationPath()` follows popstate. */
async function goTo(page: Page, path: string): Promise<void> {
    await page.evaluate((p) => {
        history.pushState(null, '', p);
        window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
}

const link = (page: Page, label: string) =>
    page.locator(`${SCOPE} .pdx-navbar-nav [data-part="item"]`).filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) });

test('topbar-simple: the brand, the links with the current one marked, and the user menu at the end', async ({ page }) => {
    await open(page, 'topbar-simple');
    await expect(page.locator(`${SCOPE} [data-part="brand"]`)).toContainText('Acme');
    await goTo(page, '/projects/42');
    await expect(link(page, 'Projects')).toHaveAttribute('aria-current', 'page');
    await expect(link(page, 'Dashboard')).not.toHaveAttribute('aria-current', 'page');
    const trigger = page.locator(`${SCOPE} .topbar-user-trigger`);
    const last = await page.locator(SCOPE).evaluate((root) => {
        const user = root.querySelector('.topbar-user-trigger')!.getBoundingClientRect().left;
        const links = [...root.querySelectorAll('.pdx-navbar-nav [data-part="item"]')].map((a) => a.getBoundingClientRect().right);
        return user > Math.max(...links);
    });
    expect(last, 'the user menu is after the links').toBe(true);
    await trigger.click();
    await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
});

test('topbar-search: Ctrl+K opens the palette with the focus in it, and the field opens it too', async ({ page }) => {
    await open(page, 'topbar-search');
    const field = page.locator(`${SCOPE} .topbar-search-field`);
    await expect(field.locator('pdx-kbd')).toContainText(/Ctrl|⌘/);
    const input = page.locator(`${SCOPE} pdx-command [data-part="input"]`);
    await expect(input).toBeHidden();
    await page.locator('body').press('Control+k');
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
    await input.fill('proj');
    await expect(page.locator(`${SCOPE} pdx-command [data-part="option"]`).filter({ hasText: 'Projects' }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
    await field.click();
    await expect(input).toBeFocused();
});

test('topbar-sections: the sections are links under the brand, the current section marked', async ({ page }) => {
    await open(page, 'topbar-sections');
    const nav = page.locator(`${SCOPE} nav`);
    await expect(nav).toHaveAccessibleName('Sections');
    await goTo(page, '/sales/orders');
    await expect(nav.getByRole('link', { name: 'Sales' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current', 'page');
    const under = await page.locator(SCOPE).evaluate((root) => {
        const brand = root.querySelector('.topbar-brand')!.getBoundingClientRect().bottom;
        const tabs = root.querySelector('nav')!.getBoundingClientRect().top;
        return tabs >= brand;
    });
    expect(under, 'the sections are under the brand').toBe(true);
});

test('topbar-mobile: the menu button, and the sections in a bar at the bottom of its screen', async ({ page }) => {
    await open(page, 'topbar-mobile');
    const menu = page.locator(`${SCOPE} .topbar-menu-button`);
    await expect(menu).toHaveAccessibleName('Menu');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    const menuEvents = await page.locator(`${SCOPE} pdx-topbar-mobile`).evaluate((block) => {
        let n = 0;
        block.addEventListener('pdx-menu', () => n++);
        (block.querySelector('.topbar-menu-button') as HTMLElement).click();
        return n;
    });
    expect(menuEvents, 'the menu button announces pdx-menu').toBe(1);
    const geometry = await page.locator(SCOPE).evaluate((root) => {
        const frame = root.getBoundingClientRect();
        const bar = root.querySelector('pdx-bottom-nav [data-part="bar"]')!.getBoundingClientRect();
        return { frameBottom: frame.bottom, barBottom: bar.bottom, frameWidth: frame.width, barWidth: bar.width };
    });
    // The preview is a phone's screen (block.json "preview": "phone"): the bottom bar is fixed to it.
    expect(Math.abs(geometry.barBottom - geometry.frameBottom), 'the sections sit at the bottom of the screen').toBeLessThanOrEqual(1);
    expect(Math.abs(geometry.barWidth - geometry.frameWidth), 'the sections span the screen').toBeLessThanOrEqual(1);
    await goTo(page, '/inbox/7');
    await expect(page.locator(`${SCOPE} pdx-bottom-nav [data-part="item"][aria-current="page"]`)).toContainText('Inbox');
});
