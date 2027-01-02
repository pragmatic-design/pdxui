/**
 * The DEPLOYED site, not the dev one.
 *
 * This matters more here than anywhere else in the repository. The deployed site is a production
 * build: its route table goes in through the seam, its pages are split chunks, its templates take
 * the inline render path. `vite dev` runs none of that. A suite pointed at the dev server is blind to
 * a bug that breaks every page transition on pdxui.com, which is the definition of a check that
 * cannot fail.
 *
 * Same shape as `packages/builder/tests/playwright.static.config.ts`, for the same reason:
 * `reuseExistingServer: false`, because a preview left running from a previous build would certify
 * a dist that no longer exists.
 *
 * Standalone runs always build first. The browser job in quality.yml has just built every
 * package in the same checkout, so its site shards can start the preview directly.
 */
import { existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { defineConfig } from '@playwright/test';
import { suiteTimeout } from '../../../scripts/lib/suite-timeout.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const PORT = 5251;
// fileURLToPath, not URL.pathname: on Windows the latter yields "/C:/…", which is not a usable cwd
// and makes the webServer spawn fail with a bare ENOENT.
const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const prebuilt = process.env.PDX_SITE_PREBUILT === 'true';
if (prebuilt) {
    for (const page of ['index.html', 'playground-frame/index.html']) {
        if (!existsSync(resolve(packageDir, 'dist', page))) {
            throw new Error(`Missing dist/${page}. Run pnpm build before using PDX_SITE_PREBUILT.`);
        }
    }
}

// Workers, capped and stated.
//
// The reason has changed since the cap was set. It was set when `pnpm test` ran its packages in
// PARALLEL, four of them Playwright suites, and the shared run asked for ~64 browsers: assertions
// timed out while their browser waited for a core (`expect(locator).toHaveCount() failed / Timeout:
// 5000ms`, in one suite or another, run to run). Since then the browser half runs one package at a
// time (`test:browser`, `--workspace-concurrency=1`), so the suites no longer compete with each other.
//
// What keeps the cap is measured on the suite alone (site, 2026-10-12, 32 cores, #322): each test is
// CPU-bound, and more workers do not buy time. 4 workers: 212 s; 8 workers: 202 s, with every test
// taking twice as long; 16: ~156 s. A headless Chromium is worth more than one core, so cores / 8
// keeps each test at the speed it is written for — 4 on a 32-core machine, 1 on an 8-core one — and
// the number the same every time.
//
// NOT retries and NOT a bigger timeout: both hide the class of defect these suites exist to catch,
// and they erase the difference between "the machine was busy" and "the component broke".
//
// Stated rather than left to the default even though it IS a change from it — the same reason
// `fullyParallel` is spelled out: a config that says nothing reads exactly like a config that
// was decided.
const WORKERS = process.env.CI ? 1 : Math.max(1, Math.floor(cpus().length / 8));

export default defineConfig({
    testDir: '.',
    // 112 component pages: the failure of one must not hide the other 111.
    fullyParallel: true,
    workers: WORKERS,
    // A failed test's fixtures over 5 s go to slow-fixtures.txt, kept with its trace (#758), and the
    // preview's sockets around it to sockets.jsonl (#617).
    reporter: [['list'], ['./slow-fixtures-reporter.ts'], ['../../../scripts/lib/socket-sampler.mjs'], ['../../../scripts/lib/keep-failed-runs.mjs']],
    // A run that stops moving fails instead of holding the pre-push (#1040). Slowest run measured:
    // a third of the suite on CI, two workers, 12.0 min with 13 of its 617 tests still to run,
    // 2027-01-02; the same shard and another had taken 9.8 and 10.4 min on main that morning. The
    // figure before, 3.7 min for the whole suite (2026-11-12), was from when a CI shard took 3.0:
    // the suite had grown to its bound, and twice a shard that was only slow was ended as stopped.
    globalTimeout: suiteTimeout(720),
    // The test's own: page creation has a timeout of its own, in fixture.ts (#758).
    timeout: 30_000,
    use: {
        baseURL: `http://localhost:${PORT}`,
        // Kept for a FAILED test only, as the showcase does: a failure in the gate that does not
        // reproduce leaves nothing else to read but its last assertion. On the whole suite it
        // costs 3.7 min against 3.4-3.6 without.
        trace: 'retain-on-failure',
    },
    webServer: {
        command: `${prebuilt ? '' : 'npm run build && '}npx vite preview --port ${PORT} --strictPort`,
        cwd: packageDir,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: false,
        timeout: 180_000,
    },
});
