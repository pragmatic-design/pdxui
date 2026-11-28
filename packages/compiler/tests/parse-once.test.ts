// A compile parses each distinct TypeScript text once (#1485).
//
// About thirteen passes read a module's script and its expressions, and each parsed them for itself:
// on the library's 117 modules, TypeScript's parse was 41% of the compiler's time. `parseTs` shares
// one tree per text for the length of a `compile()`; these hold the sharing, and that nothing outlives
// the compile.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../src/plugin';
import { parseTs, parseCounts } from '../src/compiler/parse-ts';

/** A module of the library with a script, template bindings and handlers: what most passes read. */
const file = join(__dirname, '..', '..', 'ui', 'src', 'select', 'pdx-select.pdx');
const source = readFileSync(file, 'utf8');

const reset = () => { parseCounts.calls = 0; parseCounts.parses = 0; parseCounts.texts = null; };

describe('a compile parses each text once', () => {
    beforeEach(reset);

    it('the passes share the parse of a text they all read', () => {
        compile(source, file.replace(/\\/g, '/'));
        expect(parseCounts.calls, 'no pass parsed through parseTs').toBeGreaterThan(0);
        expect(parseCounts.parses, `${parseCounts.calls} parses asked for, ${parseCounts.parses} made: nothing was shared`)
            .toBeLessThan(parseCounts.calls);
    });

    it('a second compile of the same module parses again: nothing is kept between modules', () => {
        compile(source, file.replace(/\\/g, '/'));
        const first = parseCounts.parses;
        reset();
        compile(source, file.replace(/\\/g, '/'));
        expect(parseCounts.parses).toBe(first);
    });

    it('the control: outside a compile, every call parses', () => {
        const a = parseTs('let x = 1;');
        const b = parseTs('let x = 1;');
        expect(a).not.toBe(b);
        expect([parseCounts.calls, parseCounts.parses]).toEqual([2, 2]);
    });
});
