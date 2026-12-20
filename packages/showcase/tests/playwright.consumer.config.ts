/**
 * The packages as an app installed from npm meets them, in `vite dev` and in a production build served
 * by `vite preview` (see consumer/prepare.mjs, which
 * prepares the apps this config serves: `pnpm --filter @pdxui/showcase run test:consumer` runs both).
 *
 * Each app is served by its own dev server, from outside the workspace. Not part of `pnpm test`: it
 * builds and packs every published package and installs from the registry, so it runs in CI, in a job
 * of its own.
 */
import { cpus } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { APPS, BUILT_APPS, consumerRoot } from '../consumer/paths.mjs';

// The same cap as the showcase's other configs, cores / 8: three tests on two dev servers need no more.
const WORKERS = process.env.CI ? 1 : Math.max(1, Math.floor(cpus().length / 8));

export default defineConfig({
    testDir: '.',
    testMatch: ['consumer-dev.spec.ts', 'consumer-build.spec.ts'],
    workers: WORKERS,
    reporter: [['list'], ['../../../scripts/lib/keep-failed-runs.mjs']],
    timeout: 60_000,
    webServer: [
        ...APPS.map(({ name, port }) => ({
            // `--force`: the dependency pre-bundle is what this suite is about, so it is made each run.
            command: `npx vite --port ${port} --strictPort --force`,
            cwd: join(consumerRoot(), name),
            url: `http://localhost:${port}/`,
            reuseExistingServer: false,
            timeout: 120_000,
        })),
        // The production builds `prepare.mjs` made, served as they are (#1994).
        ...BUILT_APPS.map(({ name, port }) => ({
            command: `npx vite preview --port ${port} --strictPort`,
            cwd: join(consumerRoot(), name),
            url: `http://localhost:${port}/`,
            reuseExistingServer: false,
            timeout: 120_000,
        })),
    ],
});
