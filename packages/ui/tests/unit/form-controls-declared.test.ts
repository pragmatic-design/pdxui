// parts.json says which components a schema-driven form draws each field type with, and the compiler
// imports a form whose schema it can read without its controls and with those. A type missing here
// only costs weight: the form then comes with every control. A type named with the wrong component,
// or without one it needs, is a field that does not draw. So the table is held to the form template's
// own (TYPE_TAG), and its components to the ones the form's whole entry imports.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TYPE_TAG } from '../../src/form-template/form-template-controls';

const UI = join(__dirname, '..', '..');
const { formControls } = JSON.parse(readFileSync(join(UI, 'parts.json'), 'utf8')) as { formControls: Record<string, string[]> };
const manifest = JSON.parse(readFileSync(join(UI, 'custom-elements.json'), 'utf8')) as { modules: { path: string; declarations: { tagName?: string }[] }[] };
const tagOfModule = new Map(manifest.modules.flatMap((m) => m.declarations.filter((d) => d.tagName).map((d) => [m.path.replace(/^src\//, ''), d.tagName!] as const)));

/** The tags the modules a file imports by relative path register. */
function importedTags(file: string): string[] {
    const source = readFileSync(join(UI, 'src', file), 'utf8');
    // Match: a side-effect import of a sibling component. Groups: [1]=its path from src/
    return [...source.matchAll(/^import '\.\.\/([\w-]+\/[\w.-]+\.pdx)';/gm)].map((m) => tagOfModule.get(m[1])).filter((tag): tag is string => !!tag);
}

describe('parts.json: the controls of a form', () => {
    it('names every field type the form template draws, and no other', () => {
        expect(Object.keys(formControls).sort()).toEqual(Object.keys(TYPE_TAG).sort());
    });

    it('draws each type with the component the form template does, first in its list', () => {
        for (const [type, tags] of Object.entries(formControls)) expect(tags[0], type).toBe(TYPE_TAG[type]);
    });

    it('names, in all, the controls the whole form imports: none left out, none invented', () => {
        // The form's own entry draws text and select; its whole entry adds the rest, and the wizard,
        // which is a layout and not a field type.
        const whole = new Set([...importedTags('form-template/other-controls.ts'), 'pdx-input', 'pdx-select']);
        whole.delete('pdx-wizard');
        expect([...new Set(Object.values(formControls).flat())].sort()).toEqual([...whole].sort());
    });

    it('the form\'s own entry does import the two controls no type has to bring', () => {
        expect(importedTags('form-template/pdx-form-template.pdx')).toEqual(expect.arrayContaining(['pdx-input', 'pdx-select']));
    });
});
