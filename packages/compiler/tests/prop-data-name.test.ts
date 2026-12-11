// PDX_PROP_DATA_NAME (#1878): a prop whose attribute starts with `data-` can only be written as a string.
//
// A binding `:data-x="…"` writes the dataset, on every element, a component's included
// (`isAttributeBinding` in codegen-template-inline.ts, after core's `bindProperty`). So `@prop dataLocales:
// string[]` is reached only through `setAttribute('data-locales', …)`: an array arrives as one string, and
// nothing said so. The app-frame block (#1876) met it; its prop is now `content-locales`.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../src/plugin';
import { analyzeScript } from '../src/compiler/script-analyzer';

const analyse = (line: string) => analyzeScript(`${line}\n`, 'frame.pdx');
const codes = (line: string) => analyse(line).warnings.map(w => w.code);

describe('PDX_PROP_DATA_NAME', () => {
    it('fires on a prop whose attribute is data-…, names the attribute and suggests a rename', () => {
        const w = analyse('@prop dataLocales: string[] = [];').warnings.find(x => x.code === 'PDX_PROP_DATA_NAME');
        expect(w?.severity).toBe('warn');
        expect(w?.message).toContain('data-locales');
        expect(w?.message).toContain('string');
        expect(w?.hint).toMatch(/rename/i);
    });

    it("fires on a model's public name too, and on an aliased prop's", () => {
        expect(codes('@model dataValue: string[] = [];')).toContain('PDX_PROP_DATA_NAME');
        expect(codes('@prop dataSet as set: string[] = [];')).toContain('PDX_PROP_DATA_NAME');
    });

    it('is reported at the @prop line of the old app-frame source', () => {
        const source = "<template><p>{{ dataLocales.length }}</p></template>\n<script>\n@prop title: string = '';\n@prop dataLocales: string[] = [];\n</script>\n";
        const w = compile(source, 'frame.pdx').warnings.find(x => x.code === 'PDX_PROP_DATA_NAME');
        expect(w?.line).toBe(4);
    });

    it("is reported on the app-frame block's preferences, with the prop named as its draft named it", () => {
        // The block's source today, its `contentLocales` written back as `dataLocales`, the draft of #1876.
        const file = join(__dirname, '..', '..', 'blocks', 'app-frame', 'frame-preferences.pdx');
        const source = readFileSync(file, 'utf-8').replace(/contentLocales/g, 'dataLocales').replace(/content-locales/g, 'data-locales');
        const line = source.split('\n').findIndex(l => /^@prop dataLocales:/.test(l.trim())) + 1;
        expect(line, 'the draft declares the prop').toBeGreaterThan(0);
        const w = compile(source, file).warnings.filter(x => x.code === 'PDX_PROP_DATA_NAME');
        expect(w.map(x => x.line)).toEqual([line]);
    });

    it('says nothing for data, database, or an alias named data…', () => {
        expect(codes("@prop data: string = '';")).not.toContain('PDX_PROP_DATA_NAME');
        expect(codes("@prop database: string = '';")).not.toContain('PDX_PROP_DATA_NAME');
        expect(codes('@prop rows as dataRows: string[] = [];')).not.toContain('PDX_PROP_DATA_NAME');
    });
});
