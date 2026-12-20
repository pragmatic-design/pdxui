// Prepares the consumer apps `playwright.consumer.config.ts` serves: the packages as npm would install
// them, in an app outside the workspace.
//
// 1.0.0-beta.1 was published with the workspace's `development` export condition, and no React, Vue or
// Angular app could run `vite dev` on it: Vite followed the condition to `@pdxui/ui`'s `.pdx` sources.
// Without that condition, a component installed from npm rendered unstyled in dev, because Vite's
// dependency pre-bundle drops a CSS import whose specifier has no `.css`. The workspace never sees
// either: it resolves the sources through the condition, and its own aliases. Only an install of the
// packed packages does, so this is one:
//
//   1. `scripts/publish-local.mjs <version> --pack` builds the published packages and writes the
//      tarballs a publish would ship (no `development` condition, `gitHead` set). It refuses a tree
//      with uncommitted work in a published package, as a publish does;
//   2. `pdx-app`: `pdx new project`, run from the packed CLI, then `App.pdx` from this folder in place
//      of the scaffold's, every @pdxui/* dependency pointed at the tarballs;
//   3. `routed-app`: the same scaffold with an outlet and two `@page` routes, built with `pdx build`
//      (#1994: built from npm, the router had no outlet and no routes);
//   4. `react-app`: React with no compiler, importing only the foundations, a theme and one component;
//   5. `npm install` in each, from the tarballs and the registry.
//
//   node packages/showcase/consumer/prepare.mjs
//
// The apps land in `consumerRoot()` (the OS temp folder), emptied first.

import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { consumerRoot, here, repo } from './paths.mjs';

/**
 * Run `cmd` in `cwd`, inheriting the output; throws on a non-zero exit. A bare command (`npm`, `npx`)
 * goes through the shell on Windows, where it is a `.cmd`; a path (node's) does not, since the shell
 * would split it at a space.
 */
function run(cmd, args, cwd) {
    process.stdout.write(`\n→ ${cmd} ${args.join(' ')}   (in ${cwd})\n`);
    const bare = !/[\\/]/.test(cmd);
    const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: bare && process.platform === 'win32' });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}`);
}

/** Point every @pdxui/* dependency of `file` at its tarball, and their peers through `overrides`. */
function pointAtTarballs(file, tgz) {
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    for (const field of ['dependencies', 'devDependencies']) {
        for (const name of Object.keys(pkg[field] ?? {})) if (tgz[name]) pkg[field][name] = tgz[name];
    }
    // A tarball's own peers (`@pdxui/core`, `design`) resolve to the same files, not to the registry.
    pkg.overrides = tgz;
    writeFileSync(file, JSON.stringify(pkg, null, 2));
}

const root = consumerRoot();
rmSync(root, { recursive: true, force: true });
const tarballs = join(root, 'tarballs');
mkdirSync(tarballs, { recursive: true });

const version = JSON.parse(readFileSync(join(repo, 'packages', 'core', 'package.json'), 'utf8')).version;
run(process.execPath, [join(repo, 'scripts', 'publish-local.mjs'), version, '--pack', tarballs], repo);

/** `@pdxui/<name>` → `file:<its tarball>`. */
const tgz = Object.fromEntries(readdirSync(tarballs).filter((f) => f.endsWith('.tgz'))
    .map((f) => [`@pdxui/${f.replace(/^pdxui-/, '').replace(/-\d.*\.tgz$/, '')}`, `file:${join(tarballs, f).replace(/\\/g, '/')}`]));
if (!tgz['@pdxui/cli'] || !tgz['@pdxui/ui']) throw new Error(`the pack wrote no CLI or ui tarball: ${Object.keys(tgz).join(', ')}`);

// The CLI, installed alone, to scaffold the PDX app as a user does. Its own dependencies on the other
// packages (the compiler, core) resolve to the tarballs too: a version not yet on npm (the release this
// tree is about to publish) is otherwise not found, and one that is would be the registry's, not this
// tree's.
const tool = join(root, 'cli');
mkdirSync(tool);
writeFileSync(join(tool, 'package.json'), JSON.stringify({ name: 'consumer-cli', private: true, dependencies: { '@pdxui/cli': '' } }, null, 2));
pointAtTarballs(join(tool, 'package.json'), tgz);
run('npm', ['install', '--no-audit', '--no-fund'], tool);
run('npx', ['--prefix', tool, 'pdx', 'new', 'project', 'pdx-app'], root);

const pdxApp = join(root, 'pdx-app');
cpSync(join(here, 'pdx-app', 'App.pdx'), join(pdxApp, 'src', 'App.pdx'));
pointAtTarballs(join(pdxApp, 'package.json'), tgz);
run('npm', ['install', '--no-audit', '--no-fund'], pdxApp);

// The same scaffold with two `@page` routes, BUILT: a production build resolves the packages' `dist/`
// through the `import` condition, where the router once lost its outlet and its route table (#1994).
// `routed-app` is served from `dist/` by `vite preview`.
run('npx', ['--prefix', tool, 'pdx', 'new', 'project', 'routed-app'], root);
const routedApp = join(root, 'routed-app');
for (const f of ['App.pdx', 'home.pdx', 'about.pdx']) cpSync(join(here, 'routed-app', f), join(routedApp, 'src', f));
pointAtTarballs(join(routedApp, 'package.json'), tgz);
run('npm', ['install', '--no-audit', '--no-fund'], routedApp);
run('npm', ['run', 'build'], routedApp);

const reactApp = join(root, 'react-app');
mkdirSync(reactApp);
for (const f of ['index.html', 'main.js']) cpSync(join(here, 'react-app', f), join(reactApp, f));
cpSync(join(here, 'react-app', 'package.template.json'), join(reactApp, 'package.json'));
pointAtTarballs(join(reactApp, 'package.json'), tgz);
run('npm', ['install', '--no-audit', '--no-fund'], reactApp);

process.stdout.write(`\nconsumer apps ready in ${root}\n`);
