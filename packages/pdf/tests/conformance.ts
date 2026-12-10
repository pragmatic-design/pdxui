import { test, expect, type Page } from '@playwright/test';

/**
 * What every engine of `@pdxui/ui/pdf-engine`'s contract must do, on the three-page fixture
 * (tests/fixtures/three-pages.ts). An engine is named here by the key the test page registers it
 * under (tests/app/main.ts); `conformance.<engine>.spec.ts` runs this for it. pdf.js passes it; an
 * engine that replaces pdf.js passes it first.
 *
 * The text capability is asserted where the engine declares it: an engine that reads no text skips
 * those tests, and says so in the report, rather than failing them.
 */
export function engineConformance(engine: string): void {
    async function open(page: Page): Promise<void> {
        await page.goto('/');
        await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    }

    test.describe(`the ${engine} engine meets the contract`, () => {
        test('a document has its page count, and each page its size in points, its own rotation applied', async ({ page }) => {
            await open(page);
            const read = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                return { count: doc.pageCount, sizes: await Promise.all([1, 2, 3].map((n) => doc.pageSize(n))) };
            }, engine);
            expect(read.count).toBe(3);
            expect(read.sizes).toEqual([
                { width: 595, height: 842 },
                { width: 792, height: 612 },
                // /Rotate 90: what a reader sees, not the MediaBox.
                { width: 842, height: 595 },
            ]);
        });

        test('page 2 is drawn: its square where the page puts it, at scale 1 and 2', async ({ page }) => {
            await open(page);
            const drawn = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                const canvas = document.getElementById('page') as HTMLCanvasElement;
                const out = [];
                for (const scale of [1, 2]) {
                    await doc.render(2, canvas, { scale });
                    const ctx = canvas.getContext('2d')!;
                    // The square spans (100,100)–(300,300) in PDF space, y up: its centre is (200, 612 − 200)
                    // from the top left.
                    const at = (x: number, y: number) => [...ctx.getImageData(x * scale, y * scale, 1, 1).data];
                    out.push({ width: canvas.width, height: canvas.height, css: canvas.style.width, inside: at(200, 412), outside: at(600, 100) });
                }
                return out;
            }, engine);
            expect(drawn[0]).toEqual({ width: 792, height: 612, css: '792px', inside: [0, 0, 0, 255], outside: [255, 255, 255, 255] });
            expect(drawn[1]).toEqual({ width: 1584, height: 1224, css: '1584px', inside: [0, 0, 0, 255], outside: [255, 255, 255, 255] });
        });

        test('a rotation turns the page clockwise, and a pixel ratio draws more pixels in the same CSS size', async ({ page }) => {
            await open(page);
            const drawn = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                const canvas = document.getElementById('page') as HTMLCanvasElement;
                await doc.render(2, canvas, { scale: 1, rotation: 90 });
                const ctx = canvas.getContext('2d')!;
                // Turned 90° clockwise, the 612-pt-high page is 612 wide, and the square's centre
                // (200, 412) from the top left moves to (612 − 412, 200).
                const rotated = { width: canvas.width, height: canvas.height, inside: [...ctx.getImageData(200, 200, 1, 1).data] };
                await doc.render(2, canvas, { scale: 1, pixelRatio: 2 });
                return { rotated, dense: { width: canvas.width, css: canvas.style.width } };
            }, engine);
            expect(drawn.rotated).toEqual({ width: 612, height: 792, inside: [0, 0, 0, 255] });
            expect(drawn.dense).toEqual({ width: 1584, css: '792px' });
        });

        test('a page outside the document is refused with a RangeError, not drawn blank', async ({ page }) => {
            await open(page);
            const errors = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                const canvas = document.createElement('canvas');
                const out: string[] = [];
                for (const n of [0, 4, 1.5]) {
                    await doc.pageSize(n).then(() => out.push('resolved'), (e: Error) => out.push(e.name));
                }
                await doc.render(4, canvas, { scale: 1 }).then(() => out.push('resolved'), (e: Error) => out.push(e.name));
                return out;
            }, engine);
            expect(errors).toEqual(['RangeError', 'RangeError', 'RangeError', 'RangeError']);
        });

        test('one engine opens a document from a Blob after another is destroyed', async ({ page }) => {
            await open(page);
            const counts = await page.evaluate(async (name) => {
                const engine = window.pdfTest.engines[name]();
                const first = await engine.load(window.pdfTest.threePagesPdf());
                await first.destroy();
                const second = await engine.load(new Blob([window.pdfTest.threePagesPdf() as BlobPart]));
                return [first.pageCount, second.pageCount, (await second.pageSize(2)).width];
            }, engine);
            expect(counts).toEqual([3, 3, 792]);
        });

        test('text runs: the page\'s text, each run where the page sets it', async ({ page }) => {
            await open(page);
            const read = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                if (!doc.textRuns) return null;
                const pages = await Promise.all([1, 3].map((n) => doc.textRuns!(n)));
                return { texts: pages.map((r) => window.pdfTest.pdfPageText(r)), first: pages[0], third: pages[1] };
            }, engine);
            test.skip(read === null, `the ${engine} engine reads no text`);
            expect(read!.texts[0]).toContain('First page');
            expect(read!.texts[1]).toContain('The word zephyr is only here');
            // Page 1 sets "First page" at 24 pt with its baseline 96 pt below the top, from 72 pt in:
            // the run's box starts at x 72, and its top is the baseline raised by less than the size.
            const run = read!.first.find((r) => r.text.includes('First'))!;
            expect(run.x).toBeCloseTo(72, 0);
            expect(run.fontSize).toBeCloseTo(24, 0);
            expect(run.angle).toBeCloseTo(0, 5);
            expect(run.y).toBeGreaterThan(96 - 24);
            expect(run.y).toBeLessThan(96);
            expect(run.width).toBeGreaterThan(80);
            // Page 3 is turned by its /Rotate 90: its line reads downwards, inside the turned page.
            const turned = read!.third.find((r) => r.text.includes('zephyr'))!;
            expect(turned.angle).toBeCloseTo(90, 5);
            expect(turned.x).toBeGreaterThan(0);
            expect(turned.x).toBeLessThan(842);
            expect(turned.y).toBeGreaterThanOrEqual(0);
            expect(turned.y + turned.width).toBeLessThan(595);
        });

        test('search, the engine\'s own or the viewer\'s over its runs, finds the word only on page 3', async ({ page }) => {
            await open(page);
            const found = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                if (!doc.textRuns && !doc.search) return null;
                const matches = await window.pdfTest.searchPdf(doc, 'ZEPHYR');
                const text = doc.textRuns ? window.pdfTest.pdfPageText(await doc.textRuns(3)) : null;
                return { pages: matches.map((m) => m.page), words: text === null ? null : matches.map((m) => text.slice(m.index, m.index + m.length)) };
            }, engine);
            test.skip(found === null, `the ${engine} engine reads no text`);
            expect(found!.pages).toEqual([3]);
            if (found!.words) expect(found!.words).toEqual(['zephyr']);
        });

        test('the outline: every entry with its page, named and explicit destinations alike; a web link has none', async ({ page }) => {
            await open(page);
            const read = await page.evaluate(async (name) => {
                const doc = await window.pdfTest.engines[name]().load(window.pdfTest.threePagesPdf());
                return doc.outline ? { outline: await doc.outline(), expected: window.pdfTest.OUTLINE } : null;
            }, engine);
            test.skip(read === null, `the ${engine} engine reads no outline`);
            expect(read!.outline).toEqual(read!.expected);
        });
    });
}
