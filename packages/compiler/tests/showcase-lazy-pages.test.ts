// The showcase loads one page at a time (#1559).
//
// Its index.html imported every page eagerly, `import.meta.glob('./pages/*.pdx', { eager: true })`:
// each full load of the dev server asked for every page and every section, some 465 modules, and the
// tenth full navigation in one tab stalled in Chromium's HTTP cache, revalidating them (with the
// browser cache off it did not; the production build, a few cached chunks, never did). The plugin
// scans `pages/` and gives the dev server a route table, so the outlet imports the page it shows, as
// the service-desk showcase does. This holds the entry to that: no eager glob of the pages.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const INDEX = join(__dirname, '..', 'demo', 'showcase-new', 'index.html');

// Match: an eager import.meta.glob, `import.meta.glob('…', { eager: true })`. Groups: [1]=the pattern
const EAGER_GLOB = /import\.meta\.glob\(\s*['"]([^'"]+)['"]\s*,\s*\{[^}]*eager\s*:\s*true/;

describe('the showcase loads one page at a time (#1559)', () => {
    it('the pattern finds an eager glob', () => {
        expect("import.meta.glob('./pages/*.pdx', { eager: true });").toMatch(EAGER_GLOB);
    });

    it('its entry imports no page eagerly: the router imports the page it shows', () => {
        expect(readFileSync(INDEX, 'utf8')).not.toMatch(EAGER_GLOB);
    });
});
