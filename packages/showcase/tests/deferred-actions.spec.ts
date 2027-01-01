import { test, expect } from './fixture';
import { dynamicAsset } from './dynamic-asset';
import { preparedBytes } from './prepared-budget';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

test('a failed screen dictionary offers recovery without leaving the splash up', async ({ page }) => {
    let failed = false;
    await page.route(dynamicAsset('src/locales/en/tickets.json'), async route => {
        const response = await route.fetch();
        if (!failed && (await response.text()).includes('Every ticket, to filter')) {
            failed = true;
            return route.abort();
        }
        await route.fulfill({ response });
    });
    await page.goto('/tickets');
    await expect.poll(() => failed).toBe(true);
    await page.getByRole('button', { name: 'Reload' }).click({ timeout: 5000 });
    await expect(page.locator('[data-test="tickets"]')).toBeVisible();
});

for (const [part, selector, panel] of [
    ['grid-filter-popover', '.pdx-dg-filter-icon', '.pdx-dg-fp-title'],
    ['grid-column-menu', '.pdx-dg-toolbar-btn[title="Columns"]', '.pdx-dg-col-menu'],
    ['create-dialog', '[data-test="new"]', '[data-test="create-submit"]'],
]) {
    const source = part === 'create-dialog' ? 'src/tickets/create-dialog.pdx' : `../ui/src/data-grid/${part}.ts`;
    test('Escape cancels the pending opening of ' + part, async ({ page }) => {
        let resume!: () => void;
        let requested = false;
        const gate = new Promise<void>(resolve => { resume = resolve; });
        await page.route(dynamicAsset(source), async route => {
            requested = true;
            await gate;
            await route.continue();
        });
        await page.goto('/tickets', { waitUntil: 'domcontentloaded' });
        try {
            await page.locator(selector).first().click();
            await expect.poll(() => requested).toBe(true);
            await page.keyboard.press('Escape');
        } finally {
            resume();
        }
        await page.waitForLoadState('networkidle');
        await expect(page.locator(panel).first()).not.toBeVisible();
        await page.locator(selector).first().click();
        await expect(page.locator(panel).first()).toBeVisible();
    });

    test('a failed chunk can be recovered on demand: ' + part, async ({ page }) => {
        let failed = false;
        const errors: string[] = [];
        page.on('pageerror', err => errors.push(err.message));
        await page.route(dynamicAsset(source), route => {
            if (failed) return route.continue();
            failed = true;
            return route.abort();
        });
        await page.goto('/tickets');
        const trigger = page.locator(selector).first();
        await trigger.click();
        await expect.poll(() => failed).toBe(true);
        await expect(page.locator('[data-test="tickets"]')).toBeVisible();
        const recovery = page.locator(part === 'create-dialog' ? '[role="alert"]' : '#load-failed');
        await recovery.getByRole('button', { name: /Reload/ }).click();
        await expect(recovery).not.toBeVisible();
        await trigger.click();
        await expect(page.locator(panel).first()).toBeVisible();
        if (part === 'create-dialog') {
            const dialog = page.locator('[data-test="create-dialog"] .pdx-dialog-panel');
            await dialog.locator('input[name="subject"]').fill('Recovery after an interrupted load');
            await dialog.locator('input[name="customer"]').fill('Northwind');
            await dialog.getByRole('button', { name: /create/i }).click();
            await expect(page.locator('[data-test="total"]')).toHaveText('37 matching');
        }
        expect(errors).toEqual([]);
    });
}

test('an interrupted export can be downloaded after recovery', async ({ page }) => {
    await page.route(dynamicAsset('../ui/src/data-grid/grid-export.ts'), route => route.abort(), { times: 1 });
    await page.goto('/tickets');
    const exportCsv = async () => {
        await page.locator('[data-test="grid"] [data-grid-export]').click();
        await page.getByRole('menuitem', { name: 'CSV (.csv)', exact: true }).click();
    };
    await exportCsv();
    await page.locator('#load-failed button').click();
    await expect(page.locator('#load-failed')).not.toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), exportCsv()]);
    expect(await download.failure()).toBeNull();
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
});

test('a late Italian dictionary cannot override a newer English choice', async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const italian = dynamicAsset('src/locales/it.ts');
    await page.route(italian, async route => {
        await pending;
        await route.continue();
    });
    const choose = async (lang: string) => {
        await page.locator('[data-test="login-locale"] button[aria-haspopup=menu]').click();
        await page.locator('.pdx-dropdown-menu-panel [role=menuitemradio][lang=' + lang + ']').click();
        await expect(page.locator('.pdx-dropdown-menu-panel')).toHaveCount(0);
    };
    await page.goto('/login');
    const before = await page.locator('h1').innerText();
    const response = page.waitForResponse(italian);
    try {
        await Promise.all([page.waitForRequest(italian), choose('it')]);
        await choose('en');
    } finally {
        release();
    }
    await (await response).finished();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-locale-loaded', 'en');
    await expect(page.locator('h1')).toHaveText(before);
});

for (const create of [true, false]) {
    test('Ticket prepares without mounting or fetching code on first ' + (create ? 'create' : 'edit'), async ({ page }) => {
        await page.goto('/tickets');
        const grid = page.locator('[data-test="grid"]');
        await expect(grid.locator('[role="gridcell"]').first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        await expect(page.locator('app-create-dialog, [data-test="record-drawer"]')).toHaveCount(0);
        const requests: string[] = [];
        page.on('request', r => { if (/\.(js|css)$/.test(r.url())) requests.push(r.url()); });
        if (create) {
            await page.locator('[data-test="new"] button').click();
            await expect(page.locator('[data-test="create-dialog"] input[name="subject"]')).toBeVisible();
        } else {
            const row = grid.locator('[role=row]').filter({ has: page.locator('[role=gridcell]') }).first();
            await row.getByRole('button', { name: /open/i }).click();
            await expect(page.getByRole('dialog', { name: 'Edit' }).locator('input[name=customer]')).toBeVisible();
        }
        expect(requests).toEqual([]);
    });
}

for (const path of ['/tickets', '/customers']) {
    test(path + ' prepares its text and select forms without unrelated controls', async ({ page }) => {
        const assets: string[] = [];
        page.on('request', request => {
            const file = new URL(request.url()).pathname;
            if (/^\/assets\/[\w.-]+\.(js|css)$/.test(file)) assets.push(file);
        });
        await page.goto(path);
        await expect(page.locator('[data-test="grid"] [role="gridcell"]').first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        const registered = await page.evaluate(() => [
            'pdx-auto-form', 'pdx-edit-drawer', 'pdx-input', 'pdx-select',
            'pdx-file-upload', 'pdx-rating', 'pdx-color-picker', 'pdx-wizard', 'pdx-tag-input',
        ].filter(tag => customElements.get(tag)));
        expect(registered).toEqual(['pdx-auto-form', 'pdx-edit-drawer', 'pdx-input', 'pdx-select']);
        // Exporting a local spreadsheet only needs saveBlob. Fetching the upload and
        // download transports belongs to a screen that actually transfers files.
        for (const asset of assets.filter(file => file.endsWith('.js'))) {
            const map: { sources: string[] } = JSON.parse(readFileSync(new URL('../dist' + asset + '.map', import.meta.url), 'utf8'));
            expect(map.sources, asset).not.toContainEqual(expect.stringMatching(/\/core\/src\/http\/upload\.ts$/));
        }
        const bytes = assets.reduce((sum, file) =>
            sum + gzipSync(readFileSync(new URL('../dist' + file, import.meta.url))).length, 0);
        expect(bytes).toBeGreaterThan(0);
        expect(bytes).toBeLessThanOrEqual(path === '/tickets' ? preparedBytes.tickets : preparedBytes.customers);
    });
}

test('a later form with other field types registers its own controls in the same document', async ({ page }) => {
    await page.goto('/tickets');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
        if (!customElements.get('pdx-auto-form') || customElements.get('pdx-rating')) throw Error('expected the basic form first');
        history.pushState(null, '', '/employees/1/contracts');
        dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.locator('[data-test="contracts"]')).toBeVisible();
    await page.locator('[data-test="contract-add"] button').click();
    const dialog = page.locator('[data-test="contract-dialog"] .pdx-dialog-panel');
    await expect(dialog.locator('pdx-number-input input').first()).toBeVisible();
    await expect(dialog.locator('pdx-date-picker input').first()).toBeVisible();
    // The form's schema is closed, so it brings the controls of its own field types and no other: it
    // was read as an open one, which registered every control, the rating with them.
    expect(await page.evaluate(() => ['pdx-number-input', 'pdx-date-picker', 'pdx-select'].every((tag) => !!customElements.get(tag)))).toBe(true);
    expect(await page.evaluate(() => !!customElements.get('pdx-wizard'))).toBe(false);
});

for (const saveData of [false, true]) {
    test('a failed dialog stylesheet cannot open an unstyled editor, Save-Data ' + saveData, async ({ page }) => {
        if (saveData) await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
        const sheet = /\/assets\/create-dialog-[\w-]+\.css$/;
        let failed = false;
        await page.route(sheet, route => {
            failed = true;
            return route.abort();
        });
        await page.goto('/tickets');
        await page.waitForLoadState('networkidle');
        await page.locator('[data-test="new"] button').click();
        await expect.poll(() => failed).toBe(true);
        const alert = page.locator('[role="alert"]');
        await expect(alert.getByRole('button', { name: /Reload/ })).toBeVisible();
        const field = page.locator('[data-test="create-dialog"] input[name="subject"]');
        await expect(field).toHaveCount(0);
        await page.unroute(sheet);
        const restored = page.waitForResponse(r => sheet.test(r.url()) && r.ok());
        await alert.getByRole('button', { name: /Retry/ }).click();
        await restored;
        await expect(field).toBeVisible();
        expect(await page.evaluate(() => Array.from(document.styleSheets)
            .some(s => s.href?.includes('/create-dialog-')))).toBe(true);
    });
}
