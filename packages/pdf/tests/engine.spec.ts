import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The pdf.js adapter on the three-page fixture (tests/fixtures/three-pages.ts), in both projects of
// the config: the source under the dev server, `dist/` in a production build.

async function open(page: Page): Promise<void> {
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

/** The URLs the page has fetched so far, as the browser lists them. */
function fetched(page: Page): Promise<string[]> {
    return page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
}

// pdf.js's own module: `pdfjs-dist` under the dev server, a `pdf-<hash>.js` chunk in a build.
const PDFJS = /pdfjs-dist|\/pdf-[\w-]{6,}\.js$/;

test('pdf.js is fetched on the first load(), not with the page, and parses in a worker', async ({ page }) => {
    await open(page);
    expect((await fetched(page)).filter((u) => PDFJS.test(u) || u.includes('pdf-worker'))).toEqual([]);

    const pages = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        return doc.pageCount;
    });
    expect(pages).toBe(3);
    const after = await fetched(page);
    expect(after.some((u) => PDFJS.test(u)), after.join('\n')).toBe(true);
    expect(after.some((u) => u.includes('pdf-worker')), after.join('\n')).toBe(true);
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

test('each page has its size in points, its own rotation applied', async ({ page }) => {
    await open(page);
    const sizes = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        return Promise.all([1, 2, 3].map((n) => doc.pageSize(n)));
    });
    expect(sizes).toEqual([
        { width: 595, height: 842 },
        { width: 792, height: 612 },
        // /Rotate 90: what a reader sees, not the MediaBox.
        { width: 842, height: 595 },
    ]);
});

test('page 2 renders: its black square is drawn where the page puts it, at scale 1 and 2', async ({ page }) => {
    await open(page);
    const drawn = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        const canvas = document.getElementById('page') as HTMLCanvasElement;
        const out = [];
        for (const scale of [1, 2]) {
            await doc.render(2, canvas, { scale });
            const ctx = canvas.getContext('2d')!;
            // The square spans (100,100)–(300,300) in points, y up: its centre is (200, 612 − 200).
            const at = (x: number, y: number) => [...ctx.getImageData(x * scale, y * scale, 1, 1).data];
            out.push({
                width: canvas.width, height: canvas.height, css: canvas.style.width,
                inside: at(200, 412), outside: at(600, 100),
            });
        }
        return out;
    });
    expect(drawn[0]).toEqual({ width: 792, height: 612, css: '792px', inside: [0, 0, 0, 255], outside: [255, 255, 255, 255] });
    expect(drawn[1]).toEqual({ width: 1584, height: 1224, css: '1584px', inside: [0, 0, 0, 255], outside: [255, 255, 255, 255] });
});

test('a pixel ratio draws more pixels in the same CSS size', async ({ page }) => {
    await open(page);
    const size = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        const canvas = document.getElementById('page') as HTMLCanvasElement;
        await doc.render(2, canvas, { scale: 1, pixelRatio: 2 });
        return { width: canvas.width, css: canvas.style.width };
    });
    expect(size).toEqual({ width: 1584, css: '792px' });
});

test('search finds the word that is only on page 3, whatever its case', async ({ page }) => {
    await open(page);
    const found = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        const matches = await doc.search!('ZEPHYR');
        const text = await doc.text!(3);
        return { matches, words: matches.map((m) => text.slice(m.index, m.index + m.length)) };
    });
    expect(found.matches.map((m) => m.page)).toEqual([3]);
    expect(found.words).toEqual(['zephyr']);
});

test('the text layer lays page 3\'s text out as runs a reader can select', async ({ page }) => {
    await open(page);
    const runs = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        const layer = document.getElementById('text')!;
        await doc.textLayer!(3, layer, { scale: 1 });
        return [...layer.querySelectorAll('span')].map((s) => s.textContent);
    });
    expect(runs.join(' ')).toContain('The word zephyr is only here');
});

test('a page outside the document is refused, not drawn blank', async ({ page }) => {
    await open(page);
    const errors = await page.evaluate(async () => {
        const doc = await window.pdfTest.createPdfjsEngine().load(window.pdfTest.threePagesPdf());
        const out: string[] = [];
        for (const n of [0, 4, 1.5]) {
            await doc.pageSize(n).then(() => out.push('resolved'), (e: Error) => out.push(e.name));
        }
        return out;
    });
    expect(errors).toEqual(['RangeError', 'RangeError', 'RangeError']);
});

test('one engine opens a second document after the first is destroyed', async ({ page }) => {
    await open(page);
    const counts = await page.evaluate(async () => {
        const engine = window.pdfTest.createPdfjsEngine();
        const first = await engine.load(window.pdfTest.threePagesPdf());
        await first.destroy();
        const second = await engine.load(new Blob([window.pdfTest.threePagesPdf() as BlobPart]));
        return [first.pageCount, second.pageCount, (await second.pageSize(2)).width];
    });
    expect(counts).toEqual([3, 3, 792]);
});
