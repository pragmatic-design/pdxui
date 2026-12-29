// What the auth blocks (#1692) do that only a browser measures: login-split's brand panel sits beside
// the form on a wide screen and is gone on a phone, where the form takes the width. The payloads and the
// rules are the vitest's (packages/ui/tests/unit/blocks/); axe, Tab reach and the baselines are the
// block certification's.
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

test('login-split: the brand panel beside the form on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, 'login-split');
    const panel = page.locator(`${SCOPE} .login-panel`);
    await expect(panel).toBeVisible();
    const side = await page.locator(SCOPE).evaluate((root) => {
        const p = root.querySelector('.login-panel')!.getBoundingClientRect();
        const f = root.querySelector('pdx-form')!.getBoundingClientRect();
        return { beside: p.right <= f.left, sameRow: p.top < f.bottom && f.top < p.bottom };
    });
    expect(side, 'the panel is on the form\'s side').toEqual({ beside: true, sameRow: true });
});

// A block 360px wide, the narrowest common phone. login-otp's six code cells do not shrink (280px), and
// with a padding inside the card on top of the card's own they ran past a 390px screen (the site's
// phone check).
const PHONE = 360;
for (const block of ['login-centered', 'login-split', 'login-sso', 'login-otp', 'signup', 'password-reset']) {
    test(`${block}: fits a ${PHONE}px phone, nothing past its right edge`, async ({ page }) => {
        // The scenario page has margins of its own: the viewport is the block's width plus them.
        await page.setViewportSize({ width: 800, height: 700 });
        await open(page, block);
        const margins = 800 - (await page.locator(SCOPE).boundingBox())!.width;
        await page.setViewportSize({ width: PHONE + margins, height: 700 });
        expect((await page.locator(SCOPE).boundingBox())!.width).toBe(PHONE);
        const past = await page.locator(SCOPE).evaluate((root) => {
            const edge = root.getBoundingClientRect().right;
            return [...root.querySelectorAll('*')]
                .filter((el) => el.getBoundingClientRect().right > edge + 0.5)
                .map((el) => `${el.tagName.toLowerCase()}.${el.className} right=${Math.round(el.getBoundingClientRect().right)} > ${Math.round(edge)}`);
        });
        expect(past).toEqual([]);
    });
}

test('login-otp: the countdown runs, and its box keeps its width as the seconds go', async ({ page }) => {
    await open(page, 'login-otp');
    const timer = page.locator(`${SCOPE} [role="timer"]`);
    const before = { text: await timer.textContent(), width: (await timer.boundingBox())!.width };
    await expect(timer).not.toHaveText(before.text!, { timeout: 5000 });
    // The visual baseline masks this box: a box that narrowed as the seconds went would fail it.
    expect((await timer.boundingBox())!.width).toBe(before.width);
});

test('login-split: on a phone the panel is gone and the form takes the width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, 'login-split');
    await expect(page.locator(`${SCOPE} .login-panel`)).toBeHidden();
    const widths = await page.locator(SCOPE).evaluate((root) => ({
        block: root.getBoundingClientRect().width,
        form: root.querySelector('pdx-form')!.getBoundingClientRect().width,
    }));
    expect(widths.form, 'the form spans most of the screen').toBeGreaterThan(widths.block * 0.7);
});

for (const scheme of ['light', 'dark']) {
    test('login-sso names each logo and preserves its declared paint in ' + scheme, async ({ page }) => {
        await open(page, 'login-sso');
        await page.evaluate(value => document.documentElement.setAttribute('pdx-scheme', value), scheme);
        const logos = page.locator(SCOPE + ' .login-logo');
        await expect(logos).toHaveCount(9);
        for (const logo of await logos.all()) {
            await expect(logo).toBeVisible();
            await expect(logo.locator('..')).toHaveAccessibleName(/Continue with .+/);
        }
        const paints = await logos.evaluateAll(els => els.map(el => [...el.querySelectorAll('path')].map(path => {
            const css = getComputedStyle(path);
            return path.getAttribute('fill') === 'currentColor' && css.fill === css.color ? 'current' : css.fill;
        })));
        expect(paints).toEqual([
            ['rgb(66, 133, 244)'],
            ['rgb(242, 80, 34)', 'rgb(127, 186, 0)', 'rgb(0, 164, 239)', 'rgb(255, 185, 0)'],
            ['current'], ['current'], ['rgb(252, 109, 38)'], ['rgb(8, 102, 255)'],
            ['rgb(255, 0, 105)'], ['rgb(4, 103, 223)'], ['current'],
        ]);
    });
}
