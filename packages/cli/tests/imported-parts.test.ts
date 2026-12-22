import { inspectFile } from '../src/commands/check-inspect';
import { expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

it('checks internal views and imported writers but still reports a missing part', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pdx-parts-'));
    try {
        const file = join(dir, 'owner.pdx');
        const source = `<template><slot></slot></template>
<script>
import './view.pdx';
import './writer';
@part heading, missing;
@part(external) action;
</script>`;
        writeFileSync(join(dir, 'view.pdx'), '<template><b data-part="heading">Title</b></template><script>\n@internal;\n</script>');
        const writer = join(dir, 'writer.ts');
        writeFileSync(writer, "export function draw(el: HTMLElement) { el.dataset.part = 'action'; }");
        const parts = () => inspectFile(source, file, { minLevel: 2 }).warnings.filter(w => w.code.startsWith('PDX_PART_'));
        expect(parts().map(w => w.code)).toEqual(['PDX_PART_MISSING']);
        expect(parts()[0].message).toContain('missing');
        writeFileSync(writer, 'export const noop = true;');
        expect(parts().map(w => w.code)).toContain('PDX_PART_EXTERNAL_UNWRITTEN');
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
