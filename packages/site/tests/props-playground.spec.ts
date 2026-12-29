/**
 * The props playground starts consistent with what it shows.
 *
 * On /components/pdx-badge the preview renders "5", so the `value` field reads 5 too: a seed that
 * reaches the element and the source must also reach the controls, even when they render before it.
 * And the source carries no child text such as "badge", which the badge would ignore — it renders
 * its value, and has no slot to put children in.
 */
import { test, expect, hydrated, type Page } from './fixture';
import { LIBRARY_TAGS } from './library-tags';

const control = (page: Page, name: string) =>
    page.locator('.pp-control').filter({ has: page.locator('.pp-label', { hasText: new RegExp(`^${name}$`) }) });
const source = (page: Page) => page.locator('.pp-source app-code');

test('the badge playground seeds its value field with what the preview shows', async ({ page }) => {
    await page.goto('/components/pdx-badge', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-badge')).toHaveText('5');
    await expect(control(page, 'value').locator('input')).toHaveValue('5');
});

test('the source of a component without a default slot has no child text', async ({ page }) => {
    await page.goto('/components/pdx-badge', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(source(page)).toContainText('<pdx-badge value="5"></pdx-badge>');
});

test('every seed names a prop the component has: the avatar is seeded through alt', async ({ page }) => {
    // A seed of `name`, a prop pdx-avatar does not have, would give preview "?", field empty.
    await page.goto('/components/pdx-avatar', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(control(page, 'alt').locator('input')).toHaveValue('Ada Lovelace');
    await expect(page.locator('.pp-stage pdx-avatar')).toHaveText('AL');
});

test('the bulk-actions playground starts with a selection, since at 0 the bar is hidden', async ({ page }) => {
    // The bar hides at count 0, as documented; an unseeded playground would show nothing.
    await page.goto('/components/pdx-bulk-actions', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage .pdx-bulk-actions')).toBeVisible();
    await expect(page.locator('.pp-stage .pdx-bulk-count')).toHaveText('3 selected');
});

test('the segmented playground shows its seeded options: an array prop has no control, and the seed reaches it', async ({ page }) => {
    // buildLive applies the seed, not only the props that have a control: `options` (an array) has
    // none, and without it the playground renders an empty radiogroup with no name.
    await page.goto('/components/pdx-segmented', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const group = page.locator('.pp-stage').getByRole('radiogroup', { name: 'View' });
    await expect(group.getByRole('radio')).toHaveCount(3);
    await expect(group.getByRole('radio', { name: 'Week' })).toHaveAttribute('aria-checked', 'true');
    await group.getByRole('radio', { name: 'Week' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(group.getByRole('radio', { name: 'Month' })).toHaveAttribute('aria-checked', 'true');
    await expect(source(page)).toContainText(`options='["Day","Week","Month"]'`);
});

test('the form playground gives pdx-form the Form it requires, and its source binds it', async ({ page }) => {
    // pdx-form takes a Form from createForm(), read when it is set up. The playground gave none, so
    // the form warned in dev (#1941): the warning is a dev diagnostic, out of this build, and what is
    // measured here is its cause. The Form is given before the element is connected.
    await page.goto('/components/pdx-form', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const form = page.locator('.pp-stage > pdx-form');
    await expect.poll(() => form.evaluate((el) =>
        typeof (el as HTMLElement & { form?: { getValues?: unknown } }).form?.getValues)).toBe('function');
    await expect(source(page)).toContainText('<pdx-form :form="form">');
});

// Every playground draws something (#1609). A component that needs data to draw — a flag its region,
// an image its src, a list its items — or that takes its container's width, as a progress bar does,
// showed an empty stage: 0×0, or 0 wide in a centred flex box. The largest box among the live element
// and its descendants must be 8×8 or more, on every page that has a playground.
//
// And every component page has one (#1611), but for the components that draw nothing outside an app:
// a provider, the overlay outlet, a data source. A component that needs data gets it from a seed.
const NO_PLAYGROUND = ['pdx-provide', 'pdx-overlay-outlet', 'pdx-data-source'];
test.describe('every props playground draws something', () => {
    for (const tag of LIBRARY_TAGS) {
        test(tag, async ({ page }) => {
            await page.goto(`/components/${tag}`, { waitUntil: 'networkidle' });
            if (!NO_PLAYGROUND.includes(tag)) await page.getByRole('button', { name: 'Open playground' }).click();
            const playground = page.locator('app-props-playground');
            if (NO_PLAYGROUND.includes(tag)) {
                await expect(playground).toHaveCount(0);
                await expect(page.getByRole('button', { name: 'Open playground' })).toHaveCount(0);
                return;
            }
            await expect(playground).toHaveCount(1);
            const live = page.locator(`.pp-stage > ${tag}`);
            await live.waitFor({ state: 'attached' });
            // What the stage draws: the live element, and for an overlay the trigger that opens it
            // (#1610) — a closed dialog is 0×0, and its «Open» button is what the reader sees.
            await expect.poll(() => live.evaluate((el) => {
                let w = 0, h = 0;
                for (const node of [...el.parentElement!.querySelectorAll('*')]) {
                    const r = node.getBoundingClientRect();
                    if (r.width * r.height > w * h) { w = r.width; h = r.height; }
                }
                return `${Math.round(w)}x${Math.round(h)}`;
            }), { message: `${tag}'s playground stage is empty` })
                .toMatch(/^(?:[89]|\d{2,})x(?:[89]|\d{2,})$/);
            // And it is drawn inside the stage: a board wider than the centred stage spilled out on
            // both sides, its first column cut off where nothing could scroll to it.
            // A host with no box of its own — `display: contents`, as the tooltip, the popover and the
            // context menu are — is measured by its children that draw. A box that draws nothing, a
            // closed menu panel at 0×0, cannot spill.
            const spill = await live.evaluate((el) => {
                const s = el.parentElement!.getBoundingClientRect();
                const boxes = (getComputedStyle(el).display === 'contents' ? [...el.children] : [el])
                    .map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
                return Math.max(0, ...boxes.map((r) => Math.max(s.left - r.left, r.right - s.right)));
            });
            expect(spill, `${tag} spills ${spill}px out of its playground stage`).toBeLessThanOrEqual(0.5);
        });
    }
});

// Overlays have a playground in which they behave as in an app (#1610): the stage holds what opens
// them, the live element starts closed, and opening it moves nothing on the page.
test('the edit-drawer playground opens its drawer from an Open button, and Escape closes it', async ({ page }) => {
    await page.goto('/components/pdx-edit-drawer', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const stage = page.locator('.pp-stage');
    const open = stage.getByRole('button', { name: 'Open' });
    await expect(open).toBeVisible();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toHaveCount(0);
    // The click scrolls its target into view first: what is measured is what opening the drawer moves.
    await open.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => ({ y: window.scrollY, box: document.querySelector('.pp-stage')!.getBoundingClientRect().toJSON() }));
    await open.click();
    await expect(drawer).toBeVisible();
    // Over the page, as in an app: the viewport's full height from its top — not the playground's box,
    // which a backdrop-filter on the stage made the drawer's containing block.
    await drawer.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    const box = await drawer.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, height: r.height, vh: innerHeight }; });
    expect(Math.abs(box.top), 'the drawer does not start at the top of the viewport').toBeLessThanOrEqual(1);
    expect(Math.abs(box.height - box.vh), 'the drawer is not as tall as the viewport').toBeLessThanOrEqual(1);
    // Its schema reached it: the form has the seeded field.
    await expect(drawer.getByRole('textbox', { name: 'Name' })).toBeVisible();
    const after = await page.evaluate(() => ({ y: window.scrollY, box: document.querySelector('.pp-stage')!.getBoundingClientRect().toJSON() }));
    expect(Math.abs(after.y - before.y), 'the page scrolled when the drawer opened').toBeLessThanOrEqual(1);
    for (const k of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(after.box[k] - before.box[k]), `the stage's ${k} moved when the drawer opened`).toBeLessThanOrEqual(1);
    }
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
});

test('the tooltip playground shows its tooltip when its anchor is hovered', async ({ page }) => {
    await page.goto('/components/pdx-tooltip', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    const anchor = page.locator('.pp-stage').getByRole('button', { name: 'Point at me' });
    await expect(anchor).toBeVisible();
    await anchor.hover();
    await expect(page.getByRole('tooltip')).toBeVisible();
});

test.describe('an overlay playground opens from its trigger, with no open control', () => {
    for (const tag of ['pdx-dialog', 'pdx-alert-dialog', 'pdx-drawer', 'pdx-edit-drawer', 'pdx-bottom-sheet', 'pdx-command',
        'pdx-tooltip', 'pdx-popover', 'pdx-dropdown-menu', 'pdx-context-menu', 'pdx-block-ui', 'pdx-toast']) {
        test(tag, async ({ page }) => {
            await page.goto(`/components/${tag}`, { waitUntil: 'networkidle' });
            if (!NO_PLAYGROUND.includes(tag)) await page.getByRole('button', { name: 'Open playground' }).click();
            await expect(page.locator(`.pp-stage > ${tag}`)).toBeAttached();
            await expect(control(page, 'open'), `${tag} shows an open control`).toHaveCount(0);
            // The trigger: a button in the stage, or the labelled area a context menu or a block opens on.
            await expect(page.locator('.pp-stage').locator('button, [role="button"], .pp-area').first()).toBeVisible();
        });
    }
});

test('the source of a component with a default slot keeps its content', async ({ page }) => {
    // The control: a button's children ARE its label, and must stay in the source and the preview.
    await page.goto('/components/pdx-button', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-button button')).toHaveText('button');
    await expect(source(page)).toContainText('>button</pdx-button>');
});

test('a shared gallery offers only the playground of the requested component', async ({ page }) => {
    for (const tag of ['pdx-navigation-menu-item', 'pdx-navigation-menu']) {
        await page.goto('/components/' + tag, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        await expect(page.locator('app-playground-panel')).toHaveCount(1);
        await expect(page.locator('app-playground-panel')).toHaveJSProperty('tag', tag);
        await page.getByRole('button', { name: 'Open playground' }).click();
        await expect(page.locator('.pp-stage > ' + tag)).toHaveCount(1);
    }
});
