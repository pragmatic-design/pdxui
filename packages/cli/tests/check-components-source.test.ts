// `pdx check` resolves a project's components from where its build does (#1743).
//
// A project whose vite.config registers `pdx()` is built by that plugin: `pdx build` then adds none of
// its own, and pdx.config.ts's `components` and `prefix` reach nothing. The check read them from
// pdx.config.ts all the same, so a folder named in `pdx({ components })` alone had its tags reported
// PDX_UNRESOLVED_COMPONENT on an app where they register, and a project had to name it twice. It
// also left out pdx.config.ts's `prefix` on a project without a Vite config, which the build applies.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { loadConfig, resolveConfig } from '../src/config/loader';
import { runCheck } from '../src/commands/check-run';
import { removeTree, REMOVE_TREE_HOOK_TIMEOUT } from './remove-tree';

const COMMAND = { timeout: 60_000 };

// Inside packages/cli, so the project's vite.config resolves @pdxui/compiler through node_modules.
const tmpRoot = (): string =>
    join(__dirname, `.tmp-check-components-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

const VITE = (options: string): string =>
    `import { defineConfig } from 'vite';\nimport { pdx } from '@pdxui/compiler';\nexport default defineConfig({ plugins: [pdx(${options})] });\n`;

describe('pdx check and where the components are declared', COMMAND, () => {
    let root: string;

    beforeEach(() => {
        root = tmpRoot();
        mkdirSync(join(root, 'src'), { recursive: true });
    });
    afterEach(() => { removeTree(root); }, REMOVE_TREE_HOOK_TIMEOUT);

    const write = (path: string, content: string): void => {
        mkdirSync(join(root, path, '..'), { recursive: true });
        writeFileSync(join(root, path), content);
    };

    /** The unresolved-component findings of `pdx check` on the project, as the command loads it. */
    async function unresolved(): Promise<string[]> {
        const result = await runCheck(root, resolveConfig(await loadConfig(root), root), { severity: 'warn' });
        return result.reports.flatMap((r) => r.warnings.filter((w) => w.code === 'PDX_UNRESOLVED_COMPONENT').map((w) => w.message));
    }

    it('reads a component folder from the pdx() of the project\'s vite.config', async () => {
        // A folder beside src/, relative to the Vite root as pdx() reads it; pdx.config.ts names none.
        write('vite.config.mjs', VITE("{ components: ['shared'] }"));
        write('shared/badge-x.pdx', '<template><span>x</span></template>\n');
        write('src/page.pdx', '<template><app-badge-x></app-badge-x></template>\n');
        expect(await unresolved()).toEqual([]);
    });

    it('reads the prefix from the pdx() of the project\'s vite.config', async () => {
        write('vite.config.mjs', VITE("{ prefix: 'acme' }"));
        write('src/card.pdx', '<template><div>card</div></template>\n');
        write('src/page.pdx', '<template><acme-card></acme-card></template>\n');
        expect(await unresolved()).toEqual([]);
    });

    it('reads the prefix from pdx.config.ts when the project has no vite.config', async () => {
        write('pdx.config.ts', "export default { prefix: 'acme' };\n");
        write('src/card.pdx', '<template><div>card</div></template>\n');
        write('src/page.pdx', '<template><acme-card></acme-card></template>\n');
        expect(await unresolved()).toEqual([]);
    });

    it('still reports a tag no folder declares', async () => {
        // The check that the three above are not green by reporting nothing.
        write('vite.config.mjs', VITE('{}'));
        write('src/page.pdx', '<template><app-nowhere></app-nowhere></template>\n');
        expect(await unresolved()).toEqual([expect.stringContaining('app-nowhere')]);
    });
});
