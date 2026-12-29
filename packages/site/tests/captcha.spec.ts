import { test, expect, hydrated } from './fixture';

const url = '/components/pdx-captcha';
const basic = 'app-demo-comp-captcha-basic';
const retry = 'app-demo-comp-captcha-retry';
const support = 'app-demo-comp-captcha-support';

test.describe('server markup', () => {
    test.use({ javaScriptEnabled: false });
    test('a generated page names both local verification methods before activation', async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await expect(page.locator(basic + ' [data-part=primary]')).toHaveText('Local challenge');
        await expect(page.locator(basic + ' [data-part=alternative]')).toHaveText('Use email');
        await expect(page.locator(basic + ' [data-part=surface]')).toBeEmpty();
    });
});

test('submitting an unverified request points to the verification method', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    const field = demo.locator('pdx-captcha');
    const submit = demo.getByRole('button', { name: 'Send request' });
    await submit.click();
    await expect(field).toHaveJSProperty('validationMessage', 'Choose a verification method.');
    await expect(demo.getByRole('button', { name: 'Local challenge' })).toBeFocused();
    await expect(demo.locator('output')).toBeEmpty();
    await demo.getByRole('button', { name: 'Use email' }).click();
    await submit.click();
    await expect(field).toHaveJSProperty('validationMessage', 'Verification in progress…');
    await expect(demo.locator('output')).toBeEmpty();
    await demo.getByRole('button', { name: 'Confirm demo link' }).click();
    await expect(field).toHaveJSProperty('validationMessage', '');
    await submit.click();
    await expect(demo.locator('output')).toContainText('Demo request accepted');
});

test('captcha submits exactly one proof and native reset clears both pending and ready challenges', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', req => {
        if (['xhr', 'fetch'].includes(req.resourceType()) && new URL(req.url()).origin !== new URL(page.url()).origin) requests.push(req.url());
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    const form = demo.locator('form');
    const capture = () => form.evaluate(el => {
        const form = el as HTMLFormElement;
        return [form.checkValidity(), ...Array.from(new FormData(form).entries())];
    });
    const main = demo.locator('[data-part=primary]');
    const reset = demo.getByRole('button', { name: 'Clear form' });
    await expect(main).toBeVisible();
    await expect.poll(capture).toEqual([false]);
    await main.click();
    await reset.click();
    await expect(demo.locator('[data-part=surface]')).toBeEmpty();
    await main.click();
    await demo.getByRole('button', { name: 'Complete demo challenge' }).click();
    await expect.poll(capture).toEqual([true, ['proof', 'local-challenge']]);
    await reset.click();
    await expect.poll(capture).toEqual([false]);
    await demo.getByRole('button', { name: 'Use email' }).click();
    await demo.getByRole('button', { name: 'Confirm demo link' }).click();
    await expect.poll(capture).toEqual([true, ['proof', 'local-email']]);
    await demo.getByRole('button', { name: 'Send request' }).click();
    await expect(demo.locator('output')).toContainText('Demo request accepted');
    await expect.poll(capture).toEqual([false]);
    expect(requests).toEqual([]);
});

test('captcha keyboard and RTL restore focus on Escape and reset when a fieldset disables the widget', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(basic);
    await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
    const main = demo.locator('[data-part=primary]');
    await main.focus();
    await main.press('Enter');
    const action = demo.getByRole('button', { name: 'Complete demo challenge' });
    await expect(action).toHaveCSS('direction', 'rtl');
    await expect(action).toBeInViewport({ ratio: 1 });
    await action.focus();
    await action.press('Escape');
    await expect(main).toBeFocused();
    await main.press('Space');
    await action.click();
    const group = demo.locator('fieldset');
    await group.evaluate(el => (el as HTMLFieldSetElement).disabled = true);
    await expect(main).toBeDisabled();
    await group.evaluate(el => (el as HTMLFieldSetElement).disabled = false);
    await expect(main).toHaveText('Local challenge');
    await expect.poll(() => demo.locator('form').evaluate(el => (el as HTMLFormElement).checkValidity())).toBe(false);
    expect(await group.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('captcha retries after a failed provider, expiry and server rejection', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(retry);
    const status = demo.locator('[data-part=status]');
    const run = demo.getByRole('button', { name: 'Run local check' });
    await run.click();
    await demo.getByRole('button', { name: 'Simulate failure' }).click();
    await expect(status).toContainText('failed');
    await run.click();
    await demo.getByRole('button', { name: 'Issue response' }).click();
    await expect(status).toContainText('ready');
    await demo.getByRole('button', { name: 'Expire response' }).click();
    await expect(status).toContainText('expired');
    const submit = demo.getByRole('button', { name: 'Try sending' });
    await expect(submit).toBeDisabled();
    await run.click();
    await demo.getByRole('button', { name: 'Issue response' }).click();
    await submit.click();
    await expect(demo.locator('output')).toContainText('rejected');
    await expect(submit).toBeDisabled();
    await run.click();
    await demo.getByRole('button', { name: 'Issue response' }).click();
    await submit.click();
    await expect(demo.locator('output')).toContainText('accepted');
});

test('captcha integrates with the model form and keeps proofs out of the draft and the playground source', async ({ page }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const demo = page.locator(support);
    const subject = demo.getByRole('textbox');
    await subject.fill('Travel documents');
    await demo.getByRole('button', { name: 'Preview email link' }).click();
    await demo.getByRole('button', { name: 'Send to support' }).click();
    await expect(demo.locator('output')).toContainText('Travel documents');
    await expect(demo.locator('output')).not.toContainText('local-support');
    await expect(subject).toHaveValue('Travel documents');
    await expect(demo.getByRole('button', { name: 'Send to support' })).toBeDisabled();
    await page.getByRole('button', { name: 'Open playground' }).click();
    const preview = page.locator('.pp-stage pdx-captcha');
    await preview.getByRole('button', { name: 'Simulate verification' }).click();
    await expect(preview.locator('[data-part=status]')).toContainText('ready');
    await expect(preview.getByRole('button', { name: 'Reset' })).toBeVisible();
});
