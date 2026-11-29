// A consumer's dev server prints no finding of a library's file (#1503).
//
// An app that compiles a @pdxui package's .pdx (the workspace's `development` condition, #1004) printed
// that file's findings on every page that used it: ~25 lines about code the app cannot fix, and a real
// warning in its own files lost among them. The library's own gate reports them (`pdx check` on the
// package): the plugin prints only the app's files. The findings are still in the compile's result.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pdx } from '../src/plugin';

// A finding on any file: an unknown character reference (PDX_UNKNOWN_ENTITY, warn).
const SFC = '<template><p>&tims;</p></template>\n<script>\n@prop label: string = \'\';\n</script>\n';

let root: string | null = null;
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = null; vi.restoreAllMocks(); });

function project(packages: Record<string, string | { name: string; private: boolean }>): void {
    root = mkdtempSync(join(tmpdir(), 'pdx-libwarn-'));
    for (const [dir, pkg] of Object.entries(packages)) {
        mkdirSync(join(root, dir, 'src'), { recursive: true });
        writeFileSync(join(root, dir, 'package.json'), JSON.stringify(typeof pkg === 'string' ? { name: pkg } : pkg));
    }
}

/** The lines the app's dev server prints while compiling the file at `rel`. */
function printed(rel: string): string[] {
    const lines: string[] = [];
    vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { lines.push(args.map(String).join(' ')); });
    const [plugin] = pdx({});
    (plugin.config as (c: object, e: { command: string }) => void)({}, { command: 'serve' });
    (plugin.configResolved as (c: { root: string; server: { fs: { allow: string[] } } }) => void)(
        { root: root!, server: { fs: { allow: [] } } });
    const transform = plugin.transform as (this: { error(m: string): never }, code: string, id: string) => unknown;
    transform.call({ error(m: string): never { throw new Error(m); } }, SFC, join(root!, rel).replace(/\\/g, '/'));
    return lines.filter((l) => l.includes('&tims;'));
}

describe('the findings a dev server prints', () => {
    it('none for a file of a published @pdxui package the app uses', () => {
        project({ '.': 'my-app', 'node_modules/@pdxui/fixture-lib': '@pdxui/fixture-lib' });
        expect(printed('node_modules/@pdxui/fixture-lib/src/pdx-probe.pdx')).toEqual([]);
    });

    it('none for a file under node_modules, whatever its package', () => {
        project({ '.': 'my-app', 'node_modules/acme-lib': 'acme-lib' });
        expect(printed('node_modules/acme-lib/src/thing.pdx')).toEqual([]);
    });

    it('the control: the app\'s own file prints its finding', () => {
        project({ '.': 'my-app' });
        expect(printed('src/local.pdx')).toHaveLength(1);
    });
});
