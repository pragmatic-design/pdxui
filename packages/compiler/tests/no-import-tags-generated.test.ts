// The tags that need no import are generated (#991): src/no-import-tags.generated.ts, written by
// scripts/gen-no-import-tags.mjs from the sibling packages' sources. A generated file drifts when a
// package adds or drops a tag and nobody runs the generator; this holds it to a fresh walk, as
// `gen-no-import-tags.mjs --check` does. The walk is this test's alone: 0.5 s, more under load.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { scanNoImportTags } from '../src/no-import-tags';
import { NO_IMPORT_TAGS } from '../src/no-import-tags.generated';

describe('the generated list of tags that need no import', () => {
    it('is the walk of the sibling packages, sorted', () => {
        const walked = [...scanNoImportTags(join(__dirname, '..', 'src'))].sort();
        expect(walked.length, 'the walk found nothing: the comparison would pass on two empty lists').toBeGreaterThan(50);
        expect([...NO_IMPORT_TAGS]).toEqual(walked);
    }, 60_000);

    it('holds the tags the resolver is asked about most: the router\'s, and the design system\'s', () => {
        expect(NO_IMPORT_TAGS).toContain('pdx-router-outlet');
        expect(NO_IMPORT_TAGS).toContain('pdx-link');
    });

    it('reads element selectors, not the name a pseudo-element takes as its argument', () => {
        // `::highlight(pdx-rt-find)` names a highlight, as `::view-transition-group(x)` names a
        // transition: an identifier after a pseudo-element's `(` is never a tag (#1864).
        const root = mkdtempSync(join(tmpdir(), 'pdx-no-import-'));
        try {
            mkdirSync(join(root, 'packages', 'design', 'src'), { recursive: true });
            writeFileSync(join(root, 'packages', 'design', 'src', 'x.css'), [
                'pdx-split { display: block; }',
                ':is(pdx-pane, pdx-gutter) { flex: 1; }',
                '::highlight(pdx-find) { background: yellow; }',
                '.editor::highlight(pdx-find-current) { color: red; }',
                '::view-transition-group(pdx-hero) { animation: none; }',
            ].join('\n'));
            const tags = [...scanNoImportTags(join(root, 'packages', 'design', 'src'))].sort();
            expect(tags).toEqual(['pdx-gutter', 'pdx-pane', 'pdx-split']);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
