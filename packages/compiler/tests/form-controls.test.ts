// A form whose schema the compiler can read was imported without its controls only when every field
// was a text or a select; one date, one checkbox, and it came with all fifteen a schema could name. A
// closed schema names its types, so the form now comes without controls and with the ones of those
// types, which the component package names in its parts.json (form-imports.ts).

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile } from '../src/plugin';
import { loadFormControls } from '../src/part-imports';

const CONTROLS: Record<string, string[]> = {
    text: ['pdx-input'], select: ['pdx-select'], date: ['pdx-date-picker'], number: ['pdx-number-input'],
    radio: ['pdx-radio-group', 'pdx-radio'],
};
const schema = (types: string[]) => `const schema = $derived({ fields: [${types.map((type, i) => `{ name: 'f${i}', type: '${type}' }`).join(', ')}] });`;
const FORM = '<pdx-auto-form :schema="schema"></pdx-auto-form>';

function compiled(types: string[], template = FORM, controls: Record<string, string[]> | null = CONTROLS) {
    const result = compile(`<template>${template}</template><script>${schema(types)}</script>`, 'form-page.pdx', undefined, undefined, {
        production: true, logWarnings: false,
        importPathOf: () => '@pdxui/ui/auto-form',
        basicFormPathOf: () => '@pdxui/ui/auto-form/basic',
        ...(controls ? { formControlsOf: (type: string) => controls[type] ?? null } : {}),
    });
    return { basic: [...(result.basicForms ?? [])], controls: [...(result.formControls ?? [])].sort() };
}

describe('the controls of a closed schema', () => {
    it('a schema with a date and a number gets the form without controls, and those two', () => {
        expect(compiled(['text', 'select', 'date', 'number'])).toEqual({
            basic: ['pdx-auto-form'],
            controls: ['pdx-date-picker', 'pdx-input', 'pdx-number-input', 'pdx-select'],
        });
    });

    it('a type drawn with two components brings both', () => {
        expect(compiled(['radio']).controls).toEqual(['pdx-radio', 'pdx-radio-group']);
    });

    it('a type the package does not name is no proof: the form comes whole, and nothing beside it', () => {
        expect(compiled(['text', 'signature'])).toEqual({ basic: [], controls: [] });
    });

    it('a package that names no controls keeps the rule it had: text and select, or the whole form', () => {
        expect(compiled(['text', 'select'], FORM, null)).toEqual({ basic: ['pdx-auto-form'], controls: [] });
        expect(compiled(['text', 'date'], FORM, null)).toEqual({ basic: [], controls: [] });
    });

    it('a schema may say, beside its fields, what draws no other component', () => {
        const page = (extra: string) => compile(`<template>${FORM}</template><script>function check() { return {}; } const schema = $derived({ fields: [{ name: 'a', type: 'date' }], ${extra} });</script>`,
            'form-page.pdx', undefined, undefined, {
                production: true, logWarnings: false, importPathOf: () => '@pdxui/ui/auto-form', basicFormPathOf: () => '@pdxui/ui/auto-form/basic',
                formControlsOf: (type: string) => CONTROLS[type] ?? null,
            });
        for (const extra of ['validate: check', 'columns: 6', "layout: 'grid'", "layout: 'horizontal', columns: 4, validate: check"]) {
            expect([...(page(extra).formControls ?? [])], extra).toEqual(['pdx-date-picker']);
        }
        // The wizard is a component of its own, sections are not read here, and a layout the compiler
        // cannot read could be the wizard.
        for (const extra of ["layout: 'wizard'", 'sections: []', 'layout: kind', "saveMode: 'auto'", '...more']) {
            expect([...(page(extra).basicForms ?? [])], extra).toEqual([]);
        }
    });

    it('a form inside @defer is imported by the block: only text and select are proven there', () => {
        const deferred = `@defer (idle) { ${FORM} }`;
        expect(compiled(['text', 'select'], deferred).basic).toEqual(['pdx-auto-form']);
        // A control imported beside a deferred form would be in the component's own graph.
        expect(compiled(['text', 'date'], deferred)).toEqual({ basic: [], controls: [] });
    });

    it('two forms of one component share the proof, and the controls are those of both schemas', () => {
        const source = `<template><pdx-auto-form :schema="a"></pdx-auto-form><pdx-auto-form :schema="b"></pdx-auto-form></template>`
            + `<script>const a = $derived({ fields: [{ name: 'x', type: 'date' }] }); const b = $derived({ fields: [{ name: 'y', type: 'number' }] });</script>`;
        const result = compile(source, 'two-forms.pdx', undefined, undefined, {
            production: true, logWarnings: false, importPathOf: () => '@pdxui/ui/auto-form', basicFormPathOf: () => '@pdxui/ui/auto-form/basic',
            formControlsOf: (type: string) => CONTROLS[type] ?? null,
        });
        expect([...(result.formControls ?? [])].sort()).toEqual(['pdx-date-picker', 'pdx-number-input']);
    });
});

describe('the editor of an inline edit whose type is written', () => {
    const EDITORS: Record<string, string[]> = { text: [], date: [], number: ['pdx-number-input'], select: ['pdx-select'] };
    function inline(template: string, editors: Record<string, string[]> | null = EDITORS) {
        const result = compile(`<template>${template}</template><script></script>`, 'inline-page.pdx', undefined, undefined, {
            production: true, logWarnings: false,
            importPathOf: () => '@pdxui/ui/inline-edit',
            basicFormPathOf: () => '@pdxui/ui/inline-edit/basic',
            ...(editors ? { inlineEditorsOf: (type: string) => editors[type] ?? null } : {}),
        });
        return { basic: [...(result.basicForms ?? [])], controls: [...(result.formControls ?? [])].sort() };
    }

    it('a number and a select get the inline edit without editors, and those two', () => {
        expect(inline('<pdx-inline-edit type="number"></pdx-inline-edit><pdx-inline-edit type="select"></pdx-inline-edit><pdx-inline-edit type="date"></pdx-inline-edit>'))
            .toEqual({ basic: ['pdx-inline-edit'], controls: ['pdx-number-input', 'pdx-select'] });
    });

    it('a type edited with the browser\'s own input brings nothing beside it', () => {
        expect(inline('<pdx-inline-edit type="date"></pdx-inline-edit>')).toEqual({ basic: ['pdx-inline-edit'], controls: [] });
    });

    it('a type the package does not name, a bound type, or none written, is no proof', () => {
        for (const tag of ['<pdx-inline-edit type="signature"></pdx-inline-edit>', '<pdx-inline-edit :type="kind"></pdx-inline-edit>',
            '<pdx-inline-edit></pdx-inline-edit>', '<pdx-inline-edit type="number"></pdx-inline-edit><pdx-inline-edit :type="kind"></pdx-inline-edit>']) {
            expect(inline(tag), tag).toEqual({ basic: [], controls: [] });
        }
    });

    it('a package that names no editors keeps the rule it had: text alone', () => {
        expect(inline('<pdx-inline-edit type="text"></pdx-inline-edit>', null)).toEqual({ basic: ['pdx-inline-edit'], controls: [] });
        expect(inline('<pdx-inline-edit type="number"></pdx-inline-edit>', null)).toEqual({ basic: [], controls: [] });
    });

    it('inside @defer only text is proven: the block imports the inline edit, not an editor beside it', () => {
        expect(inline('@defer (idle) { <pdx-inline-edit type="number"></pdx-inline-edit> }')).toEqual({ basic: [], controls: [] });
        expect(inline('@defer (idle) { <pdx-inline-edit type="text"></pdx-inline-edit> }').basic).toEqual(['pdx-inline-edit']);
    });
});

describe('the table a component package gives', () => {
    let root: string;
    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'pdx-form-controls-')); });
    afterEach(() => { rmSync(root, { recursive: true, force: true }); });
    const manifest = () => join(root, 'custom-elements.json');

    it('is read from parts.json beside the manifest, tags in lower case', () => {
        writeFileSync(join(root, 'parts.json'), JSON.stringify({ formControls: { date: ['PDX-Date-Picker'], radio: ['pdx-radio-group', 'pdx-radio'] } }));
        expect([...(loadFormControls(manifest()) ?? [])]).toEqual([['date', ['pdx-date-picker']], ['radio', ['pdx-radio-group', 'pdx-radio']]]);
    });

    it('is nothing for a package without one, with a broken one, or with an entry that is not a list of tags', () => {
        expect(loadFormControls(manifest())).toBeNull();
        writeFileSync(join(root, 'parts.json'), '{ not json');
        expect(loadFormControls(manifest())).toBeNull();
        writeFileSync(join(root, 'parts.json'), JSON.stringify({ formControls: { date: 'pdx-date-picker', number: [] } }));
        expect(loadFormControls(manifest())).toBeNull();
    });
});
