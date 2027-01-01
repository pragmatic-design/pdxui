// parts.json names the parts a component draws for certain when a template writes an attribute, and the
// compiler imports each with the component. A name here that the library does not have would be an
// import an app cannot resolve, or a rule that never fires: every tag, attribute and value is one the
// manifest declares, and every import is an export of this package.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const UI = join(__dirname, '..', '..');
const read = (file: string): unknown => JSON.parse(readFileSync(join(UI, file), 'utf8'));

interface Part { attribute: string; values?: string[]; import: string }
interface Attribute { name: string; fieldName?: string; type?: { text?: string } }
interface Declaration { tagName?: string; attributes?: Attribute[]; members?: { name: string; type?: { text?: string } }[] }

const { parts } = read('parts.json') as { parts: Record<string, Part[]> };
const manifest = read('custom-elements.json') as { modules: { declarations: Declaration[] }[] };
const pkg = read('package.json') as { name: string; exports: Record<string, unknown>; files: string[] };
const declarations = new Map(manifest.modules.flatMap((m) => m.declarations).filter((d) => d.tagName).map((d) => [d.tagName!, d]));

describe('parts.json', () => {
    it('is shipped with the package, and names at least one part', () => {
        expect(pkg.files).toContain('parts.json');
        expect(Object.keys(parts).length).toBeGreaterThan(0);
    });

    for (const [tag, rules] of Object.entries(parts)) {
        describe(tag, () => {
            const declaration = declarations.get(tag);

            it('is a component of the manifest', () => {
                expect(declaration, `${tag} is not in custom-elements.json`).toBeDefined();
            });

            for (const rule of rules) {
                it(`${rule.attribute}${rule.values ? ` = ${rule.values.join(' | ')}` : ''} → ${rule.import}`, () => {
                    const attribute = declaration?.attributes?.find((a) => a.name === rule.attribute);
                    expect(attribute, `${tag} has no attribute ${rule.attribute}`).toBeDefined();
                    const type = attribute?.type?.text ?? declaration?.members?.find((m) => m.name === attribute?.fieldName)?.type?.text ?? '';
                    // A rule without values is a boolean. One with values is a string; where the manifest
                    // enumerates its values, each of the rule's is one of them.
                    if (!rule.values) expect(type, `${tag}.${rule.attribute} is not a boolean`).toBe('boolean');
                    else if (type.includes("'")) for (const value of rule.values) expect(type, `${tag}.${rule.attribute} does not take '${value}'`).toContain(`'${value}'`);
                    else expect(type, `${tag}.${rule.attribute} is not a string`).toBe('string');
                    expect(rule.import.startsWith(pkg.name + '/'), `${rule.import} is not a module of ${pkg.name}`).toBe(true);
                    expect(Object.keys(pkg.exports), `${rule.import} is not an export of ${pkg.name}`).toContain('.' + rule.import.slice(pkg.name.length));
                });
            }
        });
    }
});
