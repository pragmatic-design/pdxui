// The Navigation API also reports the router's own history writes. A query change
// must reach the loader exactly once, with and without that browser API.
import { build } from 'vite';
import { test, expect } from './fixture';

let script: string;
test.beforeAll(async () => {
    const entry = 'virtual:query-loader';
    const result = await build({
        configFile: false, publicDir: false, logLevel: 'error',
        build: { write: false, rollupOptions: { input: entry, output: { inlineDynamicImports: true } } },
        plugins: [{
            name: 'query-loader-test',
            resolveId: id => id === entry ? '\0' + entry : null,
            load: id => id === '\0' + entry ? `
                import { effect } from '@pdxui/core';
                import { createRouter, setQuery, setQueryParam, loaderData } from '@pdxui/router';
                history.replaceState({ visit: 4 }, '', '/filter#results');
                let calls = 0;
                // Going back to 'all' can show cached data before the background refresh finishes.
                effect(() => { document.querySelector('output').textContent = loaderData('/filter') ?? ''; });
                createRouter([{ path: '/filter', component: () => document.createElement('div'),
                    loader: async ({ query }) => ++calls + ':' + (query.term ?? 'all') }]);
                document.querySelector('#apply').onclick = () => setQueryParam('term', 'open');
                document.querySelector('#clear').onclick = () => setQuery({});
            ` : null,
        }],
    });
    const output = Array.isArray(result) ? result[0] : result;
    if (!('output' in output)) throw Error('Expected a production build');
    script = output.output[0].code;
});

for (const fallback of [false, true]) {
    test(`query setters refresh the loader and preserve the entry, fallback=${fallback}`, async ({ page }) => {
        if (fallback) await page.addInitScript(() => { Reflect.deleteProperty(window, 'navigation'); });
        await page.route('http://127.0.0.1/filter', route => route.fulfill({
            contentType: 'text/html',
            body: '<button id="apply">Apply</button><button id="clear">Clear</button><output></output><script type="module" src="/app.js"></script>',
        }));
        await page.route('http://127.0.0.1/app.js', route => route.fulfill({ contentType: 'text/javascript', body: script }));
        await page.goto('http://127.0.0.1/filter');
        expect(await page.evaluate(() => 'navigation' in window)).toBe(!fallback);
        const output = page.locator('output');
        await expect(output).toHaveText('1:all');
        const count = await page.evaluate(() => history.length);
        await page.locator('#apply').click();
        await expect(output).toHaveText('2:open');
        await expect(page).toHaveURL('http://127.0.0.1/filter?term=open#results');
        await page.locator('#clear').click();
        await expect(output).toHaveText('3:all');
        await expect(page).toHaveURL('http://127.0.0.1/filter#results');
        expect(await page.evaluate(() => [history.length, history.state])).toEqual([count, { visit: 4 }]);
    });
}
