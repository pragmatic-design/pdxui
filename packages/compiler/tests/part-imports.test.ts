// The parts of a component that the markup makes certain are imported with it (part-imports.ts):
// `<pdx-date-picker inline>` draws its calendar as content, so the page imports the calendar; a picker
// that opens one in a popup imports nothing, and loads it when it is opened.

import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadMarkupParts, partImportLines, type MarkupPart } from '../src/part-imports';

const PARTS: Record<string, MarkupPart[]> = {
    'pdx-date-picker': [
        { attribute: 'inline', import: '@pdxui/ui/calendar' },
        { attribute: 'showtime', import: '@pdxui/ui/time-picker' },
        { attribute: 'mode', values: ['datetime', 'datetimerange', 'time'], import: '@pdxui/ui/time-picker' },
    ],
};
const lines = (markup: string, header = ''): string[] => partImportLines(markup, (tag) => PARTS[tag], header);

describe('partImportLines', () => {
    it('imports the part a boolean attribute makes certain', () => {
        expect(lines('<pdx-date-picker inline></pdx-date-picker>')).toEqual(['import "@pdxui/ui/calendar";']);
        expect(lines('<pdx-date-picker inline="" />')).toEqual(['import "@pdxui/ui/calendar";']);
        expect(lines('<pdx-date-picker :inline="true"></pdx-date-picker>')).toEqual(['import "@pdxui/ui/calendar";']);
    });

    it('imports the part one of the listed values asks for, written or bound to a literal', () => {
        expect(lines('<pdx-date-picker mode="datetime"></pdx-date-picker>')).toEqual(['import "@pdxui/ui/time-picker";']);
        expect(lines(`<pdx-date-picker :mode="'time'"></pdx-date-picker>`)).toEqual(['import "@pdxui/ui/time-picker";']);
        expect(lines('<pdx-date-picker mode="range"></pdx-date-picker>')).toEqual([]);
    });

    it('imports nothing where the compiler cannot read the value: the component loads the part itself', () => {
        expect(lines('<pdx-date-picker :inline="wide"></pdx-date-picker>')).toEqual([]);
        expect(lines('<pdx-date-picker :mode="mode"></pdx-date-picker>')).toEqual([]);
        expect(lines('<pdx-date-picker :inline="false"></pdx-date-picker>')).toEqual([]);
        expect(lines('<pdx-date-picker inline="false"></pdx-date-picker>')).toEqual([]);
        expect(lines('<pdx-date-picker></pdx-date-picker>')).toEqual([]);
    });

    it('reads an attribute as a component observes it, with or without its dashes and capitals', () => {
        for (const written of ['showtime', 'show-time', 'showTime', ':show-time="true"']) {
            expect(lines(`<pdx-date-picker ${written}></pdx-date-picker>`), written).toEqual(['import "@pdxui/ui/time-picker";']);
        }
    });

    it('imports each part once, in the order the markup meets them', () => {
        expect(lines('<pdx-date-picker show-time inline></pdx-date-picker><pdx-date-picker mode="time" inline></pdx-date-picker>'))
            .toEqual(['import "@pdxui/ui/time-picker";', 'import "@pdxui/ui/calendar";']);
    });

    it('leaves out a part the module already imports, and reads no other tag or attribute', () => {
        expect(lines('<pdx-date-picker inline></pdx-date-picker>', `import '@pdxui/ui/calendar';\n`)).toEqual([]);
        expect(lines('<pdx-calendar inline></pdx-calendar><div inline></div>')).toEqual([]);
        expect(lines('<pdx-date-picker placeholder="inline" title="mode datetime" @inline="x()"></pdx-date-picker>')).toEqual([]);
    });
});

describe('loadMarkupParts', () => {
    it('reads parts.json beside the manifest, and answers null where there is none or it cannot be read', () => {
        const dir = mkdtempSync(join(tmpdir(), 'pdx-parts-'));
        try {
            const manifest = join(dir, 'custom-elements.json');
            expect(loadMarkupParts(manifest)).toBeNull();
            writeFileSync(join(dir, 'parts.json'), '{ not json');
            expect(loadMarkupParts(manifest)).toBeNull();
            writeFileSync(join(dir, 'parts.json'), JSON.stringify({ parts: { 'PDX-Date-Picker': PARTS['pdx-date-picker'], 'pdx-x': [{ attribute: 'a' }] } }));
            const parts = loadMarkupParts(manifest)!;
            expect([...parts.keys()]).toEqual(['pdx-date-picker']);
            expect(parts.get('pdx-date-picker')).toEqual(PARTS['pdx-date-picker']);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
