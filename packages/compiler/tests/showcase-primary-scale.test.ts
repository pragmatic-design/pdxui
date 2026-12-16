// A showcase demo draws with the scheme's tokens, not the fixed primary scale (#1561).
//
// `--pdx-primary-100` … `-800` keep their lightness in light and dark: a sample box filled with -100 and lettered
// with -800 stayed a light-blue block on the dark page. The semantic tokens follow the scheme: the
// fill is `--pdx-color-primary-soft`, the text `--pdx-color-primary-ink`. The shade-ramps page shows
// the scale itself, on purpose.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const PAGES = join(__dirname, '..', 'demo', 'showcase-new', 'pages');

/** The files that show the scale on purpose. */
const SHOWS_THE_SCALE = new Set(['sections/design-colors/demo-design-colors-shade-ramps.pdx']);

function pdxFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) pdxFiles(full, out);
        else if (name.endsWith('.pdx')) out.push(full);
    }
    return out;
}

// Match: a use of the fixed primary scale, `var(--pdx-primary-100)`. Groups: [1]=the step
const SCALE = /var\(\s*--pdx-primary-(\d+)\s*\)/g;

describe('a showcase demo draws with the scheme\'s primary tokens (#1561)', () => {
    const files = pdxFiles(PAGES);

    it('the page that shows the scale still uses it, so the exception does not go stale', () => {
        for (const rel of SHOWS_THE_SCALE) expect(readFileSync(join(PAGES, rel), 'utf8')).toMatch(SCALE);
    });

    it('no other demo reads the fixed scale', () => {
        const found: string[] = [];
        for (const file of files) {
            const rel = relative(PAGES, file).split('\\').join('/');
            if (SHOWS_THE_SCALE.has(rel)) continue;
            readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
                if (SCALE.test(line)) found.push(`${rel}:${i + 1}`);
                SCALE.lastIndex = 0;
            });
        }
        expect(found).toEqual([]);
    });
});
