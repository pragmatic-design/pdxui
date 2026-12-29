import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// What belongs to the pdf.js engine alone, beyond the contract (conformance.pdfjs.spec.ts): how it is
// loaded, where it parses, and where a build puts it.

async function open(page: Page): Promise<void> {
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/**
 * The URLs the page requests from now on. Requests, not the performance timeline: the dev server
 * serves every module on its own, past the 250 resource entries a browser keeps by default, and an
 * entry over that is dropped although its file was fetched.
 */
function recordRequests(page: Page): string[] {
    const urls: string[] = [];
    page.on('request', (r) => { urls.push(r.url()); });
    return urls;
}

// pdf.js's own module: `pdfjs-dist` under the dev server, a `pdf-<hash>.js` chunk in a build.
const PDFJS = /pdfjs-dist|\/pdf-[\w-]{6,}\.js$/;

test('pdf.js is fetched on the first load(), not with the page, and parses in a worker', async ({ page }) => {
    const fetched = recordRequests(page);
    await open(page);
    expect(fetched.filter((u) => PDFJS.test(u) || u.includes('pdf-worker'))).toEqual([]);

    const pages = await page.evaluate(async () => {
        const doc = await window.pdfTest.engines.pdfjs().load(window.pdfTest.threePagesPdf());
        return doc.pageCount;
    });
    expect(pages).toBe(3);
    const after = [...fetched];
    expect(after.some((u) => PDFJS.test(u)), after.join('\n')).toBe(true);
    expect(after.some((u) => u.includes('pdf-worker')), after.join('\n')).toBe(true);
});

test('a failed worker rejects every pending viewer and the next open retries', async ({ page }) => {
    await open(page);
    const worker = /\/pdf-worker[.-]/;
    let attempts = 0;
    await page.route(worker, route => {
        attempts++;
        return route.abort();
    });
    await page.evaluate(() => {
        void Promise.allSettled([window.pdfTest.viewer(400), window.pdfTest.viewer(400)]).then(results => {
            document.body.dataset.failed = String(results.filter(r => r.status === 'rejected').length);
        });
    });
    await expect(page.locator('body')).toHaveAttribute('data-failed', '2');
    expect(attempts).toBe(1);
    await expect(page.locator('pdx-pdf-viewer [role=alert]')).toHaveCount(2);
    await page.unroute(worker);
    await page.evaluate(async () => { await window.pdfTest.viewer(400); });
    await expect(page.locator('pdx-pdf-viewer').last().locator('canvas').first()).toBeVisible();
});

test('worker loss after open rejects pending and subsequent reads and allows a new document', async ({ page }) => {
    await open(page);
    const observed = await page.evaluate(async () => {
        const original = window.Worker;
        const workers: Worker[] = [];
        window.Worker = class extends original {
            constructor(url: URL | string, options?: WorkerOptions) {
                super(url, options);
                workers.push(this);
            }
        };
        try {
            const engine = window.pdfTest.engines.pdfjs();
            const doc = await engine.load(window.pdfTest.threePagesPdf());
            const reading = doc.pageSize(2);
            workers[0].dispatchEvent(new ErrorEvent('error', { message: 'lost parser' }));
            void Promise.allSettled([reading, doc.pageSize(3), doc.textRuns!(1), doc.outline!(), doc.destroy()])
                .then(results => {
                    document.body.dataset.settled = results.map(r => r.status).join(',');
                });
            const replacement = await engine.load(window.pdfTest.threePagesPdf());
            const size = await replacement.pageSize(1);
            await replacement.destroy();
            return { workers: workers.length, width: size.width };
        } finally { window.Worker = original; }
    });
    expect(observed.workers).toBe(2);
    expect(observed.width).toBeGreaterThan(0);
    await expect(page.locator('body')).toHaveAttribute('data-settled', 'rejected,rejected,rejected,rejected,fulfilled');
});

test('a parser crash leaves a concurrent document readable', async ({ page }) => {
    await open(page);
    const result = await page.evaluate(async () => {
        const original = window.Worker;
        const workers: Worker[] = [];
        window.Worker = class extends original {
            constructor(url: URL | string, options?: WorkerOptions) {
                super(url, options);
                workers.push(this);
            }
        };
        try {
            const engine = window.pdfTest.engines.pdfjs();
            const [a, b] = await Promise.all([engine.load(window.pdfTest.threePagesPdf()), engine.load(window.pdfTest.threePagesPdf())]);
            workers[0].dispatchEvent(new ErrorEvent('error', { message: 'parser fault' }));
            const reads = await Promise.allSettled([a.pageSize(2), b.pageSize(2)]);
            await Promise.all([a.destroy(), b.destroy()]);
            return reads.map(r => r.status);
        } finally { window.Worker = original; }
    });
    expect(result).toEqual(['rejected', 'fulfilled']);
});

// The conformance suite skips a capability an engine does not declare; pdf.js has these, so a skip
// there would be a capability lost, and this says so.
test('pdf.js declares the capabilities it has: text runs and the outline', async ({ page }) => {
    await open(page);
    const has = await page.evaluate(async () => {
        const doc = await window.pdfTest.engines.pdfjs().load(window.pdfTest.threePagesPdf());
        return { textRuns: typeof doc.textRuns, outline: typeof doc.outline };
    });
    expect(has).toEqual({ textRuns: 'function', outline: 'function' });
});

// The built page's chunks, read from disk: pdf.js is in a chunk of its own, never in the entry. The
// marker is the one packages/showcase/tests/no-pdf-engine.spec.ts looks for in an app WITHOUT the
// engine; here it is shown to be present where pdf.js is, so its absence there means something.
test('the build keeps pdf.js out of the entry, in a chunk that carries the marker', async ({}, info) => {
    test.skip(info.project.name !== 'build', 'reads the production build');
    const dist = resolve(dirname(fileURLToPath(import.meta.url)), 'app', 'dist');
    const entry = /src="\/assets\/([^"]+\.js)"/.exec(readFileSync(resolve(dist, 'index.html'), 'utf8'))?.[1];
    expect(entry, 'no entry script in the built page').toBeTruthy();
    const read = (f: string) => readFileSync(resolve(dist, 'assets', f), 'utf8');
    const carrying = readdirSync(resolve(dist, 'assets')).filter((f) => f.endsWith('.js') && read(f).includes('GlobalWorkerOptions'));
    expect(carrying.length, 'no chunk carries the marker').toBe(1);
    expect(carrying).not.toContain(entry);
});
