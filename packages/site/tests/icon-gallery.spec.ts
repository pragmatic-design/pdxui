/**
 * The icon gallery is a tool, not a wall of icons (#1502): a search narrows it by name, a click copies
 * the icon's tag, and a long name stays on one line. Its other sections show what they say: an icon from
 * inline markup and one from a URL, a second set registered on the page, `rtl` and `spin`.
 */
import { test, expect, hydrated, type Page } from './fixture';

async function gallery(page: Page): Promise<void> {
    await page.goto('/components/pdx-icon', { waitUntil: 'domcontentloaded' });
    await page.locator('.cmp-gallery section').first().waitFor();
    await hydrated(page);
}

const cells = (page: Page) => page.locator('.cmp-gallery .icon-cell');

test('typing "arrow" in the search leaves only the icons whose name contains it', async ({ page }) => {
    await gallery(page);
    const before = await cells(page).count();
    expect(before, 'the whole set is shown at first').toBeGreaterThan(300);
    await page.getByRole('searchbox', { name: 'Search the icons' }).fill('arrow');
    await expect.poll(() => cells(page).count()).toBeLessThan(before);
    const names = await cells(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-icon') ?? ''));
    expect(names.length).toBeGreaterThan(3);
    expect(names.filter((n) => !n.includes('arrow')), 'a name without "arrow" is still shown').toEqual([]);
});

test('clicking an icon puts its tag on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gallery(page);
    await page.getByRole('button', { name: 'Copy home', exact: true }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('<pdx-icon name="home"></pdx-icon>');
});

test('the icons are grouped by the first word of their names, and a long name stays on one line', async ({ page }) => {
    await gallery(page);
    await expect(page.locator('.cmp-gallery .icon-group[data-group="arrow"]')).toBeVisible();
    const lines = await cells(page).evaluateAll((els) => els.map((e) => {
        const name = e.querySelector('.icon-name') as HTMLElement;
        return { name: e.getAttribute('data-icon'), height: name.getBoundingClientRect().height, line: parseFloat(getComputedStyle(name).lineHeight) };
    }));
    const wrapped = lines.filter((l) => l.height > l.line * 1.5);
    expect(wrapped.map((l) => l.name), 'names on two lines').toEqual([]);
});

test('the inline-markup and the URL icons both draw, and the second set draws its own shapes', async ({ page }) => {
    await gallery(page);
    const drawn = (selector: string) => page.locator(selector).first().evaluate((h) => (h.querySelector('svg path, svg circle') ? 1 : 0));
    await expect.poll(() => drawn('.cmp-gallery pdx-icon[label="Heart, from inline markup"]')).toBe(1);
    await expect.poll(() => drawn('.cmp-gallery pdx-icon[label="Sparkle, from a URL"]')).toBe(1);
    const home = (set: string) => page.locator(`.cmp-gallery pdx-icon[name="home"]${set}`).first().evaluate((h) => h.querySelector('svg')?.innerHTML ?? '');
    await expect.poll(() => home('[set="solid"]')).not.toBe('');
    expect(await home('[set="solid"]'), 'the solid set draws its own home, not the default one').not.toBe(await home(':not([set])'));
});

test('rtl="mirror" flips the arrow in the right-to-left box only', async ({ page }) => {
    await gallery(page);
    const transform = (dir: string, mirror: boolean) => page.locator(`.cmp-gallery .rtl-box[dir="${dir}"] pdx-icon${mirror ? '[rtl="mirror"]' : ':not([rtl])'} [data-part="root"]`)
        .evaluate((r) => getComputedStyle(r).transform);
    expect(await transform('rtl', true), 'mirrored in rtl').not.toBe('none');
    expect(await transform('ltr', true), 'not mirrored in ltr').toBe('none');
    expect(await transform('rtl', false), 'rtl="none" keeps its direction').toBe('none');
});
