import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { pivotBindings } from '../../scripts/gen-pivot-bindings.mjs';

const read = (file: string) => readFileSync(join(__dirname, '../../src/pivot-grid', file), 'utf8').replaceAll('\r\n', '\n');
const component = read('pdx-pivot-grid.pdx');
const report = read('pivot-report.ts');

it('keeps the live object and helper types in sync with the pivot declarations', () => {
    expect(pivotBindings(component, report)).toEqual({ component, report });
});

it('projects new declarations with model writeback and typed event payloads', () => {
    const next = pivotBindings(component.replace('@prop aggregate', `@prop added: boolean = false;
@model choice: string = '';
@event 'pdx-confirm': { id: string };
@prop aggregate`), report);
    expect(next.component).toContain('get added() { return added; }');
    expect(next.component).not.toContain('set added(');
    expect(next.component).toContain('get choice() { return choice; }, set choice(value) { choice = value; }');
    expect(next.component).toContain('pdxConfirm: payload => pdxConfirm(payload)');
    expect(next.report).toContain('readonly added: boolean;');
    expect(next.report).toContain('    choice: string;');
    expect(next.report).toContain('pdxConfirm(value: { id: string }): void;');
});
