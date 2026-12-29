// Where a finding is in the file — the line and column `pdx check`, the editor and the dev console
// report.
//
// The script analyser and the declaration checks work on text the compiler has already cut up: the
// script without its directives, a declaration's own string, the assembled setup body. They know
// WHAT is wrong and not WHERE. Each finding names what it is about — a quoted declaration, a name,
// a tag — and this finds that text in the right block of the file. A finding that already carries a
// position keeps it; one whose text cannot be found keeps none, rather than a guess.

import ts from 'typescript';
import { parseSFC } from '../parser/sfc';
import { skipNonCode } from './tokenizer';
import { proposeFixes } from './fix-proposals';
import { locateOneWayEditedField } from './validate-one-way-field';
import type { ValidationWarning } from './validate';
import { parseTs } from './parse-ts';

interface Region { from: number; to: number }

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The first `'name'` a message quotes. */
const quotedName = (message: string): string | undefined => /'([\w$]+)'/.exec(message)?.[1];

/** The first `"text"` a message quotes: a declaration as written, or a name in it. */
const quotedText = (message: string): string | undefined => /"([^"\n]+)"/.exec(message)?.[1];

/** Where `re` matches inside `region`: the `nth` match (0-based), as a file offset. */
function find(source: string, region: Region | undefined, re: RegExp, nth = 0): number | undefined {
    if (!region) return undefined;
    const text = source.slice(region.from, region.to);
    const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m: RegExpExecArray | null;
    let seen = 0;
    while ((m = global.exec(text)) !== null) {
        if (seen++ === nth) return region.from + m.index;
        if (m[0] === '') global.lastIndex++;
    }
    return undefined;
}

/** The name in its declaration — `let`/`const`/`var` (a rune's too) or `function` — not the keyword. */
const declarationOf = (name: string): RegExp =>
    new RegExp(`(?<=\\b(?:let|const|var|function)\\s+)${escape(name)}\\b`);

/** One scan for all declaration diagnostics. A local can shadow a component declaration,
 * so keep the first nested match only as a fallback. Skip comments and strings. */
function declarationPositions(source: string, script?: Region): Map<string, number> {
    const positions = new Map<string, number>();
    if (!script) return positions;
    const text = source.slice(script.from, script.to);
    const top = new Set<string>();
    let depth = 0, cursor = 0;
    for (const match of text.matchAll(/\b(?:let|const|var|function)\s+([\w$]+)/g)) {
        const name = match[1];
        const at = match.index + match[0].length - name.length;
        while (cursor < at) {
            const skipped = skipNonCode(text, cursor);
            if (skipped !== null) { cursor = skipped; continue; }
            const ch = text[cursor++];
            if (ch === '{' || ch === '(' || ch === '[') depth++;
            else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
        }
        if (cursor > at || top.has(name)) continue;
        if (depth === 0) top.add(name);
        else if (positions.has(name)) continue;
        positions.set(name, script.from + at);
    }
    return positions;
}

/** Index first reads and fallback text positions once for all undeclared names. */
function templateReads(source: string, template?: Region): Map<string, number> {
    const reads = new Map<string, number>();
    if (!template) return reads;
    const first = new Map<string, number>();
    const text = source.slice(template.from, template.to);
    let interpolation = false;
    let lineStart = 0;
    for (const match of text.matchAll(/\n|\{\{|\}\}|(?<![\w$.-])[\w$]+(?![\w$-])/g)) {
        const name = match[0];
        if (name === '\n') { lineStart = match.index + 1; continue; }
        if (name === '{{' || name === '}}') { interpolation = name === '{{'; continue; }
        if (reads.has(name)) continue;
        const offset = template.from + match.index;
        if (!first.has(name)) first.set(name, offset);
        if (!interpolation) {
            const line = text.slice(lineStart, match.index);
            if (!/(?:^|\s)[:@][\w.:-]+\s*=\s*(["'])[^"']*$/.test(line) && !/@\w+\s*\([^)]*$/.test(line)) continue;
        }
        reads.set(name, offset);
    }
    for (const [name, offset] of first) if (!reads.has(name)) reads.set(name, offset);
    return reads;
}

/**
 * The offset a finding is about, by code. Each locator reads the text the message names, in the
 * block the code is raised from.
 */
function locate(w: ValidationWarning, source: string, read: (name: string) => number | undefined, declaration: (name: string) => number | undefined, script?: Region, template?: Region): number | undefined {
    const name = quotedName(w.message);
    const text = quotedText(w.message);
    switch (w.code) {
        // A `@model` is a prop (#124): its findings are found the same way.
        case 'PDX_PROP_INVALID_TYPE':
        case 'PDX_PROP_TYPE_MISMATCH':
        case 'PDX_MODEL_ATTRIBUTE_AMBIGUOUS':
        case 'PDX_PROP_ATTRIBUTE_AMBIGUOUS':
        case 'PDX_MODEL_ATTRIBUTE_UNKNOWN':
        case 'PDX_PROP_NAME_RESERVED':
        case 'PDX_PROP_DATA_NAME':
            // `@prop(icon) name` (#1317) is found as `@prop name` is, and so is the alias of
            // `@prop for as htmlFor` (#1239), whichever of the two the message names.
            return name ? find(source, script, new RegExp(`@(?:prop|model)(?:\\(\\s*icon\\s*\\))?\\s+(?:\\w+\\s+as\\s+)?${escape(name)}\\b`)) : undefined;
        // The second declaration is the one the author adds by mistake; the first was there.
        case 'PDX_DUP_PROP':
            return name ? find(source, script, new RegExp(`@(?:prop|model)(?:\\(\\s*icon\\s*\\))?\\s+${escape(name)}\\b`), 1) : undefined;
        case 'PDX_NAME_RESERVED':
            // Match: the declaration the message names, `@prop body`, `@model track`, `@slot body` (#542),
            // or the script's own, `let el`, `const emit`, `function emit`, or a part in a list, `@part toolbar, el` (#1957).
            return name ? find(source, script, new RegExp(`(?:(?:@(?:prop|model|slot)|\\b(?:let|const|var|function\\*?))\\s+|@part\\s+(?:[\\w$]+\\s*,\\s*)*)${escape(name)}\\b`)) : undefined;
        case 'PDX_TAG_RESERVED':
            // Match: the `@tag` that names a pdx- tag — a component declares one.
            return find(source, script, /@tag\s+['"]pdx-/);
        case 'PDX_PART_IN_VIEW':
            // Match: the `@part` line that declares the name the message quotes (#1110).
            return name ? find(source, script, new RegExp(`@part\\b[^;\\n]*\\b${escape(name)}\\b`)) : undefined;
        case 'PDX_LAZY_NOT_A_TAG':
        case 'PDX_LAZY_UNUSED': {
            // The `@lazy` line that names the tag the message quotes (#1778): a tag has a hyphen,
            // which `quotedName` does not read. Groups: [1]=the tag
            const tag = /@lazy '([\w-]+)'/.exec(w.message)?.[1];
            return tag ? find(source, script, new RegExp(`@lazy\\b[^;\\n]*${escape(tag)}`)) : undefined;
        }
        case 'PDX_INTERNAL_NAMED_PUBLIC':
            // Match: the `@internal` line (#1102).
            return find(source, script, /@internal\b/);
        case 'PDX_INTERNAL_COMPONENT': {
            // The import the message names (`imports ../a/x.pdx,`), else the tag it renders (`renders <x-y>`).
            // Groups: [1]=the specifier
            const spec = / imports (\S+?),/.exec(w.message)?.[1];
            if (spec) return find(source, script, new RegExp(`['"]${escape(spec)}['"]`));
            // Groups: [1]=the tag
            const tag = /renders <([\w-]+)>/.exec(w.message)?.[1];
            return tag ? find(source, template, new RegExp(`<${escape(tag)}\\b`)) : undefined;
        }
        // Match: the declaration of that name, with or without its options, `(bubbles)` (#138) or
        // `(cancelable)` (#1035).
        case 'PDX_DUP_EVENT':
            return name ? find(source, script, new RegExp(`@event(?:\\([^)]*\\))?\\s+${escape(name)}\\b`), 1) : undefined;
        case 'PDX_ATTACH_UNKNOWN':
            // Match: the attribute the message names, in the template.
            return name ? find(source, template, new RegExp(`attach:${escape(name)}\\b`)) : undefined;
        case 'PDX_EVENT_NAME_CASE':
        case 'PDX_EVENT_BUBBLES_UNUSED':
            return name ? find(source, script, new RegExp(`@event(?:\\([^)]*\\))?\\s+${escape(name)}\\b`)) : undefined;
        case 'PDX_EVENT_NAME_RESERVED': {
            // The event the message names (`@event delete would have …`), at its declaration, quoted
            // or not (#1130). Groups: [1]=the event's name
            const event = /^@event (\S+) would/.exec(w.message)?.[1];
            return event ? find(source, script, new RegExp(`@event(?:\\([^)]*\\))?\\s+['"]?${escape(event)}\\b`)) : undefined;
        }
        case 'PDX_COMMAND_TARGET_MISSING': {
            // Match: the `commandfor="…"` the message names (`commandfor 'x' names …`).
            const id = /^commandfor '([^']+)'/.exec(w.message)?.[1];
            return id ? find(source, template, new RegExp(`commandfor=["']${escape(id)}["']`)) : undefined;
        }
        case 'PDX_COMMAND_UNKNOWN': {
            // Match: the `command="…"` the message names (`command '--open' …`).
            const cmd = /^command '([^']+)'/.exec(w.message)?.[1];
            return cmd ? find(source, template, new RegExp(`(?<![\\w-])command=["']${escape(cmd)}["']`)) : undefined;
        }
        case 'PDX_PIPE_SINGLE': {
            // The interpolation the message quotes (`'{{ price | money }}' has one pipe: …`), split
            // at its last ` | ` into the value and the pipe.
            const end = w.message.indexOf(" }}' has one pipe");
            const quoted = w.message.startsWith("'{{ ") && end > 0 ? w.message.slice(4, end) : '';
            const bar = quoted.lastIndexOf(' | ');
            if (bar < 0) return undefined;
            const [value, pipe] = [quoted.slice(0, bar), quoted.slice(bar + 3)];
            return find(source, template, new RegExp(`\\{\\{\\s*${escape(value)}\\s*\\|\\s*${escape(pipe)}\\s*\\}\\}`));
        }
        case 'PDX_BINDING_MODIFIER': {
            // Match: the binding the message names (`'.lazzy' on '::value': …`), with that modifier.
            const m = /^'\.([\w()]+)' on '(::?[\w-]+)'/.exec(w.message);
            return m ? find(source, template, new RegExp(`${escape(m[2])}(?:\\.[\\w()]+)*\\.${escape(m[1])}(?=[.=])`)) : undefined;
        }
        case 'PDX_ONE_WAY_EDITED_FIELD':
            return locateOneWayEditedField(w.message, (re, nth) => find(source, template, re, nth));
        case 'PDX_TWO_WAY_NOT_MODEL': {
            // Match: the binding the message names (`'::label' on <app-field>: …`), in that tag.
            const m = /^'::([\w-]+)' on <([\w-]+)>/.exec(w.message);
            return m ? find(source, template, new RegExp(`(?<=<${escape(m[2])}\\b[^>]*)::${escape(m[1])}\\b`, 'i')) : undefined;
        }
        case 'PDX_PROP_REQUIRED':
        case 'PDX_SLOT_REQUIRED': {
            // Match: the use the message names (`<app-card> (its 2nd use) is missing …`), the nth tag.
            // Groups: [1]=the tag [2]=which use, when the template has more than one
            const m = /^<([\w-]+)> (?:\(its (\d+)(?:st|nd|rd|th) use\) )?is missing/.exec(w.message);
            return m ? find(source, template, new RegExp(`<${escape(m[1])}(?=[\\s/>])`, 'i'), m[2] ? Number(m[2]) - 1 : 0) : undefined;
        }
        case 'PDX_PART_MISSING':
        case 'PDX_PART_NAME_TAKEN':
        case 'PDX_PART_EXTERNAL_UNWRITTEN':
        case 'PDX_PART_EXTERNAL_DRAWN':
            // Match: the `@part` line that lists the name.
            return name ? find(source, script, new RegExp(`@part\\b[^;\\n]*\\b${escape(name)}\\b`)) : undefined;
        case 'PDX_PART_UNDECLARED':
            return name ? find(source, template, new RegExp(`data-part=["']${escape(name)}["']`)) : undefined;
        case 'PDX_HOST_INVALID_ATTRIBUTE': {
            // Match: the attribute the message quotes (`'::value' on @host: …`), inside the @host block.
            const attr = /^'([^']+)' on @host/.exec(w.message)?.[1];
            return attr ? find(source, script, new RegExp(`(?<=@host\\s*\\{[^}]*)${escape(attr)}`)) : undefined;
        }
        case 'PDX_STATE_NOT_BOOLEAN':
        case 'PDX_STATE_READ':
        case 'PDX_STATE_REDECLARED':
            return name ? find(source, script, new RegExp(`@state\\s+${escape(name)}\\b`)) : undefined;
        case 'PDX_VARIANTS_MALFORMED':
            // The block's opening: the message names what in it could not be read.
            return find(source, script, /@variants\b/);
        case 'PDX_EXPOSE_UNDECLARED':
        case 'PDX_EXPOSE_GET_NOT_FUNCTION':
            // Match: `@expose a, close` — the line that lists the name.
            return name ? find(source, script, new RegExp(`@expose\\b[^;\\n]*\\b${escape(name)}\\b`)) : undefined;
        case 'PDX_FETCH_NO_ERROR_UI':
        case 'PDX_FETCH_METHOD':
        case 'PDX_FETCH_TYPE_COLON':
        case 'PDX_FETCH_UNKNOWN_OPTION':
            return name ? find(source, script, new RegExp(`@fetch\\s+${escape(name)}\\b`)) : undefined;
        case 'PDX_FORM_NO_SUBMIT':
        case 'PDX_FORM_ARRAY_RULES_IGNORED': {
            // 'login' in one message, `@form order:` in the other.
            const form = name ?? /@form (\w+)/.exec(w.message)?.[1];
            return form ? find(source, script, new RegExp(`@form\\s+${escape(form)}\\b`)) : undefined;
        }
        case 'PDX_FORM_FIELD_RESERVED': {
            // Match: the field's name after its form's `@form f`, followed by its `:` or `?:`, at the name.
            const form = /@form (\w+)/.exec(w.message)?.[1];
            const field = quotedName(w.message);
            return form && field
                ? find(source, script, new RegExp(`(?<=@form\\s+${escape(form)}\\b[\\s\\S]*?)(?<![\\w$.])${escape(field)}(?=\\s*\\??\\s*:)`))
                : undefined;
        }
        case 'PDX_FORM_UNKNOWN_RULE': {
            // Match: the rule's name after its form's `@form f`, at the name.
            const form = /@form (\w+)/.exec(w.message)?.[1];
            const rule = quotedName(w.message);
            return form && rule
                ? find(source, script, new RegExp(`(?<=@form\\s+${escape(form)}\\b[\\s\\S]*?)(?<![\\w$])${escape(rule)}(?![\\w$])`))
                : undefined;
        }
        case 'PDX_ROUTE_FIELD_INVALID': {
            // Match: the field's name inside its own `@search {` / `@params {` block, at the name —
            // followed by its `:`, or, for a `@params` name alone (#564), by the end of the field.
            const rune = /^@(search|params)\b/.exec(w.message)?.[1];
            return name && rune
                ? find(source, script, new RegExp(`(?<=@${rune}\\s*\\{[^}]*)\\b${escape(name)}(?:\\s*(?:\\?\\s*)?:|\\s*[,;}\\n])`))
                : undefined;
        }
        case 'PDX_PAGE_INVALID_PATH':
        case 'PDX_PAGE_INVALID_CONSTRAINT':
        case 'PDX_PAGE_EMPTY_CONSTRAINT':
            return find(source, script, /@page\b/);
        case 'PDX_UNRESOLVED_COMPONENT': {
            const tag = /^<([\w-]+)>/.exec(w.message)?.[1];
            return tag ? find(source, template, new RegExp(`<${escape(tag)}(?![\\w-])`)) : undefined;
        }
        case 'PDX_PREFETCH_POLICY':
            // Match: `prefetch: 'x'` in a @page block — the policy the message names.
            return name ? find(source, script, new RegExp(`prefetch\\s*:\\s*['"]${escape(name)}['"]`)) : undefined;
        case 'PDX_PAGE_UNKNOWN_OPTION': {
            // Match: the option the message names in backticks, a key of the `@page` block.
            const option = /^`([\w$]+)`/.exec(w.message)?.[1];
            return option ? find(source, script, new RegExp(`(?<=@page\\b[^;]*\\{[^;]*)(?<![\\w$])${escape(option)}(?![\\w$])`)) : undefined;
        }
        case 'PDX_HANDLER_SIGNAL':
        case 'PDX_HANDLER_TARGET':
            return name ? read(name) : undefined;
        case 'PDX_DUP_SHORTCUT':
        case 'PDX_EVENT_MODIFIER':
        case 'PDX_TWO_WAY_MEMBER':
        case 'PDX_DYNAMIC_ATTRIBUTE':
        case 'PDX_KEEPALIVE_MAX':
            // Match: the `@keepAlive(…)` the message quotes, in the template.
            return text ? find(source, template, new RegExp(escape(text))) : undefined;
        case 'PDX_UNDECLARED_REF':
        case 'PDX_PRIVATE_REF':
            return name ? read(name) : undefined;
        case 'PDX_INVALID_ENUM_VALUE': {
            // Match: `<pdx-button> size="huge"` — the tag, the attribute and the value.
            const m = /^<([\w-]+)> ([\w-]+)="([^"]*)"/.exec(w.message);
            if (!m) return undefined;
            // Match: the attribute inside that tag, static or bound to the literal. Groups: [1]=up to the name.
            const re = new RegExp(`(<${escape(m[1])}\\b[^>]*?\\s):?${escape(m[2])}\\s*=\\s*["']\\s*'?${escape(m[3])}`, 'i');
            const found = template ? re.exec(source.slice(template.from, template.to)) : null;
            return found ? template!.from + found.index + found[1].length : undefined;
        }
        case 'PDX_BOOLEAN_PROP_LITERAL': {
            // Match: `<pdx-button> :loading is …` — the tag and the bound name.
            const m = /^<([\w-]+)> :([\w-]+) /.exec(w.message);
            if (!m) return undefined;
            // Match: the binding inside that tag. Groups: [1]=up to the colon.
            const re = new RegExp(`(<${escape(m[1])}\\b[^>]*?\\s):${escape(m[2])}\\s*=`, 'i');
            const found = template ? re.exec(source.slice(template.from, template.to)) : null;
            return found ? template!.from + found.index + found[1].length : undefined;
        }
        case 'PDX_CONTENT_NOT_RENDERED': {
            // Match: `<pdx-badge> has no slot` — the tag.
            const m = /^<([\w-]+)> /.exec(w.message);
            if (!m) return undefined;
            // Match: the first opening tag of that name that is not self-closing.
            const re = new RegExp(`<${escape(m[1])}\\b(?:[^>"'/]|"[^"]*"|'[^']*'|/(?!>))*>`, 'i');
            const found = template ? re.exec(source.slice(template.from, template.to)) : null;
            return found ? template!.from + found.index : undefined;
        }
        case 'PDX_I18N_UNKNOWN_OPTION': {
            // Match: the key the message names in backticks, written as a key (`numberFormat:`) after
            // the `@i18n` that holds it.
            const option = /^`([\w$]+)`/.exec(w.message)?.[1];
            return option ? find(source, script, new RegExp(`(?<=@i18n\\b[\\s\\S]*)(?<![\\w$])${escape(option)}(?=\\s*:)`)) : undefined;
        }
        case 'PDX_LOADER_UNKNOWN_OPTION': {
            // Match: "`@loader user` …" — the declaration the message names.
            const loader = /^`@loader ([\w$]+)`/.exec(w.message)?.[1];
            return loader ? find(source, script, new RegExp(`@loader\\s+${escape(loader)}\\b`)) : undefined;
        }
        case 'PDX_LOADER_READS_SETUP': {
            // Match: "The loader `loadUser` reads …" — the function the message names, at its declaration.
            const fn = /^The (?:loader|label function) `([\w$]+)`/.exec(w.message)?.[1];
            return fn ? find(source, script, declarationOf(fn)) : undefined;
        }
        case 'PDX_ACTION_UNKNOWN_OPTION':
        case 'PDX_AGENT_ACTION_UNBOUND': {
            // Match: "`@action save`: …" — the declaration the message names.
            const action = /^`@action ([\w$]+)`/.exec(w.message)?.[1];
            return action ? find(source, script, new RegExp(`@action\\s+${escape(action)}\\b`)) : undefined;
        }
        case 'PDX_STORE_EXPORT': {
            // Match: "The export `export const label = …` of a @store module" — the export's first line.
            const first = /^The export `([^`\n]*)`/.exec(w.message)?.[1];
            return first ? find(source, script, new RegExp(escape(first))) : undefined;
        }
        case 'PDX_REWRITE_FALLBACK': {
            // Match: `Fragment: <code>` — its first line, as written in the script.
            const first = /Fragment: ([^\n]*)/.exec(w.message)?.[1]?.trim();
            return first ? find(source, script, new RegExp(escape(first))) : undefined;
        }
    }
    // A declaration quoted as written (`"@prop label;"`), or a name a directive gives (`"loadMissing"`).
    if (text) {
        const at = find(source, script, new RegExp(escape(text)));
        if (at !== undefined) return at;
    }
    // A finding about a declared name: PDX_NON_REACTIVE, PDX_UNUSED_REACTIVE, PDX_CIRCULAR_DERIVED.
    if (name) return declaration(name);
    return undefined;
}

/**
 * Where the first syntax error of the setup body is, in the file. The body is the script without
 * what the analyser lifted out of it, so its lines are not the file's: the line it fails on is found
 * in the script by its text.
 */
function locateSyntaxError(body: string, source: string, script?: Region): number | undefined {
    const sf = parseTs(body);
    const d = (sf as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics?.[0];
    if (!d || typeof d.start !== 'number') return undefined;
    const at = sf.getLineAndCharacterOfPosition(d.start);
    const bodyLine = body.split('\n')[at.line];
    const written = bodyLine.trim();
    if (!written) return undefined;
    const lineStart = find(source, script, new RegExp(escape(written)));
    if (lineStart === undefined) return undefined;
    const indent = bodyLine.length - bodyLine.trimStart().length;
    return lineStart + Math.max(0, at.character - indent);
}

/** 1-based line and column of a file offset. */
function lineColumn(starts: number[], offset: number): { line: number; column: number } {
    let low = 0, high = starts.length;
    while (low + 1 < high) {
        const mid = (low + high) >>> 1;
        if (starts[mid] <= offset) low = mid;
        else high = mid;
    }
    return { line: low + 1, column: offset - starts[low] + 1 };
}

/**
 * Give every finding from one file its 1-based line and column in that file, where the text it is
 * about can be found. A finding with a line keeps it and gains a column — the first character of
 * the line's code — when it had none. `body` is the assembled setup body (`analysis.body`), which
 * PDX_SCRIPT_SYNTAX_ERROR is measured on. Then each finding gets the fix its code builds from that
 * position (`proposeFixes`). Safe to call twice: a positioned finding is left alone.
 */
export function positionWarnings(source: string, warnings: ValidationWarning[], body?: string): ValidationWarning[] {
    const descriptor = parseSFC(source);
    // A source with no block at all — a `.pdx.ts` — is a script from its first character to its
    // last: without a region every finding in it would stay without a line.
    const tagless = !descriptor.script && !descriptor.template && descriptor.styles.length === 0;
    const script = tagless ? { from: 0, to: source.length }
        : descriptor.script && !descriptor.script.src ? { from: descriptor.script.start, to: descriptor.script.end } : undefined;
    const template = descriptor.template && !descriptor.template.src ? { from: descriptor.template.start, to: descriptor.template.end } : undefined;
    const lines = source.split('\n');
    const starts = [0];
    for (let i = 1; i < lines.length; i++) starts.push(starts[i - 1] + lines[i - 1].length + 1);
    let reads: Map<string, number> | undefined;
    let declarations: Map<string, number> | undefined;
    const declaration = (name: string) => (declarations ??= declarationPositions(source, script)).get(name);
    const read = (name: string) => (reads ??= templateReads(source, template)).get(name);
    for (const w of warnings) {
        if (w.line === undefined) {
            const at = w.code === 'PDX_SCRIPT_SYNTAX_ERROR'
                ? (body ? locateSyntaxError(body, source, script) : undefined)
                : locate(w, source, read, declaration, script, template);
            if (at !== undefined) Object.assign(w, lineColumn(starts, at));
        } else if (w.column === undefined) {
            const text = lines[w.line - 1] ?? '';
            w.column = text.length - text.trimStart().length + 1;
        }
    }
    // A fix is built from the position just found, so it is attached here.
    return proposeFixes(source, warnings, starts);
}
