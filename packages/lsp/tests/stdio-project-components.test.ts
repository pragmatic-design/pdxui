// The editor resolves a project's components where its build does (#1746).
//
// The build takes its component folders and its prefix from the pdx() its Vite config registers, or,
// without one, from pdx.config.ts — and `pdx check` follows the same rule (#1743). The language server
// scanned src/ and pages/ under the default prefix and read neither: a tag from a folder pdx() names,
// or under the project's own prefix, had no hover, no completion, no definition.
//
// Over stdio, with the server bundled as an editor runs it: the project's Vite is loaded by the server
// from the project, which is what a bundled server with no Vite of its own has to do.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { pathToFileURL } from 'url';
import { startServer, type StdioServer } from './stdio-harness';

const BADGE = `<template>
    <span class="badge"><slot></slot></span>
</template>
<script>
@prop tone: string = 'info';
</script>
`;

/** A fresh project inside packages/lsp, so its vite.config resolves vite and @pdxui/compiler. */
function project(files: Record<string, string>): string {
    const root = join(__dirname, `.tmp-project-components-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
    for (const [rel, text] of Object.entries(files)) {
        mkdirSync(join(root, rel, '..'), { recursive: true });
        writeFileSync(join(root, rel), text);
    }
    return root;
}

/** Position just after the first `needle` in `text`. */
function after(text: string, needle: string): { line: number; character: number } {
    const idx = text.indexOf(needle) + needle.length;
    const before = text.slice(0, idx);
    return { line: before.split('\n').length - 1, character: idx - (before.lastIndexOf('\n') + 1) };
}

/** The hover text on `tag` in a page opened in the project; null when the server says nothing. */
async function hoverOn(server: StdioServer, root: string, tag: string): Promise<string | null> {
    const text = `<template>\n<${tag}></${tag}>\n</template>\n`;
    const uri = pathToFileURL(join(root, 'src', 'page.pdx')).href;
    await server.conn.sendNotification('textDocument/didOpen', { textDocument: { uri, languageId: 'pdx', version: 1, text } });
    const hover = await server.conn.sendRequest('textDocument/hover', { textDocument: { uri }, position: after(text, `<${tag.slice(0, 4)}`) }) as
        { contents: { value: string } } | null;
    return hover?.contents.value ?? null;
}

describe('the editor and where the build declares the components', () => {
    describe('a Vite config that registers pdx({ components, prefix })', () => {
        let root: string;
        let server: StdioServer;

        beforeAll(async () => {
            root = project({
                'package.json': JSON.stringify({ name: 'app', type: 'module' }),
                'vite.config.mjs': "import { defineConfig } from 'vite';\nimport { pdx } from '@pdxui/compiler';\n"
                    + "export default defineConfig({ plugins: [pdx({ components: ['shared'], prefix: 'acme' })] });\n",
                'shared/badge.pdx': BADGE,
            });
            server = await startServer(root);
        }, 60_000);

        afterAll(() => {
            server?.stop();
            rmSync(root, { recursive: true, force: true });
        });

        it('describes a tag from the folder pdx() names, under its prefix', async () => {
            const hover = await hoverOn(server, root, 'acme-badge');
            expect(hover, 'hovering <acme-badge> from shared/ said nothing').not.toBeNull();
            expect(hover).toContain('tone');
        }, 60_000);

        it('does not describe the tag under the default prefix', async () => {
            // The check that the one above is not green by describing every tag.
            expect(await hoverOn(server, root, 'app-badge')).toBeNull();
        }, 60_000);
    });

    describe('pdx.config.ts with a prefix and no Vite config', () => {
        let root: string;
        let server: StdioServer;

        beforeAll(async () => {
            root = project({
                'package.json': JSON.stringify({ name: 'app' }),
                'pdx.config.ts': "export default { prefix: 'acme' };\n",
                'src/card.pdx': BADGE,
            });
            server = await startServer(root);
        }, 60_000);

        afterAll(() => {
            server?.stop();
            rmSync(root, { recursive: true, force: true });
        });

        it('describes a project tag under the prefix pdx.config.ts names', async () => {
            const hover = await hoverOn(server, root, 'acme-card');
            expect(hover, 'hovering <acme-card> said nothing').not.toBeNull();
            expect(hover).toContain('tone');
        }, 60_000);

        it('reads the prefix again when pdx.config.ts changes', async () => {
            writeFileSync(join(root, 'pdx.config.ts'), "export default { prefix: 'shop' };\n");
            // What the editor's file watcher sends: 2 is "changed".
            await server.conn.sendNotification('workspace/didChangeWatchedFiles', {
                changes: [{ uri: pathToFileURL(join(root, 'pdx.config.ts')).href, type: 2 }],
            });
            const hover = await hoverOn(server, root, 'shop-card');
            expect(hover, 'the prefix was not read again after pdx.config.ts changed').not.toBeNull();
            expect(await hoverOn(server, root, 'acme-card')).toBeNull();
        }, 60_000);
    });
});
