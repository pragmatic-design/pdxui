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
