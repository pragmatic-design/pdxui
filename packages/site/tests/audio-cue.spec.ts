import { test, expect } from './fixture';

// Silent PCM exercises the actual decoder and play promise without an external asset.
function silence() {
    const bytes = Buffer.alloc(44 + 800, 128);
    bytes.write('RIFF', 0);
    bytes.writeUInt32LE(bytes.length - 8, 4);
    bytes.write('WAVEfmt ', 8);
    bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20);
    bytes.writeUInt16LE(1, 22);
    bytes.writeUInt32LE(8000, 24);
    bytes.writeUInt32LE(8000, 28);
    bytes.writeUInt16LE(1, 32);
    bytes.writeUInt16LE(8, 34);
    bytes.write('data', 36);
    bytes.writeUInt32LE(800, 40);
    return bytes;
}

test('notification and preview share an opt-in player and revoke the local file', async ({ page }) => {
    const files: string[] = [], revoked: string[] = [];
    await page.exposeFunction('trackAudioUrl', (value: string, released: boolean) => {
        (released ? revoked : files).push(value);
    });
    await page.addInitScript(() => {
        const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
        const record = (window as Window & typeof globalThis & {
            trackAudioUrl(url: string, released: boolean): Promise<void>;
        }).trackAudioUrl;
        URL.createObjectURL = source => {
            const url = create(source);
            if (source instanceof Blob && source.type === 'audio/wav') void record(url, false);
            return url;
        };
        URL.revokeObjectURL = url => { revoke(url); void record(url, true); };
    });
    await page.goto('/components/pdx-toast', { waitUntil: 'networkidle' });
    const demo = page.locator('app-demo-comp-toast-sound');
    const status = demo.getByRole('status');
    const enabled = demo.getByRole('switch', { name: 'Enable sound' });
    const pick = demo.locator('input[type=file]');
    const testSound = demo.getByRole('button', { name: 'Test sound' });
    const notify = demo.getByRole('button', { name: 'Send notification' });
    await expect(enabled).toBeDisabled();
    await pick.setInputFiles({ name: 'local.wav', mimeType: 'audio/wav', buffer: silence() });
    await expect(testSound).toBeDisabled();
    await notify.click();
    await expect(page.getByText('A ticket has been assigned to you.', { exact: true }).first()).toBeVisible();
    await expect(status).toHaveText('Sound off');
    await enabled.click();
    await testSound.click();
    await expect(status).toHaveText('Playback started');
    await expect.poll(() => files.length).toBe(1);
    await demo.getByRole('button', { name: 'Stop' }).click();
    await expect(status).toHaveText('Stopped');
    await notify.click();
    await expect(status).toHaveText('Playback started');
    await enabled.click();
    await expect(status).toHaveText('Sound off');
    await expect(testSound).toBeDisabled();
    await pick.setInputFiles({ name: 'broken.wav', mimeType: 'audio/wav', buffer: Buffer.from('invalid') });
    await expect.poll(() => revoked).toContain(files[0]);
    await enabled.click();
    await notify.click();
    await expect(status).toHaveText('Sound unavailable');
    await expect(page.getByText('A ticket has been assigned to you.', { exact: true }).first()).toBeVisible();
});
