// The entity table is the WHATWG list it is generated from (#1497).
//
// src/compiler/html-entities.generated.ts is written by scripts/gen-html-entities.mjs from
// scripts/html-entities.whatwg.json, and committed. Regenerated in memory here, so a hand edit or a new
// list that was not generated fails the gate.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — plain .mjs build script, no type declarations by design
import { generatedText } from '../scripts/gen-html-entities.mjs';
import { HTML_ENTITIES, LEGACY_ENTITIES } from '../src/compiler/html-entities.generated';

const ROOT = join(__dirname, '..');
const list = JSON.parse(readFileSync(join(ROOT, 'scripts', 'html-entities.whatwg.json'), 'utf8')) as Record<string, unknown>;

describe('the HTML entity table', () => {
    it('is what the list generates', () => {
        const committed = readFileSync(join(ROOT, 'src', 'compiler', 'html-entities.generated.ts'), 'utf8');
        expect(committed, 'out of date — run: node packages/compiler/scripts/gen-html-entities.mjs').toBe(generatedText(list));
    });

    it('has every name of the standard, the legacy forms apart', () => {
        // The control: a list read wrong, or an empty one, would generate an empty table that matches.
        expect(Object.keys(list).length).toBe(2231);
        expect(Object.keys(HTML_ENTITIES).length + Object.keys(LEGACY_ENTITIES).length).toBe(2231);
        expect(HTML_ENTITIES.times).toBe('×');
        expect(LEGACY_ENTITIES.copy).toBe('©');
    });
});
