// An `@i18n` app's build loads the library's languages on demand (#1684).
//
// The compiler adds `installUiLocales()` from `@pdxui/ui/locales` to a module with an `@i18n` block
// (ui-locale-install.test.ts). In a real Vite build the specifier resolves, and each language is a
// chunk of its own: an app that stays in English downloads no Italian. Read off the build's chunks.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { build } from 'vite';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pdx } from '../src/plugin';

const APP = `<template>
  <p>{{ $t('hello') }}</p>
</template>
<script>
@i18n { locales: ['en', 'it'], default: 'en' }
</script>`;

const ENTRY = `import './app.pdx';\ndocument.body.appendChild(document.createElement('pdx-app'));\n`;

/** A string only the Italian module holds. */
const ITALIAN = 'Mese precedente';

interface Chunk { type: string; isEntry?: boolean; fileName: string; code?: string }

let root: string;
let chunks: Chunk[];

beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'pdx-ui-locales-'));
    mkdirSync(join(root, 'src', 'translations'), { recursive: true });
    writeFileSync(join(root, 'src', 'app.pdx'), APP, 'utf-8');
    writeFileSync(join(root, 'src', 'main.js'), ENTRY, 'utf-8');
    for (const locale of ['en', 'it']) writeFileSync(join(root, 'src', 'translations', `${locale}.json`), '{"hello":"hi"}', 'utf-8');
    const result = await build({
        root,
        logLevel: 'silent',
        plugins: [pdx({ devtools: false })],
        build: {
            write: false,
            minify: false,
            rollupOptions: { input: join(root, 'src', 'main.js') },
        },
    });
    chunks = ((Array.isArray(result) ? result[0] : result) as { output: Chunk[] }).output.filter(o => o.type === 'chunk');
}, 120_000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('an @i18n app\'s build', () => {
    it('installs the languages in the entry', () => {
        const entry = chunks.find(c => c.isEntry);
        expect(entry, 'no entry chunk').toBeDefined();
        expect(entry!.code).toContain('installUiLocales');
    });

    it('keeps Italian out of the entry, in a chunk of its own', () => {
        const entry = chunks.find(c => c.isEntry)!;
        expect(entry.code, 'the Italian strings are in the entry').not.toContain(ITALIAN);
        const italian = chunks.filter(c => c.code?.includes(ITALIAN));
        expect(italian.map(c => c.fileName), 'no chunk holds the Italian strings').toHaveLength(1);
    });
});
