/**
 * A conditional and a projected child, in Chromium: slot projection and the order components mount in
 * are a browser's, not happy-dom's.
 *
 * Five places of the showcase write `@show` where they mean `@if`, each with the same note: a
 * conditional around slotted content does not project. `@show` keeps the content mounted and hides
 * it, so a panel nobody has opened is built all the same. This holds the two shapes those places have:
 * a conditional AROUND a component that projects its children (a form that is shown on request), and a
 * conditional INSIDE the children a component projects (a grid's empty state).
 *
 * The fixture, `tests/fixtures/if-slot/`, is a page of its own served by the dev server.
 */
import { test, expect } from './fixture';

const FIXTURE = '/tests/fixtures/if-slot/index.html';

test.beforeEach(async ({ page }) => {
    await page.goto(FIXTURE);
    await page.waitForFunction(() => (window as unknown as { __ifSlot?: { ready: boolean } }).__ifSlot?.ready === true);
});

test.describe('a conditional around a component that projects its children', () => {
    test('shows the component with its children in the place it projects them to', async ({ page }) => {
        await expect(page.locator('#around app-if-card')).toHaveCount(0);
        await page.locator('.toggle-around').click();
        await expect(page.locator('#around .card .head')).toHaveText('around');
        // In the body, which is where the component's slot is: not beside its markup.
        await expect(page.locator('#around .card .body > .content')).toHaveText('projected 1');
        await expect(page.locator('#around .card .body > app-if-leaf .leaf')).toHaveText('leaf');
        await expect(page.locator('#around .content')).toHaveCount(1);
    });

    test('keeps the projected children reactive', async ({ page }) => {
        await page.locator('.toggle-around').click();
        await page.locator('.bump').click();
        await expect(page.locator('#around .card .body > .content')).toHaveText('projected 2');
    });

    test('goes and comes back, projected again', async ({ page }) => {
        await page.locator('.toggle-around').click();
        await page.locator('.toggle-around').click();
        await expect(page.locator('#around app-if-card')).toHaveCount(0);
        await page.locator('.toggle-around').click();
        await expect(page.locator('#around .card .body > .content')).toHaveText('projected 1');
        await expect(page.locator('#around .card .body > app-if-leaf .leaf')).toHaveText('leaf');
    });
});

test.describe('a conditional inside the children a component projects', () => {
    test('starts with nothing projected and the component drawn', async ({ page }) => {
        await expect(page.locator('#inside .card .head')).toHaveText('inside');
        await expect(page.locator('#inside .content')).toHaveCount(0);
    });

    test('shows its content where the component projects its children, when it turns true', async ({ page }) => {
        await page.locator('.toggle-inside').click();
        await expect(page.locator('#inside .card .body .content')).toHaveText('late 1');
        await expect(page.locator('#inside .content')).toHaveCount(1);
    });

    test('keeps it reactive, and takes it away and brings it back', async ({ page }) => {
        await page.locator('.toggle-inside').click();
        await page.locator('.bump').click();
        await expect(page.locator('#inside .card .body .content')).toHaveText('late 2');
        await page.locator('.toggle-inside').click();
        await expect(page.locator('#inside .content')).toHaveCount(0);
        await page.locator('.toggle-inside').click();
        await expect(page.locator('#inside .card .body .content')).toHaveText('late 2');
    });
});
