/**
 * A removed component is collected: no instance of any @pdxui/ui component outlives its removal (#865).
 *
 * The `component-mount` scenario (`scenarios/component-mount/`, built by `scenarios-build.ts`) mounts
 * 100 of a tag at a time and removes them. Here every tag of the library's manifest gets its own page:
 * a warm-up, then ROUNDS mounts of 100, a forced garbage collection, and the count of objects whose
 * prototype chain holds the tag's own class (`Runtime.queryObjects`). That is the number of live
 * instances, attached or not, and the page holds none attached after a mount.
 *
 * A count, not a heap size: an instance is either collected or it is not, so a row does not depend on
 * how busy the machine is. Kilobytes are printed beside it, for whoever reads a row that retains.
 *
 * A tag in RETAINED is known to keep its instances, for the reason its issue gives. Its row passes
 * while it still does, and fails once it no longer does, so the list cannot outlive the fix.
 */
import { closeScenarioServer } from './static-site';
import { test, expect, type Page } from './fixture';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { scenarioDist } from './scenarios-build';
import { retainerPath } from './retainer-path';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/** A static server over the scenario's build: module scripts do not load from file://. */
function serve(dir: string): Promise<{ url: string; server: Server }> {
    const server = createServer((req, res) => {
        const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
        const file = join(dir, path === '/' || path === '\\' ? 'index.html' : path);
        if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
    });
    return new Promise((done) => server.listen(0, '127.0.0.1', () => {
        done({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, server });
    }));
}

/** Every tag the library declares, from its manifest: a component added there gets a row by arriving. */
const manifestPath = resolve(fileURLToPath(import.meta.url), '..', '..', '..', 'ui', 'custom-elements.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { modules: { declarations?: { tagName?: string }[] }[] };
const TAGS = manifest.modules.flatMap((m) => (m.declarations ?? []).flatMap((d) => (d.tagName ? [d.tagName] : []))).sort();

/** Mounts of 100 before the count: the first mounts' one-time allocations are not what is measured. */
const WARM_UP = 2;
const ROUNDS = 5;
const INSTANCES = 100;

/**
 * Tags known to keep their removed instances, and the issue that says why. Measured 2026-11-05: 25 of
 * 114 at first; 19 of them through `uiAttr`, which held each `read` function strongly, and
 * `pdx-select` through a function binding of `html` that did not own its template's effects, `pdx-col`
 * and `pdx-form-field` through a global listener never removed, `pdx-carousel` and `pdx-rich-text`
 * through a `[data-part] + [data-part]` rule that made Chromium keep their detached root (see
 * `core/tests/design-sibling-attribute.test.ts`), and `pdx-error-boundary` through the owner resolver
 * that kept the first boundary's closure. None of them do any more, so the list is empty (#881).
 */
const RETAINED: Record<string, string> = {};

/** Live instances of `tag` after a forced GC, and the used heap in KB. */
async function liveInstances(page: Page, tag: string): Promise<{ live: number; heapKb: number }> {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const { result: proto } = await cdp.send('Runtime.evaluate', { expression: `customElements.get(${JSON.stringify(tag)}).prototype` });
    const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId! });
    const { result } = await cdp.send('Runtime.callFunctionOn', {
        objectId: objects.objectId!,
        functionDeclaration: 'function () { return this.length; }',
        returnByValue: true,
    });
    const heapKb = Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1024);
    await cdp.detach();
    return { live: result.value as number, heapKb };
}

let site: { url: string; server: Server };
test.beforeAll(async () => { site = await serve(scenarioDist('component-mount')); });
test.afterAll(async () => { await closeScenarioServer(site.server); });

test('the scenario registers every tag of the manifest', async ({ page }) => {
    await page.goto(site.url);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true);
    const missing = await page.evaluate((tags) => tags.filter((t) => !customElements.get(t)), TAGS);
    expect(TAGS.length, 'the manifest lists no tag').toBeGreaterThan(100);
    expect(missing, 'tags in custom-elements.json the library does not register').toEqual([]);
});

test('the annotation panel loads when a crop-only editor enables annotation', async ({ page }) => {
    await page.goto(site.url);
    await page.waitForFunction(() => customElements.get('pdx-image-editor') !== undefined);
    await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        document.body.append(Object.assign(document.createElement('pdx-image-editor'), {
            tools: ['crop'], src: canvas.toDataURL(),
        }));
    });
    await expect(page.locator('[data-tool=crop]')).toBeEnabled();
    expect(await page.evaluate(() => !!customElements.get('pdx-image-editor-annotate-panel'))).toBe(false);
    await page.evaluate(() => {
        Object.assign(document.querySelector('pdx-image-editor')!, { tools: ['crop', 'annotate'] });
    });
    await page.locator('[data-tool=annotate]').click();
    await expect(page.locator('[data-part=annotateKind]')).toHaveCount(7);
});

test('the first mention after a cold start uses the latest query', async ({ page }) => {
    await page.goto(site.url);
    await page.waitForFunction(() => customElements.get('pdx-rich-text') !== undefined);
    await page.evaluate(() => {
        document.body.append(Object.assign(document.createElement('pdx-rich-text'), {
            mentionSource: [{ id: '1', label: 'Mara Rossi' }, { id: '2', label: 'Marco Bianchi' }, { id: '3', label: 'Luca Verdi' }],
        }));
    });
    await page.locator('.pdx-rt-content').click();
    await page.keyboard.type('Hi @ma');
    await expect(page.locator('.pdx-rt-suggestions [role=option]')).toHaveText(['Mara Rossi', 'Marco Bianchi']);
});

for (const virtualScroll of [false, true]) {
    test(`an edited text cell keeps focus, selection and the current record (virtual ${virtualScroll})`, async ({ page }) => {
        await page.goto(site.url);
        await page.waitForFunction(() => !!customElements.get('pdx-data-grid'));
        await page.evaluate(virtual => {
            const data = Array.from({ length: virtual ? 10_000 : 100 }, (_, id) => ({ id, name: 'Name ' + id }));
            const grid = Object.assign(document.createElement('pdx-data-grid'), {
                columns: [{ field: 'name', header: 'Name' }], data, virtualScroll: virtual, selection: 'multiple',
            });
            grid.addEventListener('pdx-row-click', e => { grid.dataset.clicked = (e as CustomEvent).detail.row.name; });
            document.body.append(grid);
        }, virtualScroll);
        const row = page.locator('pdx-data-grid [data-row-id="1"]');
        const cell = row.locator('[data-field=name]');
        await row.locator('input[type=checkbox]').check();
        await expect(row).toHaveAttribute('aria-selected', 'true');
        await cell.focus();
        await expect(cell).toBeFocused();
        await cell.evaluate(el => {
            const grid = el.closest('pdx-data-grid') as HTMLElement & { data: { id: number; name: string }[] };
            grid.data = grid.data.map(r => r.id === 1 ? { ...r, name: 'New name' } : r);
        });
        await expect(cell).toHaveText('New name');
        await expect(cell).toBeFocused();
        await expect(row).toHaveAttribute('aria-selected', 'true');
        await expect(row.locator('input[type=checkbox]')).toBeChecked();
        await cell.click();
        await expect(page.locator('pdx-data-grid')).toHaveAttribute('data-clicked', 'New name');
    });
}

test('removing an opening overlay leaves Escape and scroll with the underlying dialog', async ({ page }) => {
    await page.goto(site.url);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true);
    for (const tag of ['pdx-dialog', 'pdx-alert-dialog', 'pdx-bottom-sheet', 'pdx-drawer']) {
        for (const frames of [0, 1, 3]) {
            const lower = page.locator('pdx-dialog#lower');
            await page.evaluate(() => {
                document.body.append(Object.assign(document.createElement('pdx-dialog'), { open: true, id: 'lower' }));
            });
            await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
            await page.evaluate(async ({ tag, frames }) => {
                const upper = document.body.appendChild(Object.assign(document.createElement(tag), { open: true }));
                for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame);
                upper.remove();
                // Let an opening callback that survived the removal reach its frame.
                await new Promise(requestAnimationFrame);
                await new Promise(requestAnimationFrame);
            }, { tag, frames });
            await expect(lower).toHaveJSProperty('open', true);
            await page.keyboard.press('Escape');
            await expect(lower).toHaveJSProperty('open', false);
            await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('');
            await lower.evaluate(el => el.remove());
        }
    }
});

test('RETAINED names only tags of the manifest', () => {
    expect(Object.keys(RETAINED).filter((t) => !TAGS.includes(t))).toEqual([]);
});

// #937: a row once counted a live round under the gate's load, and nothing it kept said what held it.
// A row that counts a live instance now attaches the retainer path of one, read from a heap snapshot.
// Here an instance is kept on purpose by a global, and the path must name that global.
test('the retainer path of a kept instance names what keeps it', async ({ page }) => {
    await page.goto(site.url);
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true);
    await page.evaluate(() => { (window as unknown as { __keptOnPurpose: Element }).__keptOnPurpose = document.createElement('pdx-badge'); });
    expect((await liveInstances(page, 'pdx-badge')).live).toBe(1);
    const path = await retainerPath(page, 'pdx-badge');
    await test.info().attach('retainer path of the kept pdx-badge', { body: path, contentType: 'text/plain' });    expect(path).toContain('__keptOnPurpose');
    expect(path.split('\n').at(-1)).toContain('pdx-badge');
});

test.describe('a removed component is collected', () => {
    for (const tag of TAGS) {
        const known = RETAINED[tag];
        test(known ? `${tag} still keeps its instances (${known})` : `${tag} keeps no instance`, async ({ browser }) => {
            const page = await browser.newPage();
            await page.goto(site.url);
            await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready === true);
            const mount = () => page.evaluate(({ t, n }) => (window as unknown as { __mount(t: string, n: number): Promise<number> }).__mount(t, n), { t: tag, n: INSTANCES });
            for (let i = 0; i < WARM_UP; i++) await mount();
            const before = await liveInstances(page, tag);
            for (let i = 0; i < ROUNDS; i++) await mount();
            const after = await liveInstances(page, tag);
            // A row that counts a live instance, unexpectedly, attaches what holds one (#937). It still
            // fails below: the path is the data for the fix, not a reason to pass.
            if (!known && after.live > 0) {
                await test.info().attach(`retainer path of a live ${tag}`, { body: await retainerPath(page, tag), contentType: 'text/plain' });
            }
            await page.close();

            const mounted = (WARM_UP + ROUNDS) * INSTANCES;
            const perInstanceKb = (after.heapKb - before.heapKb) / (ROUNDS * INSTANCES);
            console.log(`[scenario] ${tag}: ${after.live} of ${mounted} instances live after removal, ${perInstanceKb.toFixed(2)} KB per instance`);
            if (known) {
                expect(after.live, `${tag} no longer keeps its instances: take it out of RETAINED, and say so on ${known}`).toBeGreaterThan(0);
            } else {
                expect(after.live, `${tag}: ${after.live} of ${mounted} removed instances are still alive after a GC`).toBe(0);
            }
        });
    }
});
