// A class whose name the library builds at run time from the bare `pdx-` prefix can be any class: a
// reading of which CSS rules an app can match has to know where each one lands and what it is built
// from. Every such site is declared beside the code (`@class-producer`), the components' declarations
// are generated into class-producers.json, and this test is what says a site appeared, moved or went
// and its declaration did not: in the components, in core and in the router.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — plain .mjs build script, no type declarations by design
import { barePrefixSites, declared, generatedText, modules, producersOf } from '../../scripts/gen-class-producers.mjs';

const PACKAGES = join(__dirname, '..', '..', '..');
const committed = readFileSync(join(__dirname, '..', '..', 'class-producers.json'), 'utf8').replace(/\r\n/g, '\n');

describe('a name built from the bare prefix', () => {
    it('is counted where a string ends before a plus and where a template literal opens, and nowhere else', () => {
        expect(barePrefixSites("el.className = 'pdx-' + tone;")).toBe(1);
        expect(barePrefixSites('el.className = `pdx-${variant} pdx-split-arrow`;')).toBe(1);
        expect(barePrefixSites('<a :class="\'pdx-\' + variant">')).toBe(1);
        // A prefix that bounds the classes it can become is not the bare one.
        expect(barePrefixSites("el.className = 'pdx-alert-' + kind;")).toBe(0);
        expect(barePrefixSites('el.className = `pdx-alert-${kind}`;')).toBe(0);
        // A longer name, a class written out, and a comment that quotes one.
        expect(barePrefixSites('const scope = `data-pdx-${id}`; style.setProperty(`--pdx-${name}`, v);')).toBe(0);
        expect(barePrefixSites("el.className = 'pdx-ghost';")).toBe(0);
        expect(barePrefixSites("// takes `pdx-${variant}` at run time\n/* 'pdx-' + x */\n<!-- 'pdx-' + y -->")).toBe(0);
        // A `//` inside a string is no comment: what follows it on the line is still read.
        expect(barePrefixSites("const url = 'https://x'; el.className = 'pdx-' + tone;")).toBe(1);
    });

    it('is declared with the element that takes it, what it is built from and the class without a value', () => {
        const source = '// @class-producer [data-part="action"] takes pdx-{actions[].tone} else pdx-ghost\n// @class-producer .a, .b takes pdx-{variant}\n';
        expect(declared(source).producers).toEqual([
            { sink: '[data-part="action"]', input: 'actions[].tone', else: 'pdx-ghost' },
            { sink: '.a, .b', input: 'variant' },
        ]);
    });
});

describe('the committed class-producers.json is what the components declare', () => {
    it('regenerated something to compare against', () => {
        // The control: a generator that found nothing would agree with an empty table.
        const fresh = JSON.parse(generatedText()) as { producers: Record<string, { sites: number; writes: { prop?: string; default?: string }[] }> };
        expect(Object.keys(fresh.producers)).toEqual(['pdx-bulk-actions', 'pdx-dropdown-menu', 'pdx-share', 'pdx-split-button']);
        // A name built from a prop carries the prop's own default, read from its declaration.
        expect(fresh.producers['pdx-split-button'].writes[0]).toMatchObject({ prop: 'variant', default: 'primary' });
    });

    it('is the generator\'s text, to the character', () => {
        expect(committed, 'run `pnpm --dir packages/ui run class-producers` and commit the result').toBe(generatedText());
    });
});

describe('core and the router declare theirs too', () => {
    // No table is generated for them: what they write is a transition's name, which the compiler reads
    // from the template or the route that names it. The declaration is held all the same, so that a
    // new site is a decision and not an accident. `producersOf` throws on a module whose sites and
    // declarations disagree.
    it('every site in core is declared, and the one string that is no class is marked', () => {
        const core = join(PACKAGES, 'core', 'src');
        expect(Object.keys(producersOf(core))).toEqual(['renderer/transitions.ts']);
        const marked = (modules(core) as string[]).filter((file) => declared(readFileSync(file, 'utf8')).notClasses > 0);
        expect(marked.map((file) => file.replace(/\\/g, '/').slice(core.length + 1))).toEqual(['renderer/template.ts']);
    });

    it('every site in the router is declared', () => {
        expect(Object.keys(producersOf(join(PACKAGES, 'router', 'src')))).toEqual(['outlet.ts']);
    });
});
