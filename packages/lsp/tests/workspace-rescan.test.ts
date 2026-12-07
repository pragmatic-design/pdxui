// The index must be rebuildable from disk so files created AFTER the server
// started are discovered (the server calls scanWorkspace again on watched-file changes / document
// open, and drops its project registries, instead of scanning only on init).

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { scanWorkspace } from '../src/utils/project-scanner';
import { ProjectRegistries } from '../src/utils/project-registry';

const COMP = '<template><div>x</div></template>\n<script>\nlet n = $signal(0);\n</script>\n';

describe('workspace rescan',() => {
    const root = join(tmpdir(), `pdx-lsp-rescan-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

    beforeAll(() => {
        mkdirSync(join(root, 'src'), { recursive: true });
        writeFileSync(join(root, 'package.json'), '{"name":"app"}');
        writeFileSync(join(root, 'src', 'first.pdx'), COMP);
    });
    afterAll(() => rmSync(root, { recursive: true, force: true }));

    it('picks up a component file created after the initial scan', () => {
        const registries = new ProjectRegistries();
        const tags = () => registries.forRoot(root).components.map(c => c.tag);
        const before = scanWorkspace(root);
        expect(tags()).toContain('app-first');
        expect(tags()).not.toContain('app-second');

        // Simulate a file created after startup.
        writeFileSync(join(root, 'src', 'second.pdx'), COMP);
        registries.clear();

        const after = scanWorkspace(root);
        expect(tags()).toContain('app-first');
        expect(tags()).toContain('app-second'); // newly discovered
        expect(after.pdxFiles.length).toBe(before.pdxFiles.length + 1);
    });
});

// Where a project declares its components is read once per root (#1746), again when a Vite config or a
// pdx.config changed, and a config that cannot be read leaves the defaults and says why.
describe('where the build declares the components', () => {
    const root = join(tmpdir(), `pdx-lsp-declared-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

    beforeAll(() => {
        mkdirSync(join(root, 'src'), { recursive: true });
        mkdirSync(join(root, 'shared'), { recursive: true });
        writeFileSync(join(root, 'package.json'), '{"name":"app"}');
        writeFileSync(join(root, 'src', 'first.pdx'), COMP);
        writeFileSync(join(root, 'shared', 'badge.pdx'), COMP);
    });
    afterAll(() => rmSync(root, { recursive: true, force: true }));

    it('applies the folders and the prefix once read, and reads them once per root', async () => {
        let loads = 0;
        const registries = new ProjectRegistries(async () => {
            loads++;
            return { dirs: [join(root, 'shared')], prefix: 'acme' };
        });
        expect(registries.forRoot(root).components.map(c => c.tag)).toEqual(['app-first']);

        await registries.ready(root);
        await registries.ready(root);
        expect(registries.forRoot(root).components.map(c => c.tag).sort()).toEqual(['acme-badge', 'acme-first']);
        expect(loads).toBe(1);

        registries.clear(); // a .pdx appeared: the folders already read still hold
        expect(registries.forRoot(root).components.map(c => c.tag).sort()).toEqual(['acme-badge', 'acme-first']);
        expect(loads).toBe(1);
    });

    it('reads them again after a config changed', async () => {
        let prefix = 'acme';
        const registries = new ProjectRegistries(async () => ({ dirs: [], prefix }));
        await registries.ready(root);
        expect(registries.forRoot(root).components.map(c => c.tag)).toEqual(['acme-first']);

        prefix = 'shop';
        registries.forgetConfigs();
        await registries.ready(root);
        expect(registries.forRoot(root).components.map(c => c.tag)).toEqual(['shop-first']);
    });

    it('keeps the defaults when the config cannot be read, and says why', async () => {
        const failures: unknown[] = [];
        const registries = new ProjectRegistries(async () => { throw new Error('vite.config.ts: unexpected token'); });
        registries.onLoadError = (_root, error) => { failures.push(error); };
        await registries.ready(root);
        expect(registries.forRoot(root).components.map(c => c.tag)).toEqual(['app-first']);
        expect(failures).toEqual([expect.objectContaining({ message: 'vite.config.ts: unexpected token' })]);
    });
});
