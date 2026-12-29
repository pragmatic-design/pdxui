import { test, expect, hydrated } from './fixture';

const url = '/components/pdx-code-scanner';
const basic = 'app-demo-comp-code-scanner-basic';
const stock = 'app-demo-comp-code-scanner-inventory';
const photo = 'app-demo-comp-code-scanner-photo';

test.describe('server markup', () => {
    test.use({ javaScriptEnabled: false });
    test('describes the camera and keeps the reference visible before hydration', async ({ page }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await expect(page.locator(basic)).toContainText('DAY-2027-1524');
        await expect(page.locator(basic).getByRole('button', { name: 'Start camera' })).toBeVisible();
        await expect(page.locator('video:visible')).toHaveCount(0);
    });
});

test('unsupported formats never prompt, accept manual entry, and keep the playground usable', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'BarcodeDetector', { value: undefined });
        navigator.mediaDevices.getUserMedia = async () => { throw Error('unexpected permission request'); };
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const pass = page.locator(basic);
    await pass.evaluate(el => el.setAttribute('dir', 'rtl'));
    await pass.getByRole('button', { name: 'Start camera' }).click();
    await expect(pass.locator('pdx-code-scanner')).toContainText('unavailable for this format');
    const field = pass.getByRole('textbox');
    await field.fill('DAY-2027-1524');
    await pass.getByRole('button', { name: 'Check pass' }).click();
    await expect(pass.getByRole('status').filter({ hasText: 'Morning' })).toBeVisible();
    await field.fill('unknown');
    await pass.getByRole('button', { name: 'Check pass' }).click();
    await expect(pass.locator('output')).toHaveText('Pass not found');
    await page.getByRole('button', { name: 'Open playground' }).click();
    await expect(page.locator('.pp-stage pdx-code-scanner')).toBeVisible();
});

test('selecting a photo twice never renders the decoded value as HTML or navigates', async ({ page }) => {
    const text = '<img src="https://example.org/scan">';
    await page.addInitScript(value => {
        let n = 0;
        Object.defineProperty(window, 'BarcodeDetector', { value: class {
            static async getSupportedFormats() { return ['qr_code']; }
            async detect(input: ImageBitmap) {
                if (!(input instanceof ImageBitmap) || !input.width) throw Error('expected a decoded photo');
                if (++n === 3) return [];
                const rawValue = n === 1 ? value : 'https://example.org/guide/shore';
                const code = { rawValue, format: 'qr_code' };
                return [code, code];
            }
        } });
    }, text);
    const visits: string[] = [];
    await page.route('https://example.org/**', route => {
        visits.push(route.request().url());
        return route.abort();
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const review = page.locator(photo);
    const file = review.locator('input[type=file]');
    const buffer = await review.screenshot();
    const image = { name: 'ticket.png', mimeType: 'image/png', buffer };
    await file.setInputFiles(image);
    await expect(review.locator('bdi')).toHaveText([text]);
    await expect(review.locator('img, a')).toHaveCount(0);
    await file.setInputFiles(image);
    await expect(review.locator('bdi')).toHaveText(['https://example.org/guide/shore']);
    await expect(review.getByRole('link')).toHaveAttribute('href', 'https://example.org/guide/shore');
    await file.setInputFiles(image);
    await expect(review.locator('pdx-code-scanner [role=status]')).toHaveText('No matching code found.');
    await expect(review.locator('bdi, a')).toHaveCount(0);
    expect(visits).toEqual([]);
});

test('continuous camera updates the pick list once per code and Escape shuts down the stream', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'BarcodeDetector', { value: class {
            static async getSupportedFormats() { return ['code_128']; }
            async detect(video: HTMLVideoElement) {
                if (!video.videoWidth) throw Error('missing frame');
                document.body.dataset.frames = String(Number(document.body.dataset.frames ?? 0) + 1);
                return [{ format: 'code_128', rawValue: 'A-07-14' }];
            }
        } });
        navigator.mediaDevices.getUserMedia = async constraints => {
            if (constraints?.audio !== false) throw Error('unexpected audio request');
            const canvas = document.createElement('canvas');
            const stream = canvas.captureStream();
            canvas.getContext('2d')!.fillRect(0, 0, 20, 20);
            Reflect.set(window, 'scanTrack', stream.getVideoTracks()[0]);
            return stream;
        };
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await hydrated(page);
    const list = page.locator(stock);
    expect(await page.evaluate(() => Reflect.has(window, 'scanTrack'))).toBe(false);
    await list.getByRole('button', { name: 'Start camera' }).click();
    await expect(list.locator('video')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Number(document.body.dataset.frames ?? 0))).toBeGreaterThan(2);
    await expect(list).toContainText('1 of 3 bins');
    await list.getByRole('button', { name: 'Stop' }).press('Escape');
    await expect(list.locator('video')).toBeHidden();
    expect(await page.evaluate(() => Reflect.get(window, 'scanTrack').readyState)).toBe('ended');
    await list.getByRole('button', { name: 'Linen towels' }).click();
    await expect(list).toContainText('2 of 3 bins');
    await list.getByRole('button', { name: 'Reset list' }).click();
    await expect(list).toContainText('0 of 3 bins');
});
