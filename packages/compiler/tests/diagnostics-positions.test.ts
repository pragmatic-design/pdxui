// Every diagnostic one file produces says where it is: a 1-based line and column.
//
// That includes everything the script analyser raises and every check on a declaration, with
// columns that are always 1-based, and PDX_SCRIPT_SYNTAX_ERROR's line counted from the file, not
// from the assembled setup body. Each row below is one code: a file that produces it, and the text
// of the line the finding must point at.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';
import { validate } from '../src/compiler/validate';
import { analyzeScript } from '../src/compiler/script-analyzer';
import { parseSFC } from '../src/parser/sfc';
import { parseTemplate } from '../src/parser/template';
import { positionWarnings } from '../src/compiler/position-warnings';
import { DIAGNOSTICS } from '../src/diagnostics/catalog';
import type { ValidationWarning } from '../src/compiler/validate';

const pdx = (template: string, script: string, style = ''): string =>
    `<template>\n  ${template}\n</template>\n<script>\n${script}\n</script>\n${style ? `<style scoped>\n${style}\n</style>\n` : ''}`;

describe('positions for many declarations', () => {
    it('indexes the script once and prefers top-level declarations over shadows', () => {
        const names = Array.from({ length: 200 }, (_, i) => 'signal' + i);
        const source = ['// const signal0 = 0;', 'function f() { let signal1 = 1; }',
            ...names.map(name => 'let ' + name + ' = $signal(0);')].join('\r\n');
        const warnings: ValidationWarning[] = names.map(name => ({
            code: 'PDX_UNUSED_REACTIVE', severity: 'info', message: `Reactive variable '${name}' is unused.`,
        }));
        let scans = 0;
        const exec = RegExp.prototype.exec;
        RegExp.prototype.exec = function (this: RegExp, text: string) {
            if (text === source && this.lastIndex === 0) scans++;
            return exec.call(this, text);
        };
        try {
            positionWarnings(source, warnings);
        } finally {
            RegExp.prototype.exec = exec;
        }
        expect(warnings.map(w => [w.line, w.column])).toEqual(names.map((_, i) => [i + 3, 5]));
        expect(scans).toBeLessThan(30);
    });
});

interface Row {
    src: string;
    /** Text that appears only on the line the finding must point at. */
    at: string;
    /** How the code is produced: compile() (default), or validate() with a resolver that knows no tag. */
    via?: 'compile' | 'validate-unknown-tags';
    /** The file the source is compiled as, when the code depends on its name. Default: `x.pdx`. */
    file?: string;
}

const BUTTON_PROPS = new Set(['variant', 'size', 'disabled', 'maxItems']);

const ROWS: Record<string, Row> = {
    PDX_RAW_INTERPOLATION: { src: pdx('<p title="${n}">x</p>', 'let n = $signal(1);'), at: 'title="${n}"' },
    PDX_UNKNOWN_ENTITY: { src: pdx('<p>x</p>\n  <button>&tims;</button>', ''), at: '&tims;' },
    PDX_DEFER_UNKNOWN_TRIGGER: { src: pdx('@defer (viewprt) { <p>x</p> }', ''), at: '@defer (viewprt)' },
    PDX_HYDRATE_UNKNOWN_TRIGGER: { src: pdx('<p>x</p>\n  @hydrate (visible) { <p>y</p> }', ''), at: '@hydrate (visible)' },
    PDX_HANDLER_SIGNAL: { src: pdx('<button @click="save">Save</button>', 'let save = $signal(() => 1);'), at: 'save' },
    PDX_TWO_WAY_MEMBER: { src: pdx('<input ::value="user.name">', "let user = $signal({ name: '' });"), at: 'user.name' },
    PDX_DUP_SHORTCUT: { src: pdx('<button @keydown.enter.prevent="save()" @keydown.prevent.enter="save()">Save</button>', 'function save() {}'), at: '@keydown.prevent.enter' },
    PDX_EVENT_MODIFIER: { src: pdx('<button @keydown.entr="save">Save</button>', 'function save() {}'), at: '@keydown.entr' },
    PDX_HANDLER_TARGET: { src: pdx('<button @click="n++">{{ n }}</button>', 'const n = 1;'), at: 'n++' },
    PDX_DYNAMIC_ATTRIBUTE: { src: pdx('<component :is="view" class="panel" />', "let view = $signal('app-view');"), at: 'class' },
    PDX_KEEPALIVE_MAX: { src: pdx('<p>x</p>\n  <component :is="view" @keepAlive(0)></component>', "let view = $signal('pdx-a');"), at: '@keepAlive(0)' },
    PDX_DYNAMIC_CONTENT: { src: pdx('<p>x</p>\n  <component :is="view"><b>lost</b></component>', "let view = $signal('pdx-a');"), at: '<b>lost</b>' },
    PDX_UNKNOWN_DIRECTIVE: { src: pdx("<p>first</p>\n  <p>@tooltip ('a') { x }</p>", ''), at: '@tooltip' },
    PDX_NON_REACTIVE: { src: pdx('<p>{{ count }}</p>', 'let count = 0;\nfunction bump() { count = count + 1; }'), at: 'let count = 0;' },
    PDX_SCRIPT_SYNTAX_ERROR: { src: pdx('<p>x</p>', 'let a = $signal(1);\nlet b = ;'), at: 'let b = ;' },
    PDX_UNKNOWN_DECLARATION: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@expose;'), at: '@expose;' },
    PDX_RUNE_MEMBER: { src: pdx('<p>{{ d }}</p>', '@prop n: number = 1;\nconst d = $derived.by(() => n * 2);'), at: '$derived.by(' },
    PDX_RUNE_POSITION: { src: pdx('<p>x</p>', "let a = $signal(1);\nfunction reset() {\n  let draft = $signal('');\n}"), at: "$signal('')" },
    PDX_DUP_DECLARATION: { src: pdx('<p>{{ a }}</p>', "@prop a: string = 'x';\nlet a = $signal(1);"), at: 'let a = $signal(1);' },
    PDX_PROP_NO_TYPE: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@prop label;'), at: '@prop label;' },
    PDX_PROP_INVALID_TYPE: { src: pdx('<p>{{ items }}</p>', '@prop items: Array<string = [];'), at: '@prop items' },
    PDX_PROP_TYPE_MISMATCH: { src: pdx('<p>{{ n }}</p>', "let a = $signal(1);\n@prop n: number = 'x';"), at: '@prop n: number' },
    PDX_MODEL_ATTRIBUTE_AMBIGUOUS: { src: pdx('<p>{{ value }}</p>', 'let a = $signal(1);\n@model value: string | number = 1;'), at: '@model value' },
    PDX_PROP_NAME_RESERVED: { src: pdx('<p>x</p>', "let a = $signal(1);\n@prop for: string = '';"), at: '@prop for' },
    PDX_PROP_ATTRIBUTE_AMBIGUOUS: { src: pdx('<p>{{ columns }}</p>', "let a = $signal(1);\n@prop columns: number | 'auto' = 3;"), at: '@prop columns' },
    PDX_PROP_DATA_NAME: { src: pdx('<p>{{ dataLocales.length }}</p>', 'let a = $signal(1);\n@prop dataLocales: string[] = [];'), at: '@prop dataLocales' },
    PDX_MODEL_ATTRIBUTE_UNKNOWN: { src: pdx('<p>{{ value }}</p>', "let a = $signal(1);\n@model value: string = '' { attribute: date };"), at: '@model value' },
    PDX_DUP_PROP: { src: pdx('<p>{{ a }}</p>', "@prop a: string = 'x';\n@prop a: string = 'y';"), at: "@prop a: string = 'y';" },
    PDX_MALFORMED_EVENT: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@event (saved): number;'), at: '@event (saved)' },
    PDX_EVENT_NAME_RESERVED: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@event delete: { id: string };'), at: '@event delete' },
    PDX_DUP_EVENT: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@event changed: number;\n@event changed: string;'), at: '@event changed: string;' },
    PDX_EVENT_NAME_CASE: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@event savedItem: number;'), at: '@event savedItem' },
    PDX_ATTACH_UNKNOWN: { src: pdx('<p>{{ a }}</p>\n<input attach:toltip />', 'let a = $signal(1);'), at: 'attach:toltip' },
    PDX_EVENT_BUBBLES_UNUSED: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@event(bubbles) saved: number;'), at: '@event(bubbles) saved' },
    PDX_EXPOSE_UNDECLARED: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@expose close;'), at: '@expose close;' },
    PDX_EXPOSE_GET_NOT_FUNCTION: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@expose get a;'), at: '@expose get a;' },
    PDX_COMMAND_TARGET_MISSING: { src: pdx('<p>{{ a }}</p>\n<button commandfor="gone" command="close">x</button>', 'let a = $signal(1);'), at: 'commandfor="gone"' },
    PDX_COMMAND_UNKNOWN: { src: pdx('<p>{{ a }}</p>\n<button commandfor="d" command="show">x</button><dialog id="d"></dialog>', 'let a = $signal(1);'), at: 'command="show"' },
    PDX_PIPE_SINGLE: { src: pdx('<p>{{ a }}</p>\n<p>{{ a | up }}</p>', 'let a = $signal(1);\nfunction up(v) { return v; }'), at: '{{ a | up }}' },
    PDX_BINDING_MODIFIER: { src: pdx('<p>{{ a }}</p>\n<input ::value.lazzy="a" />', 'let a = $signal(1);'), at: '::value.lazzy' },
    PDX_ONE_WAY_EDITED_FIELD: { src: pdx('<p>{{ a }}</p>\n<input :value="a" />\n<input\n  :value="a" @input="a = $event.target.value" />', 'let a = $signal(1);'), at: ':value="a" @input' },
    PDX_TWO_WAY_NOT_MODEL: { src: pdx('<p>{{ a }}</p>\n<app-field\n  ::label="a"></app-field>', 'let a = $signal(1);'), at: '::label="a"' },
    PDX_TAG_RESERVED: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@tag \'pdx-badge\';'), at: "@tag 'pdx-badge';" },
    PDX_INTERNAL_NAMED_PUBLIC: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@internal;'), at: '@internal;', file: 'pdx-x.pdx' },
    PDX_LAZY_NOT_A_TAG: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@lazy icon;'), at: '@lazy icon;' },
    PDX_LAZY_UNUSED: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@lazy pdx-icon;'), at: '@lazy pdx-icon;' },
    PDX_INTERNAL_COMPONENT: { src: pdx('<p>x</p>\n  <app-inner></app-inner>', ''), at: '<app-inner>' },
    PDX_PROP_REQUIRED: { src: pdx('<p>{{ a }}</p>\n<app-card :id="a"></app-card>\n  <app-card></app-card>', 'let a = $signal(1);'), at: '<app-card></app-card>' },
    PDX_NAME_RESERVED: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@prop label: string;\n@prop track: string;'), at: '@prop track' },
    PDX_SLOT_REQUIRED: { src: pdx('<p>{{ a }}</p>\n<app-list>@snippet row(u) { <b>{{ u }}</b> }</app-list>\n  <app-list></app-list>', 'let a = $signal(1);'), at: '<app-list></app-list>' },
    PDX_PART_MISSING: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@part trigger;'), at: '@part trigger;' },
    PDX_PART_NAME_TAKEN: { src: pdx('<p data-part="label">{{ label() }}</p>', "@part label;\nfunction label() { return ''; }"), at: '@part label;' },
    PDX_PART_EXTERNAL_UNWRITTEN: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@part(external) panel;'), at: '@part(external) panel;' },
    PDX_PART_EXTERNAL_DRAWN: { src: pdx('<p data-part="panel">{{ a }}</p>', "let a = $signal(1);\n@part(external) panel;\nfunction m(el) { el.dataset.part = 'panel'; }"), at: '@part(external) panel;' },
    PDX_PART_UNDECLARED: { src: pdx('<p data-part="popup">{{ a }}</p>', 'let a = $signal(1);'), at: 'data-part="popup"' },
    PDX_HOST_INVALID_ATTRIBUTE: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@host {\n  role="button"\n  data-part="x"\n}'), at: 'data-part="x"' },
    PDX_MALFORMED_STATE: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@state label-;'), at: '@state label-;' },
    PDX_STATE_READ: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@state shown;\nfunction f() { if (shown) a = 2; }'), at: '@state shown;' },
    PDX_STATE_REDECLARED: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@state shown;\nlet shown = false;'), at: '@state shown;' },
    PDX_STATE_NOT_BOOLEAN: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\n@state busy = a;'), at: '@state busy' },
    PDX_CIRCULAR_DERIVED: { src: pdx('<p>{{ a }}</p>', 'const a = $derived(b + 1);\nconst b = $derived(a + 1);'), at: 'const a = $derived' },
    PDX_UNUSED_REACTIVE: { src: pdx('<p>{{ shown }}</p>', 'let shown = $signal(1);\nlet unused = $signal(0);'), at: 'let unused' },
    PDX_EMPTY_FOR: { src: pdx('@for (items as item; track item) {}', 'let items = $signal([1]);'), at: '@for (items' },
    PDX_VIRTUAL_SHAPE: { src: pdx('<p>x</p>\n  <ul><li>Header</li>@for (items as item; track item) @virtual { <li>{{ item }}</li> }</ul>', 'let items = $signal([1]);'), at: '@virtual {' },
    PDX_VIRTUAL_TRANSITION: { src: pdx("<p>x</p>\n  <ul>@for (items as item; track item) @move(200) @virtual { <li>{{ item }}</li> }</ul>", 'let items = $signal([1]);'), at: '@move(200)' },
    PDX_AWAIT_NO_LOADING: { src: pdx('@await (ready) { <p>ok</p> }', 'let ready = $signal(Promise.resolve());'), at: '@await (ready)' },
    PDX_AWAIT_TIMING: { src: pdx('<p>{{ a }}</p>\n@await (ready) { minMs: 500, maxMs: 300 } { <p>ok</p> } @loading { <i>…</i> }', 'let a = $signal(1);\nlet ready = $signal(Promise.resolve());'), at: '@await (ready) { minMs' },
    PDX_FETCH_INVALID: { src: pdx('<p>x</p>', "let a = $signal(1);\n@fetch users: 'nomethod';"), at: '@fetch users' },
    PDX_FETCH_NO_ERROR_UI: { src: pdx('<p>{{ users.data() }}</p>', "@fetch users: 'GET /api/users' as string[];"), at: '@fetch users' },
    PDX_PREFETCH_POLICY: { src: pdx('<p>x</p>', "let a = 1;\n@page '/x' { prefetch: 'visible' };"), at: "@page '/x'" },
    PDX_PAGE_UNKNOWN_OPTION: { src: pdx('<p>x</p>', "let a = 1;\n@page '/x' { guard: 'admin' };"), at: "@page '/x'" },
    PDX_I18N_UNKNOWN_OPTION: { src: pdx('<p>x</p>', "let a = 1;\n@i18n {\n  locales: ['en'];\n  numberFormat: {};\n}"), at: 'numberFormat:' },
    PDX_SETUP_REDUNDANT: { src: '<template>\n  <p>{{ a }}</p>\n</template>\n<script setup>\nlet a = $signal(1);\n</script>\n', at: '<script setup>' },
    PDX_REMOVED_FORM: { src: pdx('<p>{{ label }}</p>', "const props = defineProps({ label: { type: String, default: 'a' } });"), at: 'defineProps' },
    PDX_FETCH_METHOD: { src: pdx('<p>{{ hits }}</p>', "let a = $signal(1);\n@fetch hits: 'POST /api/search';"), at: '@fetch hits' },
    PDX_FETCH_TYPE_COLON: { src: pdx('<p>{{ user }}</p>', "let a = $signal(1);\n@fetch user: 'GET /api/user' : User;"), at: '@fetch user' },
    PDX_FETCH_UNKNOWN_OPTION: { src: pdx('<p>{{ users }}</p>', "let a = $signal(1);\n@fetch users: 'GET /api/users' { stalTime: 1 };"), at: '@fetch users' },
    PDX_ACTION_UNKNOWN_OPTION: { src: pdx('<p>{{ a }}</p>', "let a = $signal(1);\n@action save() with { retries: 2 } {\n  await Promise.resolve(a);\n}"), at: '@action save' },
    PDX_ACTION_ARG_TYPE: { src: pdx('<pdx-button :action="save" :action-arg="true">Save</pdx-button>', '@action save(id: number) { await Promise.resolve(id); }'), at: ':action-arg=' },
    PDX_AGENT_ACTION_UNBOUND: { src: pdx('<p>{{ a }}</p>', "let a = $signal(1);\n@action save() with { agent: 'Save' } {\n  await Promise.resolve(a);\n}"), at: '@action save' },
    PDX_FORM_NO_SUBMIT: { src: pdx('<p>{{ login }}</p>', 'let a = $signal(1);\n@form login: { email: string { required } };'), at: '@form login' },
    PDX_FORM_ARRAY_RULES_IGNORED: { src: pdx('<p>{{ order }}</p>', 'let a = $signal(1);\n@form order: { lines: [{ name: string { required } }] };'), at: '@form order' },
    PDX_FORM_UNKNOWN_RULE: { src: pdx('<p>{{ f }}</p>', 'let a = $signal(1);\n@form f: { name: string { required, shout } };'), at: 'shout' },
    PDX_FORM_FIELD_RESERVED: { src: pdx('<p>{{ f }}</p>', 'let a = $signal(1);\n@form f: { email: string, reset: boolean };'), at: 'reset' },
    PDX_FORM_REQUIRED_IN_MARKUP: { src: pdx('<p>{{ f }}</p>\n  <pdx-input ::value="f.email" required></pdx-input>', 'let a = $signal(1);\n@form f: { email: string };\nfunction send() { f.handleSubmit(() => {}); }'), at: '::value="f.email" required' },
    PDX_FORM_FIELD_UNPARSED: { src: pdx('<p>{{ x }}</p>', 'let a = $signal(1);\n@form x: {\n  a: string,\n  weird: <<nonsense>>\n};'), at: 'weird' },
    PDX_REWRITE_FALLBACK: { src: pdx('<div>{{ count }}</div>', 'let count = $signal(0);\nfunction bump() { count = ( }'), at: 'function bump()' },
    PDX_PAGE_INVALID_PATH: { src: pdx('<p>x</p>', "@page 'users';"), at: "@page 'users'" },
    PDX_PAGE_INVALID_CONSTRAINT: { src: pdx('<p>x</p>', "@page '/u/:id(foo)';"), at: "@page '/u/:id(foo)'" },
    PDX_PAGE_EMPTY_CONSTRAINT: { src: pdx('<p>x</p>', "@page '/u/:id()';"), at: "@page '/u/:id()'" },
    PDX_ROUTE_FIELD_INVALID: { src: pdx('<p>x</p>', "@page '/u';\n@search {\n  page: number = 1,\n  q: 'string'\n};"), at: "q: 'string'" },
    PDX_LOADER_NOT_FOUND: { src: pdx('<p>x</p>', "@page '/u';\n@loader gone: loadMissing;"), at: '@loader gone: loadMissing' },
    PDX_LOADER_READS_SETUP: { src: pdx('<p>x</p>', "@page '/u';\n@loader rows: loadRows;\nconst base = '/api';\nasync function loadRows() { return fetch(base); }"), at: 'async function loadRows' },
    PDX_LOADER_UNKNOWN_OPTION: { src: pdx('<p>{{ user.data() }}</p>', "@page '/u';\n@loader user: loadUser { stale: 1 };\nasync function loadUser() { return 1; }"), at: '@loader user' },
    PDX_LABEL_NOT_FOUND: { src: pdx('<p>x</p>', "@page '/u/:id' { label: missingLabel };"), at: 'missingLabel' },
    PDX_GLOBAL_SELECTOR: { src: pdx('<p class="y">x</p>', 'let a = $signal(1);', ':global(.x) .y { margin: 0; }'), at: ':global(.x)' },
    PDX_VARIANTS_MALFORMED: { src: pdx('<p>x</p>', 'let a = $signal(1);\n@variants { size: { sm, md } = xl; }'), at: '@variants' },
    PDX_VARIANT_UNKNOWN: { src: pdx('<p class="x">x</p>', '@variants { size: { sm } = sm; }', '.x { margin: 0; }\n@variant size(xl) { .x { margin: 1px; } }'), at: 'size(xl)' },
    PDX_VARIANT_UNSTYLED: { src: pdx('<p class="x">x</p>', 'let a = $signal(1);\n@variants {\n  tone: { a, b } = a;\n}', '.x { margin: 0; }'), at: 'tone: {' },
    PDX_DOCUMENT_QUERY: { src: pdx('<p>{{ a }}</p>', "let a = $signal(1);\nconst el = document.querySelector('.x');"), at: 'document.querySelector' },
    PDX_PROP_WRITE: { src: pdx('<p @click="f">{{ a }}</p>', "@prop a: string = '';\nfunction f() { a = 'x'; }"), at: "a = 'x'" },
    PDX_LISTENER_LEAK: { src: pdx('<p>{{ a }}</p>', "let a = $signal(1);\nwindow.addEventListener('resize', () => {});"), at: 'window.addEventListener' },
    PDX_DERIVED_WRITE: { src: pdx('<p @click="f">{{ d.x }}</p>', 'let s = $signal(1);\nconst d = $derived({ x: s });\nfunction f() { d.x = 2; }'), at: 'd.x = 2' },
    PDX_SIGNAL_MUTATED_IN_PLACE: { src: pdx('<p @click="f">{{ items.length }}</p>', 'let items = $signal([1]);\nfunction f() { items.push(2); }'), at: 'items.push(2)' },
    PDX_HAND_WRITTEN_SIGNAL: { src: pdx('<p>{{ name }}</p>', "let a = $signal(1);\nconst name = signal('World');"), at: "name = signal('World')" },
    PDX_UNKNOWN_PROP: { src: pdx('<pdx-button :variantt="v">b</pdx-button>', "let v = $signal('a');"), at: ':variantt' },
    PDX_UNKNOWN_ICON: { src: pdx('<pdx-icon name="refresh-cw"></pdx-icon>', "let v = $signal('a');"), at: 'refresh-cw' },
    PDX_PROP_NAME_CASE: { src: pdx('<pdx-button :maxitems="v">b</pdx-button>', 'let v = $signal(1);'), at: ':maxitems' },
    PDX_IGNORE_WITHOUT_REASON: { src: pdx('<p>x</p>\n  <!-- pdx-ignore PDX_RAW_INTERPOLATION -->', 'let a = $signal(1);'), at: 'pdx-ignore PDX_RAW' },
    PDX_UNDECLARED_REF: { src: pdx('<p>missing as text</p>\n  <p>{{ missing }}</p>', 'let a = $signal(1);'), at: '{{ missing }}' },
    PDX_PRIVATE_REF: { src: pdx('<p>_kept as text</p>\n  <p>{{ _kept }}</p>', 'let _kept = $signal(1);'), at: '{{ _kept }}' },
    PDX_INVALID_ENUM_VALUE: { src: pdx('<pdx-button size="huge">b</pdx-button>', 'let a = $signal(1);'), at: 'size="huge"' },
    PDX_BOOLEAN_PROP_LITERAL: { src: pdx('<p>b</p>\n  <pdx-button :loading="\'false\'">b</pdx-button>', 'let a = $signal(1);'), at: ':loading=' },
    PDX_CONTENT_NOT_RENDERED: { src: pdx('<p>b</p>\n  <pdx-badge>3</pdx-badge>', 'let a = $signal(1);'), at: '<pdx-badge>' },
    PDX_UNRESOLVED_COMPONENT: { src: pdx('<pdx-nope></pdx-nope>', 'let a = $signal(1);'), at: '<pdx-nope>', via: 'validate-unknown-tags' },
    PDX_RUNTIME_CLASS: { src: pdx('<p>x</p>\n  <div :class="\'pdx-\' + kind"></div>', "let kind = $signal('table');"), at: ':class=' },
    PDX_STORE_EXPORT: { src: pdx('<div></div>', "@store menu;\nlet s = $signal('a');\nexport const label = () => s;"), at: 'export const label' },
    PDX_SCRIPT_EXPORT: { src: pdx('<p>{{ a }}</p>', 'let a = $signal(1);\nexport const TAX = 0.22;'), at: 'export const TAX' },
};

/**
 * Codes this table does not produce from one file through compile()/validate(), each with where its
 * position is measured instead. A code in neither list fails the guard below.
 */
const ELSEWHERE: Record<string, string> = {
    PDX_UNKNOWN_FORMAT: 'a runtime warning in development, in the browser console: no source position — i18n-named-formats.test.ts',
    PDX_RAW_INTERPOLATION_IN_BINDING: 'stops the compile; the position is in the error — raw-interpolation-in-binding.test.ts',
    PDX_TS_UNSUPPORTED: 'stops the compile; the construct is quoted in the message — erase-types.test.ts',
    PDX_DUPLICATE_SCRIPT: 'a parse error: stops the compile, its line is in the message — duplicate-blocks.test.ts',
    PDX_DUPLICATE_TEMPLATE: 'a parse error: stops the compile, its line is in the message — duplicate-blocks.test.ts',
    PDX_MARKUP_OUTSIDE_TEMPLATE: 'a parse error: stops the compile, its line is in the message — markup-outside-template.test.ts',
    PDX_IMPORT_NAME_TAKEN: 'stops the compile; the import is quoted in the message — core-import-alias-taken.test.ts',
    PDX_INLINE_NODE_UNSUPPORTED: 'unreachable today (catalog)',
    PDX_LIBRARY_INTERNALS: 'carries its line from the style scan — design-checks.test.ts',
    PDX_EFFECT_STATE: 'carries its line from the data-flow scan — design-checks-data-flow.test.ts',
    PDX_OVERLAY_NOT_DEFERRED: 'needs the library\'s models; carries the line of the run\'s first overlay — overlay-not-deferred.test.ts',
    PDX_SEVERAL_PIECES: 'pdx check heuristic, carries its line — design-heuristics.test.ts',
    PDX_VERSION_COUNTER: 'pdx check heuristic, carries its line — design-heuristics.test.ts',
    PDX_ROUTE_RENDERS: 'pdx check heuristic, carries its line — design-heuristics.test.ts',
    PDX_SHARED_STYLES: 'pdx check heuristic, carries its line — design-heuristics.test.ts',
    PDX_COLOUR_LITERAL: 'pdx check heuristic, carries its line — design-heuristics.test.ts',
    PDX_REPEATED_LOGIC: 'cross-file, carries the line of each copy — cli check-command.test.ts',
    PDX_SHARED_LOADING: 'cross-file, carries the line of each route — cli check-command.test.ts',
    PDX_IGNORE_UNUSED: 'reported by pdx check only, which runs every check, at the comment — cli check-ignore.test.ts',
    PDX_TAG_COLLISION_RESOLVER: 'about two files, not a line in one',
    PDX_PART_IN_VIEW: 'needs the @internal view on disk; its line, the @part that names it, is asserted in internal-component.test.ts',
    PDX_TAG_COLLISION: 'about two files, not a line in one',
    PDX_INLINE_BINDINGS_IGNORED: 'about the vite.config.ts, not a .pdx — inline-bindings-ignored.test.ts',
    PDX_EMPTY_SOURCE: 'an empty file has no line',
    PDX_I18N_MISSING_KEY: 'a key in a JSON locale file, not a .pdx',
    PDX_TS: 'TypeScript\'s position, mapped by the language server — packages/cli/tests/check-types.test.ts asserts the line',
};

function produce(code: string, row: Row): ValidationWarning | undefined {
    if (row.via === 'validate-unknown-tags') {
        const d = parseSFC(row.src);
        const analysis = analyzeScript(d.script!.content, 'x.pdx');
        const ws = validate(analysis, parseTemplate(d.template!.content), 'x.pdx', { isKnownTag: () => false });
        return positionWarnings(row.src, ws).find((w) => w.code === code);
    }
    const r = compile(row.src, row.file ?? 'x.pdx', [], undefined, {
        propsOf: (tag) => (tag === 'pdx-button' ? BUTTON_PROPS : null),
        enumValues: (tag, prop) => (tag === 'pdx-button' && prop === 'size' ? ['sm', 'md', 'lg'] : null),
        modelsOf: (tag) => (tag === 'app-field' ? new Set(['value']) : null),
        requiredPropsOf: (tag) => (tag === 'app-card' ? new Set(['id']) : null),
        requiredSlotsOf: (tag) => (tag === 'app-list' ? new Set(['row']) : null),
        // An internal component of another folder than the row's (#1102).
        internalFileOf: (tag) => (tag === 'app-inner' ? '/elsewhere/inner.pdx' : null),
        eventHeardAbove: () => false,
        // An icon set of one name (#1996).
        iconNames: new Set(['refresh']),
        iconPropsOf: () => null,
        // One boolean prop (#1996).
        booleanPropsOf: (tag) => (tag === 'pdx-button' ? new Set(['loading']) : null),
        // One component with no slot (#1996).
        slotlessTags: new Set(['pdx-badge']),
        // A design package's map with one class (#1564): a prefix of `pdx-` alone bounds nothing.
        classSheets: new Map([['pdx-table', ['@pdxui/design/components/table']]]),
    });
    return r.warnings.find((w) => w.code === code);
}

describe('every diagnostic from one file points at its line', () => {
    for (const [code, row] of Object.entries(ROWS)) {
        it(code, () => {
            const w = produce(code, row);
            expect(w, `${code} was not produced by its row`).toBeTruthy();
            const lines = row.src.split('\n');
            const want = lines.findIndex((l) => l.includes(row.at)) + 1;
            expect(want, `the row's marker '${row.at}' is not in its source`).toBeGreaterThan(0);
            expect(w!.line, `${code} points at ${w!.line}, its line is ${want}: ${lines[want - 1]}`).toBe(want);
            expect(w!.column, `${code} has no column`).toBeGreaterThanOrEqual(1);
            expect(w!.column!, `${code}'s column is past its line`).toBeLessThanOrEqual(lines[want - 1].length + 1);
        });
    }
});

// A script-only file — a `.pdx.ts`, or a `.pdx` with no `<template>` — goes through compileScriptOnly,
// which must position the analyser's findings too, or every code comes back with no line. The whole
// file is its script.
const SCRIPT_ROWS: Record<string, { file: string; src: string; at: string }> = {
    PDX_STORE_EXPORT: { file: 'menu.pdx.ts', src: "@store menu;\nlet s = $signal('a');\nexport const label = () => s;\n", at: 'export const label' },
    PDX_FETCH_INVALID: { file: 'api.pdx.ts', src: "let a = $signal(1);\n@fetch users: 'nomethod';\n", at: '@fetch users' },
    PDX_PROP_NO_TYPE: { file: 'tagless.pdx', src: '<script>\nlet a = $signal(1);\n@prop label;\n</script>\n', at: '@prop label;' },
};

describe('every diagnostic from a script-only file points at its line', () => {
    for (const [code, row] of Object.entries(SCRIPT_ROWS)) {
        it(`${code} in ${row.file}`, () => {
            const w = compile(row.src, row.file).warnings.find((x) => x.code === code);
            expect(w, `${code} was not produced by its row`).toBeTruthy();
            const lines = row.src.split('\n');
            const want = lines.findIndex((l) => l.includes(row.at)) + 1;
            expect(w!.line, `${code} points at ${w!.line}, its line is ${want}`).toBe(want);
            expect(w!.column, `${code} has no column`).toBeGreaterThanOrEqual(1);
        });
    }
});

describe('the table covers the catalog', () => {
    it('every code is either produced by a row or measured elsewhere, with the reason', () => {
        const uncovered = Object.keys(DIAGNOSTICS).filter((c) => !(c in ROWS) && !(c in ELSEWHERE));
        expect(uncovered, 'add a row (or a reason in ELSEWHERE) for these codes').toEqual([]);
    });
});
