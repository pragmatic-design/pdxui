import { test, expect, hydrated } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/components/pdx-speech-button', { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    await expect(page.locator('app-demo-comp-speech-button-basic pdx-speech-button')).toBeVisible();
});

test('finishes into a selection, does not overwrite a concurrent edit and cancels with Escape', async ({ page }) => {
    const demo = page.locator('app-demo-comp-speech-button-basic');
    const field = demo.getByRole('textbox');
    const trigger = demo.locator('[data-part=trigger]');
    await field.fill('Room 201');
    await field.evaluate(el => (el as HTMLInputElement).setSelectionRange(5, 8));
    await trigger.focus();
    await page.keyboard.press('Space');
    await expect(demo.locator('[data-part=preview]')).toHaveText('30');
    await expect(field).toHaveValue('Room 201');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('Room 305');
    await expect(field).toBeFocused();
    expect(await field.evaluate(el => (el as HTMLInputElement).selectionStart)).toBe(8);
    await trigger.click();
    await field.fill('Room 302');
    await trigger.click();
    await expect(field).toHaveValue('Room 302');
    await expect(demo.getByRole('status')).toContainText('Field changed');
    await trigger.click();
    await page.keyboard.press('Escape');
    await expect(demo.getByRole('status')).toContainText('cancelled');
    await expect(field).toHaveValue('Room 302');
});

test('starts the browser engine only after explicit choice, recovers from denial and releases on removal', async ({ page }) => {
    const demo = page.locator('app-demo-comp-speech-button-notes');
    const field = demo.getByRole('textbox');
    const trigger = demo.locator('[data-part=trigger]');
    await page.evaluate(() => {
        let calls = 0;
        Object.assign(window, { SpeechRecognition: class {
            onerror?: (event: { error: string }) => void;
            start() {
                document.body.dataset.speech = String(++calls);
                if (calls === 1) this.onerror?.({ error: 'not-allowed' });
            }
            abort() { document.body.dataset.aborted = String(calls); }
        } });
    });
    await trigger.click();
    await trigger.click();
    await expect(field).toHaveValue('Leave the key at reception.');
    await expect(page.locator('body')).not.toHaveAttribute('data-speech');
    await demo.getByRole('switch').click();
    await expect(page.locator('body')).not.toHaveAttribute('data-speech');
    await trigger.click();
    await expect(demo.getByRole('status')).toContainText('Microphone access denied');
    await field.fill('Typed after denial');
    await trigger.click();
    await expect(page.locator('body')).toHaveAttribute('data-speech', '2');
    await trigger.evaluate(el => el.closest('pdx-speech-button')!.remove());
    await expect(page.locator('body')).toHaveAttribute('data-aborted', '2');
    await expect(field).toHaveValue('Typed after denial');
});

test.describe('phone', () => {
    test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

    test('prepares an RTL draft in Chat and leaves sending to the user', async ({ page }) => {
        const demo = page.locator('app-demo-comp-speech-button-chat');
        await demo.evaluate(el => el.setAttribute('dir', 'rtl'));
        const trigger = demo.locator('[data-part=trigger]');
        await trigger.tap();
        await expect(demo.locator('[data-part=preview]')).toBeVisible();
        const bounds = await trigger.boundingBox();
        expect(bounds!.width).toBeGreaterThanOrEqual(44);
        expect(bounds!.height).toBeGreaterThanOrEqual(44);
        await demo.locator('[data-part=discard]').tap();
        const input = demo.getByRole('textbox');
        await expect(input).toHaveValue('');
        await trigger.tap();
        await trigger.tap();
        await expect(input).toHaveValue('I will arrive at noon.');
        await expect(demo.locator('[data-role=user]')).toHaveCount(0);
        await demo.locator('[data-command=send]').tap();
        await expect(demo.locator('[data-role=user]')).toHaveCount(1);
        expect(await demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    });
});
