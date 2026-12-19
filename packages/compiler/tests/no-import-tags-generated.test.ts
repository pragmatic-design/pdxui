// The tags that need no import are generated (#991): src/no-import-tags.generated.ts, written by
// scripts/gen-no-import-tags.mjs from the sibling packages' sources. A generated file drifts when a
// package adds or drops a tag and nobody runs the generator; this holds it to a fresh walk, as
// `gen-no-import-tags.mjs --check` does. The walk is this test's alone: 0.5 s, more under load.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { scanNoImportTags, scanDesignSources, collectStyledAttributes } from '../src/no-import-tags';
import { NO_IMPORT_TAGS, STYLED_ATTRIBUTES } from '../src/no-import-tags.generated';

describe('the generated list of tags that need no import', () => {
    it('is the walk of the sibling packages, sorted', () => {
        const walked = [...scanNoImportTags(join(__dirname, '..', 'src'))].sort();
        expect(walked.length, 'the walk found nothing: the comparison would pass on two empty lists').toBeGreaterThan(50);
        expect([...NO_IMPORT_TAGS]).toEqual(walked);
    }, 60_000);

    it('the attributes the CSS selects on each tag are the walk\'s too (#1957)', () => {
        const walked = scanDesignSources(join(__dirname, '..', 'src')).styledAttributes;
        const asRecord = Object.fromEntries([...walked].sort(([a], [b]) => a.localeCompare(b)).map(([tag, names]) => [tag, [...names].sort()]));
        expect(Object.keys(asRecord).length, 'the walk found no styled attribute').toBeGreaterThan(20);
        expect(STYLED_ATTRIBUTES).toEqual(asRecord);
        expect(STYLED_ATTRIBUTES['pdx-row']).toContain('gap');
    }, 60_000);

    it('reads an attribute selector on a tag or on each tag of :is() / :where(), never on a class (#1957)', () => {
        const out = new Map<string, Set<string>>();
        collectStyledAttributes([
            'pdx-row[gap="md"] { gap: 1rem; }',
            ':is(pdx-stack, pdx-row, .x)[items="center"][wrap] { align-items: center; }',
            ':where(pdx-grid)[cols="2"] { grid-template-columns: 1fr 1fr; }',
            '.pdx-chip[size="sm"] { font-size: 1px; }',
            '/* pdx-card[variant] in a comment */',
            '[pdx-theme="x"] pdx-button:hover { color: red; }',
        ].join('\n'), out);
        expect(Object.fromEntries([...out].map(([t, n]) => [t, [...n].sort()]))).toEqual({
            'pdx-row': ['gap', 'items', 'wrap'], 'pdx-stack': ['items', 'wrap'], 'pdx-grid': ['cols'],
        });
    });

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

    it('reads no tag out of a comment (#1957)', () => {
        // Prose after a comma, before a full stop, looks like a selector list: "galleries,
        // pdx-code, docs" in the site's stylesheet put a tag no module defines on the list, where it
        // silenced PDX_UNRESOLVED_COMPONENT.
        const root = mkdtempSync(join(tmpdir(), 'pdx-no-import-'));
        try {
            mkdirSync(join(root, 'packages', 'design', 'src'), { recursive: true });
            writeFileSync(join(root, 'packages', 'design', 'src', 'x.css'), [
                '/* The action bar of a selection, pdx-bulk-bar.',
                '   galleries, pdx-snippet, docs */',
                'pdx-split { display: block; }',
            ].join('\n'));
            const tags = [...scanNoImportTags(join(root, 'packages', 'design', 'src'))].sort();
            expect(tags).toEqual(['pdx-split']);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
