// `pdx dev` compiles with pdx.config.ts's `prefix`, as `pdx build` does (#1743).
//
// The dev server's own pdx() was given the plugins and the components folder and not the prefix: an
// app that named its prefix in pdx.config.ts built `acme-card` and served `app-card` in dev.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { ViteDevServer } from 'vite';
import devCmd from '../src/commands/dev';
import { removeTree, REMOVE_TREE_HOOK_TIMEOUT } from './remove-tree';

// Inside packages/cli, so the project resolves @pdxui/compiler the way an installed one does.
const tmpRoot = (): string =>
    join(__dirname, `.tmp-dev-prefix-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

describe('pdx dev and pdx.config.ts', () => {
    let root: string;
    let prevCwd: string;
    let server: ViteDevServer | undefined;

    beforeEach(() => {
        root = tmpRoot();
        mkdirSync(join(root, 'src'), { recursive: true });
        writeFileSync(join(root, 'index.html'), '<!DOCTYPE html><html><body></body></html>\n');
        writeFileSync(join(root, 'src', 'card.pdx'), '<template><div>card</div></template>\n');
        writeFileSync(join(root, 'pdx.config.ts'), "export default { prefix: 'acme' };\n");
        prevCwd = process.cwd();
        process.chdir(root);
    });

    afterEach(async () => {
        await server?.close();
        server = undefined;
        process.chdir(prevCwd);
        removeTree(root);
    }, REMOVE_TREE_HOOK_TIMEOUT);

    it('compiles a component with the prefix pdx.config.ts names', async () => {
        server = await (devCmd as any).run({ args: { port: '0', host: 'localhost', open: false } });
        const result = await server!.transformRequest('/src/card.pdx');
        expect(result?.code).toMatch(/defineComponent\(['"]acme-card['"]/);
    }, 60_000);
});
