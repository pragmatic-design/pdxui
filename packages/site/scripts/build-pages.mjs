// `pdx build --ssg`, with the @pdxui/cli this package depends on.
//
// Not `pdx` on the script's path: pnpm links a package's binary when it installs, and on a fresh clone
// the CLI's binary is a file its own build makes later, so there is no `pdx` to run (CI's `pnpm build`
// stopped there). The binary is found the way pnpm would have linked it, through the dependency's
// package.json, and run with this Node. `pnpm build` builds the CLI before the site: it is a
// devDependency.

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const manifest = require.resolve('@pdxui/cli/package.json');
const { bin } = require(manifest);
const binary = join(dirname(manifest), typeof bin === 'string' ? bin : bin.pdx);
if (!existsSync(binary)) {
    console.error(`[build-pages] ${binary} is not built: run \`pnpm --filter @pdxui/cli build\` (or \`pnpm build\`) first.`);
    process.exit(1);
}
const run = spawnSync(process.execPath, [binary, 'build', '--ssg'], { stdio: 'inherit' });
process.exit(run.status ?? 1);
