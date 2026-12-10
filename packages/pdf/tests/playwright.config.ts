import { cpus } from 'node:os';
import { defineConfig } from '@playwright/test';
import { suiteTimeout } from '../../../scripts/lib/suite-timeout.mjs';

// The engine drawn in a real browser: canvas, worker and text layer do not exist in happy-dom.
//
// Two projects, one page: `dev` against the dev server, which serves the package's source, and
// `build` against a production build of the same page, which imports `dist/` as an installed app
// does. A difference between the two is a defect (dev and a build must render the same), and the
// build is where the worker has to survive an app's bundler.

// Workers: cores / 8, as the other browser suites; each test opens a worker of its own and parses
// a PDF, so more do not buy time. NOT retries to absorb contention: they would hide the defects
// this suite is for.
const WORKERS = process.env.CI ? 1 : Math.max(1, Math.floor(cpus().length / 8));

const DEV = 5250;
const BUILD = 5251;

export default defineConfig({
    testDir: '.',
    testMatch: '*.spec.ts',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    // A retry absorbs a cold start; it may not hide a flake.
    failOnFlakyTests: true,
    workers: WORKERS,
    globalTimeout: suiteTimeout(120),
    // `open: 'never'`: the default serves the report on a failure and waits for Ctrl+C.
    reporter: [['html', { open: 'never' }], ['../../../scripts/lib/keep-failed-runs.mjs']],
    use: { trace: 'on-first-retry' },
    projects: [
        { name: 'dev', use: { baseURL: `http://localhost:${DEV}` } },
        { name: 'build', use: { baseURL: `http://localhost:${BUILD}` } },
    ],
    webServer: [
        {
            // `--force`: the dependency cache cold, every run, as an app's first `vite dev` finds it.
            command: `npx vite --config tests/app/vite.config.ts --port ${DEV} --force`,
            cwd: '..',
            port: DEV,
            // Its log in the report: a "reloading" there is what a dev-project failure is about.
            stdout: 'pipe',
            reuseExistingServer: !process.env.CI,
        },
        {
            // Built every run, never reused: a preview of an old build would test an old dist.
            command: `npx vite build --config tests/app/vite.config.ts && npx vite preview --config tests/app/vite.config.ts --port ${BUILD}`,
            cwd: '..',
            port: BUILD,
            reuseExistingServer: false,
        },
    ],
});
