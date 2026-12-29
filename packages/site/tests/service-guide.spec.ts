import { test, expect, hydrated } from './fixture';

const topics = {
    context: ['context', 'collectDisposers'],
    commands: ['mutation', 'createHistory', 'createToastQueue', 'matchesPrimaryShortcut', 'createAudioCue'],
    motion: ['motion'],
    drag: ['onSwipe'],
    forms: ['createDraftSaver', 'formIssues', 'validateFormGroup', 'guardUnsavedWork'],
    browser: ['useOnline', 'useStorage', 'useClipboard', 'useIdle', 'responsive', 'viewport'],
    network: ['createOutbox', 'createRevisionFeed'],
    transfers: ['createChunkTransfer', 'downloadFile'],
    search: ['store', 'createCache', 'currentQuery', 'useQuery', 'mutation'],
    access: ['createAuthStore', 'createPermissions', 'signal'],
    presentation: ['setTheme', 'createFormatter'],
    focus: ['focusGroup'],
    overlay: ['createPortal'],
    tour: ['createTour'],
    assistance: ['createAssistant'],
};

for (const [pageName, names] of Object.entries(topics)) {
    test('API and lifecycle at phone width on ' + pageName, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 780 });
        await page.goto('/infra/' + pageName, { waitUntil: 'domcontentloaded' });
        await hydrated(page);
        await expect(page.locator('[data-service-problem]')).toBeVisible();
        await expect(page.locator('[data-service-choice]')).toBeVisible();
        const guide = page.locator('[data-service-guide]');
        await guide.locator('summary').press('Enter');
        await expect(guide.locator('[data-service-api]')).toHaveCount(names.length);
        for (const name of names) {
            const topic = guide.locator('[data-service-api="' + name + '"]');
            await expect(topic.locator('p')).toBeVisible();
            await expect(topic.locator('code').first()).toContainText(name);
            expect(await topic.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        }
    });
}
