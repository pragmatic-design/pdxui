/**
 * The packages as an app installed from npm meets them, in `vite dev` (see consumer/prepare.mjs, which
 * prepares the apps this config serves: `pnpm --filter @pdxui/showcase run test:consumer` runs both).
 *
 * Each app is served by its own dev server, from outside the workspace. Not part of `pnpm test`: it
 * builds and packs every published package and installs from the registry, so it runs in CI, in a job
 * of its own.
 */
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { APPS, consumerRoot } from '../consumer/paths.mjs';

export default defineConfig({
    testDir: '.',
    testMatch: ['consumer-dev.spec.ts'],
    workers: 1,
    reporter: [['list'], ['../../../scripts/lib/keep-failed-runs.mjs']],
    timeout: 60_000,
    webServer: APPS.map(({ name, port }) => ({
        // `--force`: the dependency pre-bundle is what this suite is about, so it is made each run.
        command: `npx vite --port ${port} --strictPort --force`,
        cwd: join(consumerRoot(), name),
        url: `http://localhost:${port}/`,
        reuseExistingServer: false,
        timeout: 120_000,
    })),
});
