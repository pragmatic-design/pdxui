// parts.json must still be what the components say.
//
// It is committed and shipped: the compiler reads it from the installed package to know what to import
// beside a component. It was written by hand and held by tests that compared it with the code; it is
// now generated from that code (scripts/gen-parts.mjs), and this test is what says a component changed
// and the file did not. Regenerated in memory: the generator's file I/O is behind its main.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — plain .mjs build script, no type declarations by design
import { generatedText } from '../../scripts/gen-parts.mjs';

const committed = readFileSync(join(__dirname, '..', '..', 'parts.json'), 'utf8').replace(/\r\n/g, '\n');

describe('the committed parts.json is what the components produce', () => {
    it('regenerated something to compare against', async () => {
        // The control: a generator that found nothing would agree with an empty file.
        const fresh = JSON.parse(await generatedText());
        expect(Object.keys(fresh.parts).length).toBeGreaterThan(0);
        expect(Object.keys(fresh.formControls).length).toBeGreaterThan(10);
        expect(Object.keys(fresh.inlineEditors).length).toBeGreaterThan(5);
    });

    it('is the generator\'s text, to the character', async () => {
        expect(committed, 'run `pnpm --dir packages/ui run parts` and commit the result').toBe(await generatedText());
    });
});
