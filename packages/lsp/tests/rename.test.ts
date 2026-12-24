// LSP L2 — rename: local symbols, cross-file @prop/@event, component tag + file.

import { describe, it, expect } from 'vitest';
import { Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { findTagOccurrencesInScript } from '../src/utils/occurrences';
import { analyzeDocument } from '../src/utils/compiler-bridge';
import { prepareRename, getRenameEdits, InvalidRenameError } from '../src/capabilities/rename';
import { buildComponentIndex } from '../src/utils/component-index';

const COUNTER_URI = 'file:///counter.pdx';
const APP_URI = 'file:///app.pdx';

const counter = [
    '<template><button @click="emitChanged">{{ label }}</button></template>',
    '<script>',
    "@prop label: string = 'Hi';",
    '@event changed: number;',
    'let count = $signal(0);',
    'function emitChanged() { changed(count); count++; }',
    '</script>',
].join('\n');

const app = [
    '<template>',
    '  <app-counter :label="title" @changed="onChange" />',
    '  <app-counter label="static" />',
    '</template>',
    '<script>',
    "let title = $signal('x');",
    'function onChange(n) { return n; }',
    '</script>',
].join('\n');

const counterDoc = analyzeDocument(counter, 'counter.pdx');
const files = [{ uri: COUNTER_URI, content: counter }, { uri: APP_URI, content: app }];
const index = buildComponentIndex(files);
const dummyRange = Range.create(2, 6, 2, 11);

function symbolRename(word: string, newName: string) {
    return getRenameEdits({
        word, newName, source: counter, descriptor: counterDoc.descriptor, analysis: counterDoc.analysis,
        uri: COUNTER_URI, files, index,
    });
}

it('renames a model’s derived event in every consumer, preserving modifiers and unrelated tags', () => {
    const source = counter.replace('@prop', '@model');
    const { descriptor, analysis } = analyzeDocument(source, 'counter.pdx');
    const content = '<template><app-counter ::label="msg" @label-change.once="accept"/><app-other @label-change="keep"/></template>';
    const consumers = [APP_URI, 'file:///other.pdx'].map(uri => ({ uri, content }));
    const edit = getRenameEdits({ word: 'label', newName: 'userName', source, descriptor, analysis,
        uri: COUNTER_URI, files: consumers });
    for (const { uri } of consumers) {
        const doc = TextDocument.create(uri, 'pdx', 1, content);
        expect(TextDocument.applyEdits(doc, edit!.changes![uri])).toBe(
            '<template><app-counter ::userName="msg" @user-name-change.once="accept"/><app-other @label-change="keep"/></template>');
    }
});

describe('prepareRename', () => {
    it('allows a local symbol, returning the range under the cursor', () => {
        expect(prepareRename({ word: 'count', source: counter, descriptor: counterDoc.descriptor, analysis: counterDoc.analysis, wordRange: dummyRange }))
            .toEqual(dummyRange);
    });

    it('allows a component tag (now renamable)', () => {
        expect(prepareRename({ word: 'app-counter', source: app, descriptor: null, analysis: null, wordRange: dummyRange }))
            .toEqual(dummyRange);
    });

    it('rejects unknown identifiers and missing word range', () => {
        expect(prepareRename({ word: 'nope', source: counter, descriptor: counterDoc.descriptor, analysis: counterDoc.analysis, wordRange: dummyRange })).toBeNull();
        expect(prepareRename({ word: 'count', source: counter, descriptor: counterDoc.descriptor, analysis: counterDoc.analysis, wordRange: null })).toBeNull();
    });
});

describe('rename — local symbol', () => {
    it('rewrites a signal across script + template of the current file only', () => {
        const edit = symbolRename('count', 'total')!;
        expect(Object.keys(edit.changes!)).toEqual([COUNTER_URI]);
        // declaration + changed(count) + count++ = 3
        expect(edit.changes![COUNTER_URI]).toHaveLength(3);
    });

    it('throws on an invalid identifier', () => {
        expect(() => symbolRename('count', '1bad')).toThrow(InvalidRenameError);
    });
});

describe('rename — @prop / @event cross-file', () => {
    it('updates reads inside directives and quoted bindings, preserving strings and shadows', () => {
        const template = "<template>@if (label) {<input :value=\"label || 'fallback'\"><b>{{ label }}</b><i>{{ 'label' }}</i>}</template>";
        const local = "function f(label: string) { return label; }";
        const source = [template, '<script>', "@prop label: string = 'Hi';", local, 'function g() { return label; }', '</script>'].join('\n');
        const { descriptor, analysis } = analyzeDocument(source, 'counter.pdx');
        const edit = getRenameEdits({ word: 'label', newName: 'renamed', source, uri: COUNTER_URI, descriptor, analysis, files: [] })!;
        const doc = TextDocument.create(COUNTER_URI, 'pdx', 1, source);
        const result = TextDocument.applyEdits(doc, edit.changes![COUNTER_URI]);
        expect(result).toBe([
            "<template>@if (renamed) {<input :value=\"renamed || 'fallback'\"><b>{{ renamed }}</b><i>{{ 'label' }}</i>}</template>",
            '<script>', "@prop renamed: string = 'Hi';", local, 'function g() { return renamed; }', '</script>',
        ].join('\n'));
        expect(analyzeDocument(result, 'counter.pdx').analysis?.props[0].name).toBe('renamed');
    });

    it.each([
        ['label', 'caption', 'label="ok"', 'caption="ok"'],
        ['userName', 'displayName', ':user-name="x" :userName="y"', ':display-name="x" :displayName="y"'],
        ['changed', 'updated', '@changed.once="onChange"', '@updated.once="onChange"'],
    ])('edits only attribute names for %s', (word, newName, before, after) => {
        const source = counter.replace('@event', '@prop userName: string;\n@event');
        const { descriptor, analysis } = analyzeDocument(source, 'counter.pdx');
        const render = (attrs: string) => `<!-- <app-counter ${before} /> -->\r\n<app-counter title="my label here" ${attrs}/>`;
        const content = render(before);
        const edit = getRenameEdits({ word, newName, source, uri: COUNTER_URI, descriptor, analysis, files: [{ uri: APP_URI, content }] })!;
        expect(TextDocument.applyEdits(TextDocument.create(APP_URI, 'pdx', 1, content), edit.changes![APP_URI])).toBe(render(after));
    });

    it('maps all 2,000 tag ranges after a surrogate pair and CRLF', () => {
        const line = "const name = '😀'; document.createElement('app-card');\r\n";
        const ranges = findTagOccurrencesInScript(line.repeat(2000), 'app-card');
        expect(ranges).toHaveLength(2000);
        const start = line.indexOf('app-card');
        expect(ranges.every((r, i) => r.start.line === i && r.start.character === start && r.end.character === start + 8)).toBe(true);
    });

    it('updates the @prop declaration and every consumer attribute', () => {
        const edit = symbolRename('label', 'caption')!;
        // counter.pdx: @prop decl + {{ label }} = 2
        expect(edit.changes![COUNTER_URI]).toHaveLength(2);
        // app.pdx: :label + label="static" = 2
        expect(edit.changes![APP_URI]).toHaveLength(2);
        expect(edit.changes![APP_URI].every(e => e.newText === 'caption')).toBe(true);
    });

    it('updates the @event declaration and consumer listeners', () => {
        const edit = symbolRename('changed', 'updated')!;
        // counter.pdx: @event decl + changed(count) = 2
        expect(edit.changes![COUNTER_URI]).toHaveLength(2);
        // app.pdx: @changed = 1
        expect(edit.changes![APP_URI]).toHaveLength(1);
    });
});

describe('rename — component tag + source file', () => {
    it('renames every usage and renames the defining file', () => {
        const edit = getRenameEdits({
            word: 'app-counter', newName: 'app-tally', source: app, descriptor: null, analysis: null,
            uri: APP_URI, files, index,
        })!;
        expect(edit.documentChanges).toBeDefined();
        const dc = edit.documentChanges as any[];
        // a RenameFile op for counter.pdx → tally.pdx
        const rename = dc.find(c => c.kind === 'rename');
        expect(rename).toBeDefined();
        expect(rename.oldUri).toBe(COUNTER_URI);
        expect(rename.newUri).toBe('file:///tally.pdx');
        // text edits for the two usages in app.pdx
        const appEdit = dc.find(c => c.textDocument?.uri === APP_URI);
        expect(appEdit.edits).toHaveLength(2);
    });

    it('rejects an invalid tag name', () => {
        expect(() => getRenameEdits({
            word: 'app-counter', newName: 'Tally', source: app, descriptor: null, analysis: null,
            uri: APP_URI, files, index,
        })).toThrow(InvalidRenameError);
    });
});
