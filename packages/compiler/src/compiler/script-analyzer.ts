// Script Analyzer — parses <script> with decorator+rune syntax.
// Extracts: @prop, @event, @slot, $signal, $derived, $effect, lifecycle hooks.
// Scans top-level declarations for auto-expose.
// Also detects malformed declarations and emits warnings.

import type { ValidationWarning } from './validate';
import type {
    PropInfo, EventInfo, SlotInfo, SignalDecl, DerivedDecl, ExportDecl,
    StoreDecl, WatchDecl, FetchDecl, FormDecl, FormFieldDecl, RouteInfo,
    GlobalStoreDirective, HeadInfo, I18nInfo, ProvideDecl, InjectDecl, ScriptAnalysis, StateDecl, HostAttr,
    ScriptSnippet, ActionInfo,
} from './script-analyzer-types';
import { parseHostBlock } from './host-block';
import { parseI18nBlock, I18N_KEYS } from './i18n-block';
import { parseVariantsBlock, variantProps, type VariantAxis } from './variants';
import { DEFAULT_TAG_PREFIX, RESERVED_TAG_PREFIX } from './tag-prefix';
import {
    tsToRuntimeType, extractCallBody, splitWatchArgs, extractBlock,
    parseInlineFormSchema, parseFormOptions, parsePageOptions, parseSearchParams, normalizeStatementsWithOrigins,
    extractTypeAnnotation, parseFetchDecl, fetchOptionKeys, FETCH_OPTION_KEYS, PREFETCH_POLICIES, extractSearchBlock,
    parseRouteParams, splitAtTopLevelCommas, invalidRouteFields, PAGE_OPTIONS,
    routeTitleOf, stringLiteralValue,
} from './script-analyzer-helpers';
import { readLoaderOptions } from './loader-options';
import { readModelOptions, propOptionsOf, attributeReadingIsAmbiguous, ATTRIBUTE_READINGS } from './model-options';
import { propDataNameWarning } from './prop-data-name';
import { maskNonCode, skipNonCode, findClosing, splitAtDepthZero } from './tokenizer';
import { importedLocalNames } from './import-names';
import { coreRuntimeNames } from './core-import-names';
import { destructuredNames } from './destructured-names';
import { RUNE_CALL, readDeclarators } from './rune-declarations';
import { misplacedRunes } from './validate-rune-position';
import { DECORATOR_RUNES } from './runes';
import { DEFER_TRIGGERS, parseDeferTriggers, unknownHydrateTriggers } from './defer-triggers';
import { liftStoreExports } from './store-exports';
import { readActionDecl, actionOptionProblems, actionAgentOptions, compileAction, compileDevAction, ACTION_OPTIONS, ACTION_CONCURRENCY } from './action-decl';
import { readDeclarationsOntoOneLine } from './declaration-reading';
import { isEventName, eventEmitterName, eventOptions, reservedEventName, isReservedWord } from './event-names';

// Re-export all types so existing imports from './script-analyzer' continue to work.
export * from './script-analyzer-types';

/**
 * Conservative check for an obviously-malformed TS type annotation (C4).
 * Flags only: empty, unbalanced <> [] {} (), or a dangling separator/opener at the
 * end. Deliberately NOT a full TS parser — must never false-positive on valid
 * generics, unions, or function types (handles `=>` and string literals).
 */
function isMalformedTsType(type: string): boolean {
    const t = type.trim();
    if (!t) return true;
    const open: Record<string, string> = { '<': '>', '[': ']', '{': '}', '(': ')' };
    const closers = new Set(['>', ']', '}', ')']);
    const stack: string[] = [];
    let inStr: string | null = null;
    for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (inStr) { if (ch === inStr && t[i - 1] !== '\\') inStr = null; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
        if (ch === '>' && t[i - 1] === '=') continue; // arrow `=>`, not a closer
        if (ch in open) stack.push(open[ch]);
        else if (closers.has(ch)) { if (stack.pop() !== ch) return true; }
    }
    if (stack.length > 0 || inStr) return true;
    // Dangling separator/opener at the end (e.g. `string |`, `Foo<`).
    return /[|&,<([{]\s*$/.test(t);
}

/**
 * Every declaration keyword this analyzer knows, with the shape it accepts.
 *
 * A line opening with one of these and matching no rule below is reported, not pushed into the setup
 * body as if it were code: `@` starts nothing valid in JavaScript, so the module would fail to parse
 * with `Syntax error in <script>: Declaration expected.` — a TypeScript parser's opinion of a
 * line the author wrote as a framework declaration, naming neither the keyword nor what it expected.
 *
 * The shape is the hint. It lives in the one rune list (`runes.ts`), which the editor
 * reads too, so the analyzer and the editor cannot disagree on what a declaration is.
 */
const DECLARATION_SHAPES: Record<string, string> = Object.fromEntries(
    [...DECORATOR_RUNES.values()].map(r => [r.name, r.shape]),
);

// Match: a route or head declaration the beta removed (#277) — `@route`, `@alias`, `@prefetch`,
// `@head`, the script's `@transition '…'`, and `@meta { … }` (route data; `@meta name: '…'` is the
// head form and stays).
const REMOVED_ROUTE_FORM = /^@(?:route|alias|prefetch|head)\b|^@transition\s+['"]|^@meta\s*\{/;

/**
 * PDX_ROUTE_FIELD_INVALID for each field of a `@params` / `@search` block its parser would skip.
 * The message quotes the field's name first, which is how position-warnings finds it; the hint is the
 * form the parser reads, when there is one.
 */
function routeFieldWarnings(block: string, kind: 'params' | 'search', pattern?: string): ValidationWarning[] {
    const types = kind === 'search' ? 'string, number or boolean' : 'a bare type name such as number or string';
    return invalidRouteFields(block, kind, pattern ?? '').map((f) => ({
        code: 'PDX_ROUTE_FIELD_INVALID',
        severity: 'error' as const,
        message: f.notInPattern
            ? `@params field '${f.name}' has no type, and ${pattern ? `@page '${pattern}' has no param :${f.name}` : 'there is no @page'} to take one from: the field is dropped.`
            : f.unquoted
            ? `@${kind} field '${f.name}' writes its type in quotes, which @${kind} does not read: the field is dropped. Write "${f.unquoted}".`
            : `@${kind} field ${f.name ? `'${f.name}'` : `"${f.text}"`} is not \`name: type\` with ${types}: the field is dropped.`,
        hint: f.notInPattern
            ? `Name a param of the path, or write the type: @params { ${f.name}: string }`
            : f.unquoted ?? `@${kind} { ${kind === 'search' ? 'q?: string, page: number = 1' : 'id: number'} }`,
    }));
}

/**
 * The names a route's `@params` and `@search` hand to the template and the script, as exports of kind
 * `derived`: each param is a computed under its own name (#185), and `@search` declares `searchParams`,
 * a computed of the whole query (#204). Without the export the template's read was PDX_UNDECLARED_REF.
 */
function declareRouteNames(route: RouteInfo, exports: ExportDecl[]): void {
    const names = [...(route.params ?? []).map(p => p.name), ...(route.searchParams?.length ? ['searchParams'] : [])];
    for (const name of names) {
        if (!name.startsWith('_') && !exports.some(e => e.name === name)) exports.push({ name, kind: 'derived' });
    }
}

// ─── Analyzer ──────────────────────────────────────────────────────

/**
 * Analyze a `<script>` block to extract structure (props, events, slots)
 * and reactive declarations (signals, derived, effects).
 *
 * The script has one grammar (#158): every script is read for declarations and runes.
 *
 * @param script - Raw content of the script block
 * @param filename - Source filename (for debug naming)
 * @returns Complete analysis used by codegen to produce the final JS module
 */
export function analyzeScript(script: string, _filename: string, options: { originBase?: number; lineBase?: number; production?: boolean } = {}): ScriptAnalysis {
    // Normalize compact single-line scripts: split statements to separate lines
    // so that line-based regex matching works for agent-generated compact code.
    const { text: compact, lineOrigins } = normalizeStatementsWithOrigins(script);
    // One reading rule (#524): a declaration that opens a block on its first line is read to the end
    // of that block, onto that line, before any rune's parser sees it.
    const { lines, consumed: readOntoAnother } = readDeclarationsOntoOneLine(compact.split('\n'));
    const normalized = lines.join('\n');
    // Where line i was written in the .pdx, when the caller wants a source map.
    const originBase = options.originBase;
    const originOf = (i: number): number | null =>
        originBase === undefined || lineOrigins[i] == null ? null : originBase + (lineOrigins[i] as number);
    // Effects and watches are visited together in source order. Compact statements can
    // share a line, so count newlines between successive original offsets only.
    let scanned = 0, lineOffset = 0;
    const pdxLineOf = (i: number): number | null => {
        const at = lineOrigins[i];
        if (options.lineBase === undefined || at == null) return null;
        for (; scanned < at; scanned++) if (script.charCodeAt(scanned) === 10) lineOffset++;
        return options.lineBase + lineOffset;
    };
    const effectLines: (number | null)[] = [];
    const watchLines: (number | null)[] = [];
    // Brace depth at the START of each line (string/comment-aware). Used to auto-export ONLY
    // top-level (depth 0) declarations — a function or variable nested in an if/try/arrow block is
    // block-scoped and would throw ReferenceError if put in the auto-return. Multi-line
    // constructs (functions, runes) are balanced, so the global running depth stays consistent
    // even though the loop skips their inner lines.
    // Mask the whole script once. A string or comment can start on an earlier line.
    const codeLines = maskNonCode(normalized).split('\n');
    const setupDepthAt: number[] = [];
    {
        let d = 0;
        for (const l of codeLines) {
            setupDepthAt.push(d);
            for (let j = 0; j < l.length; j++) {
                if (l[j] === '{') d++;
                else if (l[j] === '}') d--;
            }
        }
    }
    const props: PropInfo[] = [];
    const events: EventInfo[] = [];
    const slots: SlotInfo[] = [];
    const snippets: ScriptSnippet[] = [];
    const actions: ActionInfo[] = [];
    const generics: string[] = [];
    const signals: SignalDecl[] = [];
    const deriveds: DerivedDecl[] = [];
    const effects: string[] = [];
    const emits: string[] = [];
    const onMountBodies: string[] = [];
    const onDestroyBodies: string[] = [];
    const exports: ExportDecl[] = [];
    const userImports: string[] = [];
    const coreImportNames: string[] = [];
    const importedNames: string[] = [];
    const usedFeatures = new Set<string>();
    const stores: StoreDecl[] = [];
    const watches: WatchDecl[] = [];
    const fetches: FetchDecl[] = [];
    const forms: FormDecl[] = [];
    const exposes: string[] = [];
    const exposeGetters: string[] = [];
    const states: StateDecl[] = [];
    let hydrate: string | undefined;
    let host: HostAttr[] | undefined;
    let hostName: string | undefined;
    const variants: VariantAxis[] = [];
    const parts: string[] = [];
    const externalParts: string[] = [];
    const route: RouteInfo = {};
    // The `{ … }` of `@params`, read once @page's pattern is known (#564).
    let paramsBlockText: string | null = null;
    let globalStore: GlobalStoreDirective | undefined;
    let customTag: string | undefined;
    let internal = false;
    const lazyTags: string[] = [];
    let i18nInfo: I18nInfo | undefined;
    const head: HeadInfo = { meta: [] };
    const provides: ProvideDecl[] = [];
    const injects: InjectDecl[] = [];
    // Each @provide / @inject as written, with its token: checked against the imports after the loop.
    const contextLines: { token: string; text: string; rune: 'provide' | 'inject' }[] = [];
    const bodyLines: string[] = [];
    // `@model … { form: () => expr }` (#751): the `ctx.formValue(…)` each one adds, at the end of the body.
    const formValueCalls: { text: string; line: number }[] = [];
    // The models declared `{ form, length }` (#1865), checked after the loop for a `maxlength` prop,
    // which may be declared after the model.
    const lengthModels: string[] = [];
    // One origin per LINE of the body, in order: a pushed entry may hold several lines.
    const bodyLineOrigins: (number | null)[] = [];
    /** Push an entry to the body; its lines come from line `first` on, one by one when `consecutive`. */
    const pushBody = (text: string, first: number, consecutive = false) => {
        bodyLines.push(text);
        text.split('\n').forEach((_l, k) => bodyLineOrigins.push(k === 0 ? originOf(first) : consecutive ? originOf(first + k) : null));
    };
    // The same, for the extracted call bodies: the first line is the call's, the next ones follow.
    const callOrigins = (first: number, content: string): (number | null)[] => {
        const end = first + content.split('\n').length;
        const full = lines.slice(first, end + 1).join('\n');
        const at = full.indexOf(content.split('\n')[1] ?? '\u0000');
        const second = at < 0 ? -1 : first + full.slice(0, at).split('\n').length - 1;
        return content.split('\n').map((_l, k) => k === 0 ? originOf(first) : second < 0 ? null : originOf(second + k - 1));
    };
    const effectOrigins: (number | null)[][] = [];
    const watchOrigins: (number | null)[][] = [];
    const mountOrigins: (number | null)[][] = [];
    const destroyOrigins: (number | null)[][] = [];
    const RAW_MARKER = '/*@raw*/'; // marker prepended to raw lines to skip rewriting
    const warnings: ValidationWarning[] = [];

    for (let i = 0; i < lines.length; i++) {
        // A line read onto its declaration's first line (#524): what it held is there now.
        if (readOntoAnother.has(i)) continue;
        const line = lines[i];
        const trimmed = line.trim();

        // Literal examples may contain imports, runes and whole declarations.
        // Preserve the line for execution but never parse it as a new statement.
        if (trimmed && codeLines[i][line.length - line.trimStart().length] === ' ') {
            pushBody(line, i);
            continue;
        }

        // i18n helpers: detect $t()/$n()/$d()/$r() on ALL lines (before continue statements)
        if (trimmed.includes('$t(')) usedFeatures.add('$t');
        if (trimmed.includes('$n(')) usedFeatures.add('$n');
        if (trimmed.includes('$d(')) usedFeatures.add('$d');
        if (trimmed.includes('$r(')) usedFeatures.add('$r');

        // ─── Imports ───
        if (trimmed.startsWith('import ') || trimmed === 'import') {
            // An import may span multiple lines (`import {\n a,\n b\n} from 'x';`). Accumulate
            // until the statement is complete, then flatten to a single line — downstream
            // consumers (and the `{…}` core-import extraction) expect one-line imports.
            let stmt = line;
            while (!isCompleteImport(stmt) && i + 1 < lines.length) {
                i++;
                stmt += '\n' + lines[i];
            }
            const flat = stmt.replace(/\s+/g, ' ').trim();
            importedNames.push(...importedLocalNames(flat));
            if (flat.includes('@pdxui/core')) {
                coreImportNames.push(...coreRuntimeNames(flat));
            } else {
                userImports.push(flat);
            }
            continue;
        }

        // ─── Re-exports (#1352) ───
        // `export { X } from './x'` and `export * from './x'` re-export another module: a statement of
        // the module, lifted beside the imports, so a library component's entry keeps the values it
        // exports. Read to its end as an import is; a list with no `from` is the script's own export,
        // left in the body for PDX_SCRIPT_EXPORT.
        // Match: `export {` or `export *` at the start of the line. Groups: none
        if (/^export\s*[{*]/.test(codeLines[i].trim())) {
            let stmt = line;
            let end = i;
            while (!isCompleteExportList(stmt) && end + 1 < lines.length) {
                end++;
                stmt += '\n' + lines[end];
            }
            const flat = stmt.replace(/\s+/g, ' ').trim();
            // Match: ends with `from '<module>'`, a `;` or not. Groups: none
            if (/\sfrom\s+(['"])[^'"]+\1\s*;?$/.test(flat)) {
                userImports.push(flat.endsWith(';') ? flat : `${flat};`);
                i = end;
                continue;
            }
        }

        // A leading `@` that is inside a comment or string (masked view does NOT start with
        // `@`) is NOT a directive — e.g. `/* @page '/x' */`. Pass it through as body so the
        // commented-out directive is never processed.
        if (trimmed.startsWith('@') && !codeLines[i].trim().startsWith('@')) {
            pushBody(line, i);
            continue;
        }

        // ─── @raw { ... } — escape hatch, skip signal rewriting ───
        if (trimmed.startsWith('@raw') && trimmed.includes('{')) {
            let depth = 0;
            for (const ch of trimmed) { if (ch === '{') depth++; if (ch === '}') depth--; }
            const firstContent = trimmed.replace(/^@raw\s*\{/, '').trim();
            if (depth <= 0 && firstContent) {
                pushBody(`${RAW_MARKER}    ${firstContent.replace(/\}\s*$/, '')}`, i);
            } else {
                if (firstContent) pushBody(`${RAW_MARKER}    ${firstContent}`, i);
                while (depth > 0 && i + 1 < lines.length) {
                    i++;
                    const rawTrimmed = lines[i].trim();
                    for (const ch of rawTrimmed) { if (ch === '{') depth++; if (ch === '}') depth--; }
                    if (depth <= 0) {
                        const content = rawTrimmed.replace(/\}\s*$/, '');
                        if (content) pushBody(`${RAW_MARKER}    ${content}`, i);
                    } else {
                        pushBody(`${RAW_MARKER}${lines[i]}`, i);
                    }
                }
            }
            continue;
        }

        // ─── @snippet name(params) { template } — reusable template block ───
        const snippetMatch = trimmed.match(/^@snippet\s+(\w+)\s*\(([^)]*)\)/);
        if (snippetMatch) {
            const [, snippetName, params] = snippetMatch;
            const snippetAt = i;
            // Collect the block body (template HTML)
            let depth = 0;
            const snippetLines: string[] = [];
            // Find opening {
            for (const ch of trimmed) { if (ch === '{') depth++; if (ch === '}') depth--; }
            // On one line, `@snippet x(a) { <b>{{ a }}</b> }`: the body is between its braces.
            const open = trimmed.indexOf('{', snippetMatch[0].length);
            if (depth === 0 && open !== -1) snippetLines.push(trimmed.slice(open + 1, trimmed.lastIndexOf('}')).trim());
            while (depth > 0 && i + 1 < lines.length) {
                i++;
                const sl = lines[i].trim();
                for (const ch of sl) { if (ch === '{') depth++; if (ch === '}') depth--; }
                if (depth <= 0) {
                    const content = sl.replace(/\}\s*$/, '');
                    if (content) snippetLines.push(content);
                } else {
                    snippetLines.push(lines[i]);
                }
            }
            const snippetBody = snippetLines.join('\n');
            // The body is a template (#489, decision 9), compiled with the component's template, where
            // `{{ }}`, bindings and blocks are read. A `${arg}` in it is text: the alpha html`` body is
            // gone (#131), and `pdx migrate` turns `${arg}` into `{{ arg }}` (script-snippet-interpolation).
            // Each parameter's name, without its type: `name: string` → `name`.
            const names = splitAtTopLevelCommas(params).map(p => p.split(':')[0].trim()).filter(Boolean);
            snippets.push({ name: snippetName, params: names, body: snippetBody, line: snippetAt });
            continue;
        }

        // ─── @action name(param) [when expr] [with { … }] { body } — a declared write (#501) ───
        if (/^@action\b/.test(trimmed)) {
            const actionAt = i;
            const action = readActionDecl(lines, codeLines, i);
            i = action.lastLine;
            if (!action.decl) {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `"${trimmed}" is not a form of @action. It was dropped — nothing is generated for it.`,
                    hint: 'Use: @action name(param: Type) when condition with { invalidate: [...] } { … } — `when` and `with` are optional, and so is a last `{ signal }` parameter.',
                });
                continue;
            }
            const problems = action.decl.options ? actionOptionProblems(action.decl.options) : [];
            if (problems.length > 0) {
                warnings.push({
                    code: 'PDX_ACTION_UNKNOWN_OPTION',
                    severity: 'error' as const,
                    message: `\`@action ${action.decl.name}\`: ${problems.join('; ')}.`,
                    hint: `The options are ${ACTION_OPTIONS.join(', ')}; \`concurrency\` is ${ACTION_CONCURRENCY.map((c) => `'${c}'`).join(' | ')}.`,
                });
            }
            actions.push({
                name: action.decl.name, inputType: action.decl.inputType,
                requiredInput: /^[\w$]+\s*:/.test(action.decl.params) && !action.decl.inputType?.includes('='),
                ...actionAgentOptions(action.decl.options),
            });
            pushBody(`    ${compileAction(action.decl)}`, actionAt);
            // A development build registers the action with the devtools, with its parameter's schema,
            // for `__PDX_DEVTOOLS__.actions()` and `run()` (#298). A production build emits nothing more.
            if (!options.production) {
                pushBody(`    ${compileDevAction(action.decl)}`, actionAt);
                usedFeatures.add('devAction');
            }
            if (!action.decl.name.startsWith('_')) exports.push({ name: action.decl.name, kind: 'const' });
            usedFeatures.add('mutation');
            continue;
        }

        // ─── @use 'tag-name' from 'package' — external Web Component interop ───
        const useMatch = trimmed.match(/^@use\s+'([^']+)'\s+from\s+'([^']+)'/);
        if (useMatch) {
            const [, _tagName, pkg] = useMatch;
            // Generate side-effect import for the WC package
            userImports.push(`import '${pkg}';`);
            // Extract optional type hints: @use 'tag' from 'pkg' { props: {...}, events: {...} };
            // For now, just register the import — type hints are future work
            continue;
        }

        // ─── @prop name: Type = default · @prop name?: Type · @model name: Type = default ───
        // Tokenizer-based: handles generics (Map<K,V>), unions, function types, template literals.
        // A model (#124) is a prop the component may write, marked as such. A `@prop` with no default
        // and no `?` is required (#130), TypeScript's rule.
        // `@prop(icon) name: T` (#1317): a prop whose value names an icon. `icon` is the one option, and
        // only a prop takes it: a model is the component's own value, not an icon a parent names.
        // Match: `@prop(…)` or `@model(…)` and what the parentheses hold. Groups: [1]=rune [2]=the options
        const propOptions = trimmed.match(/^@(prop|model)\(([^)]*)\)/);
        if (propOptions && !(propOptions[1] === 'prop' && propOptions[2].trim() === 'icon')) {
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: propOptions[1] === 'prop'
                    ? `\`${trimmed}\` is not a form of @prop: its one option is \`(icon)\`, for a prop whose value names an icon.`
                    : `\`${trimmed}\` is not a form of @model: a model takes no option in parentheses; \`(icon)\` is a prop's.`,
                hint: propOptions[1] === 'prop' ? 'Use: @prop(icon) name: string = \'inbox\'; — or @prop name: Type = default;' : 'Use: @model name: Type = default;',
            });
            continue; // Dropped, as an unrecognised declaration is: left in the body it would not parse.
        }
        // Match: `@prop name:`, `@prop(icon) name:`, `@prop name?:`, `@prop for as htmlFor:` (#1239) or
        // `@model name:`. Groups: [1]=rune [2]=`(icon)` [3]=name [4]=the alias [5]=`?`
        const propPrefix = trimmed.match(/^@(prop|model)(\(\s*icon\s*\))?\s+([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*(\?)?\s*:/);
        if (propPrefix) {
            const rune = propPrefix[1];
            const icon = propPrefix[2] !== undefined;
            const publicName = propPrefix[3];
            const alias = propPrefix[4];
            // The name the script and the template read: the alias, when written (#1239).
            const name = alias ?? publicName;
            const optional = propPrefix[5] === '?';
            if (alias !== undefined && rune === 'model') {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `\`${trimmed}\` is not a form of @model: a model takes no alias; \`as\` is a prop's, for a public name the script cannot read.`,
                    hint: 'Use: @model name: Type = default;',
                });
                continue;
            }
            // A public name no script can read (#1239): `@prop for` compiled to `const for = …`, a module
            // that does not parse. The prop keeps its public name with an alias the script reads.
            if (alias === undefined && isReservedWord(publicName)) {
                warnings.push({
                    code: 'PDX_PROP_NAME_RESERVED',
                    severity: 'error' as const,
                    message: `@${rune} '${publicName}': \`${publicName}\` is a reserved word of JavaScript, so neither the script nor the template can read it as a name.`,
                    hint: rune === 'prop'
                        ? `Keep the public name and read it by another: @prop ${publicName} as ${aliasFor(publicName)}: …; — the attribute and the property stay \`${publicName}\`.`
                        : `Name the model with a word that is not reserved.`,
                });
                continue;
            }
            // An attribute `data-…` (#1878): a binding writes it as a string, never the property.
            const dataName = propDataNameWarning(rune === 'model' ? 'model' : 'prop', publicName);
            if (dataName) warnings.push(dataName);
            const colonPos = propPrefix[0].length - 1; // position of `:` in trimmed
            // `@model name: T = d { form }` (#135): the trailing options are taken off before the type
            // and the default are read, which would otherwise swallow them. `{ form: () => expr }`
            // (#751) also says what the form submits when it is not the model, and `{ attribute: x }`
            // (#753) how the attribute is read, apart from the type (model-options.ts).
            // A `@prop` takes `{ attribute: x }` alone (#1347): `form` and `missing` are a model's, and
            // a last group holding them is the prop's default, the object it reads as (`= { form }`).
            const modelOptions = rune === 'model' ? readModelOptions(trimmed) : propOptionsOf(trimmed);
            const options = modelOptions?.options;
            // The expression becomes a statement of the setup: rewritten as the script is, and read by
            // core's form wiring whenever what it reads changes. Kept for the end of the body, so it may
            // read what the script declares after the model.
            // Optional: core installs `formValue` with the form wiring, which a runtime with no
            // ElementInternals (happy-dom) does not run, and the component must still set up there.
            if (options?.formExpr) formValueCalls.push({ text: `ctx.formValue?.(${options.formExpr});`, line: i });
            // `{ missing: () => expr }` (#1039): when the value counts as missing for `required`, the same
            // way: a statement at the end of the body, read by core's validity. Only a form model has a
            // `required` core judges, so without `form` it means nothing and is said.
            if (options?.missingExpr && options.form) formValueCalls.push({ text: `ctx.formMissing?.(${options.missingExpr});`, line: i });
            if (options?.missingExpr && !options.form) {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `@model '${name}' declares { missing } without { form }: only a form model's value is judged by required.`,
                    hint: `Use: @model ${name}: T = d { form, missing: () => … };`,
                });
            }
            // `{ length: () => expr }` (#1865): how long the value is, judged by core against the
            // component's `maxlength` prop (tooLong); a statement at the end of the body, as `missing`.
            if (options?.lengthExpr && options.form) {
                formValueCalls.push({ text: `ctx.formLength?.(${options.lengthExpr});`, line: i });
                lengthModels.push(name);
            }
            if (options?.lengthExpr && !options.form) {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `@model '${name}' declares { length } without { form }: only a form model has a validity that maxlength judges.`,
                    hint: `Use: @model ${name}: T = d { form, length: () => … };`,
                });
            }
            const declaration = modelOptions ? trimmed.slice(0, modelOptions.start).trimEnd() + ';' : trimmed;
            const { type: tsType, rest } = extractTypeAnnotation(declaration, colonPos);
            if (tsType) {
                if (isMalformedTsType(tsType)) {
                    warnings.push({
                        code: 'PDX_PROP_INVALID_TYPE',
                        severity: 'warn',
                        message: `@${rune} '${name}' has a malformed type annotation: '${tsType}'. The generated .d.ts may be invalid.`,
                        hint: `Check for unbalanced <> [] {} () or a trailing | & , in the type.`,
                    });
                }
                let defaultVal: string | undefined;
                if (rest.startsWith('=')) {
                    defaultVal = rest.slice(1).replace(/;?\s*$/, '').trim();
                }
                const reading = options?.attribute !== undefined ? ATTRIBUTE_READINGS[options.attribute] : undefined;
                if (options?.attribute !== undefined && !reading) {
                    warnings.push({
                        code: 'PDX_MODEL_ATTRIBUTE_UNKNOWN',
                        severity: 'error',
                        message: `@${rune} '${name}' reads its attribute as '${options.attribute}', which is not one of string, number, boolean, json.`,
                        hint: `Write { attribute: string }, number, boolean or json.`,
                    });
                } else if (options?.attribute === undefined && attributeReadingIsAmbiguous(tsType)) {
                    // A model's attribute is read as JSON. A prop's is an Object prop's (#960): not
                    // observed, the one present at mount read as JSON, and nothing said so (#1347).
                    const said = rune === 'model'
                        ? 'so the type alone does not say how its attribute is read; it is read as JSON.'
                        : 'so the type alone does not say how its attribute is read; it is not observed: one present at mount is read as JSON, and a later change sets nothing.';
                    warnings.push({
                        code: rune === 'model' ? 'PDX_MODEL_ATTRIBUTE_AMBIGUOUS' : 'PDX_PROP_ATTRIBUTE_AMBIGUOUS',
                        severity: 'warn',
                        message: `@${rune} '${name}': its type, '${tsType}', unites values whose attribute is read differently, ${said}`,
                        hint: `Say how: @${rune} ${name}: ${tsType}${defaultVal !== undefined ? ` = ${defaultVal}` : ''} { attribute: string }; (or number, boolean, json).`,
                    });
                }
                props.push({
                    name,
                    tsType,
                    runtimeType: reading ?? tsToRuntimeType(tsType),
                    default: defaultVal,
                    ...(alias !== undefined ? { publicName } : {}),
                    ...(rune === 'model' ? { model: true } : {}),
                    ...(options?.form ? { form: true } : {}),
                    ...(rune === 'prop' && !optional && defaultVal === undefined ? { required: true } : {}),
                    ...(icon ? { icon: true } : {}),
                });
                continue;
            }
        }

        // Detect malformed @prop / @model — starts with the rune but missing type annotation
        const untyped = trimmed.match(/^@(prop|model)(?=\s|$)/);
        if (untyped) {
            const rune = untyped[1];
            const nameOnly = trimmed.match(/^@(?:prop|model)\s+([A-Za-z_$][\w$]*)/);
            const hint = nameOnly
                ? `Use: @${rune} ${nameOnly[1]}: string = 'default';`
                : `Use: @${rune} name: Type = default;`;
            warnings.push({
                code: 'PDX_PROP_NO_TYPE',
                severity: 'error' as const,
                message: `Invalid @${rune} declaration: "${trimmed}". Missing type annotation.`,
                hint,
            });
            continue; // Don't push to bodyLines — it's a recognized (but malformed) decorator
        }

        // ─── @event 'open-change': PayloadType — a quoted name (#749) ───
        // The library's events are kebab-case (`open-change`, `value-change`), which no identifier can
        // spell. The quoted name is the event; its emitter is the camelCase of it.
        // Match: `@event`, its options in parentheses when written (`(bubbles)`, `(cancelable)`, both,
        // #1035), then a name in single or double quotes, then `:`, `;` or the end.
        // Groups: [1]=the options' parentheses when written [2]=the quote [3]=the name as written
        const quotedEvent = trimmed.match(/^@event(\([^)]*\))?\s+(['"])([^'"]*)\2\s*(?=:|;|$)/);
        const quotedOptions = quotedEvent ? eventOptions(quotedEvent[1]) : null;
        if (quotedEvent && quotedOptions) {
            const name = quotedEvent[3];
            if (!isEventName(name)) {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `\`${trimmed}\` is not a form of @event: a quoted name is lowercase words joined by hyphens, starting with a letter.`,
                    hint: `Use: @event 'open-change': PayloadType; — whose emitter is openChange(…).`,
                });
                continue;
            }
            const colonPos = trimmed.indexOf(':', quotedEvent[0].length);
            const payloadType = colonPos >= 0 ? (extractTypeAnnotation(trimmed, colonPos).type || 'void') : 'void';
            const emitter = eventEmitterName(name);
            const reserved = reservedEventName(name, emitter);
            if (reserved) { warnings.push(reserved); continue; }
            events.push({ name, emitter, payloadType, ...quotedOptions });
            continue;
        }

        // ─── @event name: PayloadType  /  @event(bubbles, cancelable) name: PayloadType ───
        // Tokenizer-based for complex types like { old: T, new: T }
        // Match: `@event`, its options in parentheses when written, then the name, then `:`, `;` or the
        // end — the whole name, an identifier. Without the lookahead `@event pdx-change: number;`
        // declared an event named `pdx` (#202). Groups: [1]=the options' parentheses when written [2]=name
        const eventPrefix = trimmed.match(/^@event(\([^)]*\))?\s+(\w+)\s*(?=:|;|$)(?::\s*)?/);
        const prefixOptions = eventPrefix ? eventOptions(eventPrefix[1]) : null;
        if (eventPrefix && prefixOptions) {
            const name = eventPrefix[2];
            const nameEnd = trimmed.indexOf(name, '@event'.length + (eventPrefix[1]?.length ?? 0)) + name.length;
            const colonPos = trimmed.indexOf(':', nameEnd);
            const payloadType = colonPos >= 0 ? (extractTypeAnnotation(trimmed, colonPos).type || 'void') : 'void';
            const reserved = reservedEventName(name, name);
            if (reserved) { warnings.push(reserved); continue; }
            events.push({ name, payloadType, ...prefixOptions });
            continue;
        }

        // `@event(…)` with an option that is neither `bubbles` (#138) nor `cancelable` (#1035), or one
        // written twice: a known keyword in an unknown shape.
        if (trimmed.startsWith('@event(')) {
            // Match: the name after the parenthesis, to say the form with it. Groups: [1]=name
            const named = /\)\s*(\w+)/.exec(trimmed)?.[1] ?? 'name';
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: `\`${trimmed}\` is not a form of @event: the options are \`(bubbles)\` and \`(cancelable)\`, each at most once.`,
                hint: `Use: @event(bubbles) ${named}: PayloadType; — @event(cancelable) ${named}: PayloadType; for one a listener can refuse, @event(bubbles, cancelable) for both, or @event ${named}: PayloadType; for an event that stays on the component.`,
            });
            continue;
        }

        // Detect malformed @event
        if (trimmed.startsWith('@event') && trimmed !== '@event') {
            warnings.push({
                code: 'PDX_MALFORMED_EVENT',
                severity: 'error' as const,
                message: `Invalid @event declaration: "${trimmed}".`,
                hint: /^@event\s+[\w-]+-/.test(trimmed)
                    ? 'The name is an identifier, and it is both the emitter and the event: @event change: number; '
                        + 'dispatches `change`, and the function `change(value)` is how the component sends it.'
                    : `Use: @event eventName: PayloadType;`,
            });
            continue;
        }

        // ─── @generic T extends { id: string }, K; — the component's type parameters (#490) ───
        // Types only: the editor infers each from the props that use it. Nothing is generated. A list
        // with an entry that does not start with a name matches nothing here, and is
        // PDX_UNKNOWN_DECLARATION below.
        // Match: `@generic` and what follows. The list ends at its first `;` outside braces: a
        // constraint's object type separates its members with `;` too.
        // Groups: [1]=the list and the rest of the statement
        const genericDecl = trimmed.match(/^@generic\s([\s\S]*)/);
        if (genericDecl) {
            const list = splitAtDepthZero(genericDecl[1], ';')[0];
            const entries = splitAtTopLevelCommas(list.trim()).map(g => g.trim());
            if (entries.length > 0 && entries.every(g => /^[A-Za-z_$][\w$]*(?:\s|$)/.test(g))) {
                generics.push(...entries);
                continue;
            }
        }

        // ─── @slot name: (signature); — a typed snippet the parent provides (#489) ───
        // Match: `@slot row: (item: T, index: number);`, `@slot row?: ();`. Groups: [1]=name [2]=`?`
        // [3]=the signature. A signature whose parentheses do not close matches nothing here, nor the
        // object form below, and is PDX_UNKNOWN_DECLARATION with the form as its hint.
        const slotSignature = trimmed.match(/^@slot\s+(\w+)\s*(\?)?\s*:\s*(\(.*\))\s*;?$/);
        if (slotSignature && findClosing(slotSignature[3], 0) === slotSignature[3].length - 1) {
            slots.push({ name: slotSignature[1], signature: slotSignature[3], required: slotSignature[2] === undefined });
            continue;
        }

        // ─── @slot name or @slot name: { ScopeType } ───
        // Tokenizer-based for scope types with generics: { item: Item<T> }
        if (trimmed.startsWith('@slot ') && !/^@slot\s+\w+\s*\??\s*:\s*\(/.test(trimmed)) {
            const slotPrefix = trimmed.match(/^@slot\s+(\w+)\s*(?::\s*)?/);
            if (slotPrefix) {
                const slotName = slotPrefix[1];
                const hasType = trimmed.indexOf(':') > trimmed.indexOf(slotName);
                if (hasType) {
                    const colonPos = trimmed.indexOf(':', trimmed.indexOf(slotName) + slotName.length);
                    const { type } = extractTypeAnnotation(trimmed, colonPos);
                    slots.push({ name: slotName, scopeType: type || undefined });
                } else {
                    slots.push({ name: slotName });
                }
                continue;
            }
        }

        // ─── @form name: SchemaExpr from parent; (a section's inherited form, #613) ───
        // The form of the `<pdx-form>` the component is projected into, not a new one: the schema
        // types it, and the form is read when the section is connected under it.
        // Match: @form intake: IntakeSchema from parent;  Groups: [1]=name [2]=schema
        const formInherited = trimmed.match(/^@form\s+(\w+)\s*:\s*(\w+)\s+from\s+parent\s*;?\s*$/);
        if (formInherited) {
            forms.push({ name: formInherited[1], kind: 'inherited', schemaExpr: formInherited[2] });
            if (!formInherited[1].startsWith('_')) exports.push({ name: formInherited[1], kind: 'const' });
            continue;
        }

        // ─── @form name: SchemaExpr { options } (external schema + options block) ───
        // Match: @form orderForm: OrderSchema { save: 'onSubmit'; source: orderDs; }
        const formExternalWithOpts = trimmed.match(/^@form\s+(\w+)\s*:\s*(\w+)\s*\{/);
        if (formExternalWithOpts) {
            const name = formExternalWithOpts[1];
            const schemaExpr = formExternalWithOpts[2];
            const block = extractBlock(lines, i);
            const opts = parseFormOptions(block.content);
            forms.push({ name, kind: 'external', schemaExpr, ...opts });
            if (!name.startsWith('_')) exports.push({ name, kind: 'const' });
            usedFeatures.add('createForm');
            i = block.endLine;
            continue;
        }

        // ─── @form name: SchemaExpr; (external schema, no options) ───
        // Match: @form user: UserSchema;
        const formExternalMatch = trimmed.match(/^@form\s+(\w+)\s*:\s*(\w+)\s*;?\s*$/);
        if (formExternalMatch && !trimmed.includes('{')) {
            forms.push({ name: formExternalMatch[1], kind: 'external', schemaExpr: formExternalMatch[2] });
            if (!formExternalMatch[1].startsWith('_')) exports.push({ name: formExternalMatch[1], kind: 'const' });
            usedFeatures.add('createForm');
            continue;
        }

        // ─── @form name: { ... } (inline schema, may span multiple lines) ───
        // Match start: @form contact: {
        const formInlineStart = trimmed.match(/^@form\s+(\w+)\s*:\s*\{/);
        if (formInlineStart) {
            const name = formInlineStart[1];
            const block = extractBlock(lines, i);
            const split = splitInlineFormBlock(block.content);
            const fields = parseInlineFormSchema(split.fields);
            // A rule inside an array field's object is parsed into `arrayFields` and read by nobody:
            // the form's validators are keyed by field name, and a row's path (`lines.0.product`)
            // does not exist until the row does. So the rule is lost between the parser and the
            // generated `createForm` — and losing it in silence is the defect, not losing it.
            // The mechanism that DOES enforce a row's rules is `<pdx-field-list>`,
            // which registers them as each row is added.
            for (const field of fields) {
                if (!field.isArray || !field.arrayFields) continue;
                const ruled = field.arrayFields.filter(sub => sub.required || sub.rules.length > 0);
                if (ruled.length === 0) continue;
                warnings.push({
                    code: 'PDX_FORM_ARRAY_RULES_IGNORED',
                    severity: 'warn' as const,
                    message: `@form ${name}: the rules on ${ruled.map(s => `"${field.name}[].${s.name}"`).join(', ')} `
                        + 'are not applied — a rule inside an array field is parsed and then dropped.',
                    hint: `Declare the rows with <pdx-field-list name="${field.name}" :form :item-fields="[{ name: '${ruled[0].name}', required: true }]" />, `
                        + 'which registers the validators as each row is added.',
                });
            }
            // A declaration the parser did not understand is reported, not dropped without a word:
            // in silence, `address: { street: string }` produces no field, the controls render, the
            // characters appear as they are typed, and nothing arrives — the binding's
            // `?.onChange(…)` skips a field that does not exist. Whatever the unsupported shape, it says so.
            for (const missing of unparsedFieldNames(split.fields, fields)) {
                warnings.push({
                    code: 'PDX_FORM_FIELD_UNPARSED',
                    severity: 'warn' as const,
                    message: `@form ${name}: "${missing}" produced no field — the declaration was not understood.`,
                    hint: 'A field is `name: type { rules }`, a list of values `name: string[]`, '
                        + 'an object `name: { sub: type }`, rows `name: [{ sub: type }]`. Nothing binds to a field that does not exist, '
                        + 'and the control will silently swallow what is typed into it.',
                });
            }
            forms.push({
                name, kind: 'inline', fields,
                ...(split.options ? parseFormOptions(split.options) : {}),
            });
            if (!name.startsWith('_')) exports.push({ name, kind: 'const' });
            usedFeatures.add('createForm');
            i = block.endLine;
            continue;
        }

        // ─── @fetch name: 'METHOD /url' as Type { options }; ───
        // Tokenizer-based: handles complex types like User<T>[], nested options blocks
        if (trimmed.startsWith('@fetch ')) {
            // The whole declaration, which may go on to the next lines: an options block opened on
            // this line and closed below it was cut here, and its lines reached the setup as code (#203).
            const decl = collectDeclarationStatement(lines, i);
            const fetchResult = parseFetchDecl(decl.text.trim());
            if (fetchResult) i = decl.endLine;
            if (fetchResult) {
                fetches.push({
                    name: fetchResult.name,
                    method: fetchResult.method,
                    url: fetchResult.url,
                    type: fetchResult.type,
                    options: fetchResult.options,
                    hasReactiveParams: fetchResult.url.includes('${'),
                });
                if (!fetchResult.name.startsWith('_')) exports.push({ name: fetchResult.name, kind: 'const' });
                usedFeatures.add('resource');
                // `@fetch` reads. A write written here compiled to a GET of the same URL, in silence.
                if (fetchResult.method !== 'GET') {
                    warnings.push({
                        code: 'PDX_FETCH_METHOD',
                        severity: 'error' as const,
                        message: `@fetch '${fetchResult.name}' declares ${fetchResult.method}: @fetch reads, and only GET is fetched.`,
                        hint: `A write is a mutation(): const save = mutation((dto) => client.post('${fetchResult.url}', dto)). For a read, write 'GET ${fetchResult.url}'.`,
                    });
                }
                if (fetchResult.typeAfterColon) {
                    warnings.push({
                        code: 'PDX_FETCH_TYPE_COLON',
                        severity: 'error' as const,
                        message: `@fetch '${fetchResult.name}' writes its type after ':', which @fetch does not read: the type is written with 'as'.`,
                        hint: `@fetch ${fetchResult.name}: '${fetchResult.method} ${fetchResult.url}' as ${fetchResult.type ?? 'Type'};`,
                    });
                }
                if (fetchResult.options) {
                    const unknown = fetchOptionKeys(fetchResult.options).filter((k) => !FETCH_OPTION_KEYS.includes(k));
                    if (unknown.length > 0) {
                        warnings.push({
                            code: 'PDX_FETCH_UNKNOWN_OPTION',
                            severity: 'error' as const,
                            message: `@fetch '${fetchResult.name}' passes ${unknown.map((k) => `\`${k}\``).join(', ')}, which resource() does not take: it would do nothing.`,
                            hint: `The options are: ${FETCH_OPTION_KEYS.join(', ')}.`,
                        });
                    }
                }
                continue;
            }
            // Recognized @fetch decorator but unparseable. Don't fall through
            // silently — that would drop the line and break the component with no
            // diagnostic. Emit an actionable error instead.
            warnings.push({
                code: 'PDX_FETCH_INVALID',
                severity: 'error' as const,
                message: `Invalid @fetch declaration: "${trimmed}". Missing or malformed 'METHOD /url'.`,
                hint: `Use: @fetch ${(trimmed.match(/^@fetch\s+(\w+)/)?.[1]) ?? 'name'}: 'GET /api/path' as Type;`,
            });
            continue;
        }

        // ─── @expose name1, name2, ... / @expose get name1, name2 (#1423) ───
        // Match: `@expose a, b;` or `@expose get a, b;`. Groups: [1]=`get ` when present [2]=the names
        const exposeMatch = trimmed.match(/^@expose\s+(get\s+)?(.+);?\s*$/);
        if (exposeMatch) {
            const names = exposeMatch[2].replace(/;$/, '').split(',').map(n => n.trim()).filter(Boolean);
            exposes.push(...names);
            if (exposeMatch[1]) exposeGetters.push(...names);
            continue;
        }

        // ─── @host { attributes } — the component's own element (#133) ───
        // With a name (#750), `@host el { … }` or `@host el;`, the element is also a constant of the script
        // and the template: the host exists before setup runs, so it is there from the first line.
        // Match: `@host`, an optional name, then `{` (a block, possibly spread over several lines).
        // Groups: [1]=the name, when written
        const hostOpen = trimmed.match(/^@host(?:\s+([A-Za-z_$][\w$]*))?\s*\{/);
        if (hostOpen) {
            const block = extractBlock(lines, i);
            host = [...(host ?? []), ...parseHostBlock(block.content)];
            if (hostOpen[1]) hostName = hostOpen[1];
            i = block.endLine;
            continue;
        }
        // Match: `@host el;` — a name and no attributes. Groups: [1]=the name
        const hostNamed = trimmed.match(/^@host\s+([A-Za-z_$][\w$]*)\s*;?\s*$/);
        if (hostNamed) {
            hostName = hostNamed[1];
            continue;
        }

        // ─── @variants { axis: { a, b } = a; … } — the component's variants (#153) ───
        // Each axis is a prop typed with its values, reflected on the host as an attribute: the
        // descriptor declares the axes under `variants` and core does both (#986). The props stay in the
        // analysis for the types, marked `variant`.
        // Match: `@variants {` or `@variants{`, the block possibly spread over several lines.
        if (/^@variants\s*\{/.test(trimmed)) {
            const block = extractBlock(lines, i);
            const read = parseVariantsBlock(block.content);
            variants.push(...read.axes);
            props.push(...variantProps(read.axes));
            for (const error of read.errors) {
                warnings.push({
                    code: 'PDX_VARIANTS_MALFORMED',
                    severity: 'error',
                    message: `@variants: ${error}.`,
                    hint: 'Use: @variants { variant: { primary, ghost } = primary; }',
                });
            }
            i = block.endLine;
            continue;
        }

        // ─── @part name1, name2; — named, public parts of the component (#134) ───
        // `@part(external) panel;` (#1284): parts the script writes on elements the template does not
        // draw — ones it builds, or the page's own. Listed with the others, checked against the script.
        // A name may have a hyphen (#1299): `word-count` is a styling name, which the script cannot name.
        // Match: @part trigger, word-count;  or  @part(external) panel;   Groups: [1]=external [2]=the names
        const partMatch = trimmed.match(/^@part(?:\((external)\))?\s+([\w\s,-]+?)\s*;?\s*$/);
        if (partMatch) {
            const names = partMatch[2].split(',').map(n => n.trim()).filter(Boolean);
            parts.push(...names);
            if (partMatch[1]) externalParts.push(...names);
            continue;
        }

        // ─── @hydrate trigger; — a generated host taken over when the trigger fires (#160, part 4d) ───
        // Match: @hydrate viewport | idle(2000);
        // Groups: [1]=the triggers
        const hydrateMatch = trimmed.match(/^@hydrate\s+([^;]+?)\s*;?\s*$/);
        if (hydrateMatch) {
            const triggers = hydrateMatch[1];
            // `when (…)` reads the script's names, and the script has not run before the host is taken over.
            const unknown = [...unknownHydrateTriggers(triggers), ...parseDeferTriggers(triggers).render.when.map((e) => `when (${e})`)];
            if (unknown.length > 0) {
                warnings.push({
                    code: 'PDX_HYDRATE_UNKNOWN_TRIGGER',
                    severity: 'error' as const,
                    message: `@hydrate ${triggers}: ${unknown.map((u) => `'${u}'`).join(', ')} ${unknown.length > 1 ? 'are' : 'is'} not a trigger here. The runtime would take the component over at once — the opposite of putting it off.`,
                    hint: `The triggers are @defer's: ${DEFER_TRIGGERS.join(', ')}, combined with |. In a script there is no when (…): it would read the script, which runs only once the component is taken over.`,
                });
            } else {
                hydrate = triggers.trim();
            }
            continue;
        }

        // ─── @state name = expression; — a visual state of the host (#132) ───
        // Match: @state expanded = open;  /  @state label-left = pos === 'left'; — a CSS custom state's
        // name may hold a hyphen (#1230).
        // Groups: [1]=name [2]=expression — which does not start at the `;`: `@state open = ;` has none.
        const stateMatch = trimmed.match(/^@state\s+([A-Za-z][\w-]*)\s*=\s*([^;\s].*?)\s*;?\s*$/);
        if (stateMatch) {
            states.push({ name: stateMatch[1], expr: stateMatch[2] });
            continue;
        }
        // ─── @state name; — a state the script sets by assignment (#1436) ───
        // Match: @state shown;  @state at-top;  @state blocked as held;  — the script assigns the
        // binding: the name, its camelCase when hyphenated, as an @event's emitter is, or `as`'s (#1441).
        // Groups: [1]=name [2]=the binding `as` gives (optional)
        const setStateMatch = trimmed.match(/^@state\s+([A-Za-z][\w-]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*;?\s*$/);
        const binding = setStateMatch && (setStateMatch[2] ?? eventEmitterName(setStateMatch[1]));
        if (setStateMatch && binding && /^[A-Za-z_$][\w$]*$/.test(binding) && !isReservedWord(binding)) {
            states.push({ name: setStateMatch[1], binding });
            continue;
        }
        if (trimmed.startsWith('@state')) {
            warnings.push({
                code: 'PDX_MALFORMED_STATE',
                severity: 'error' as const,
                message: `Invalid @state declaration: "${trimmed}".`,
                hint: 'Use: @state name = booleanExpression; or @state name; set by an assignment in the script (name = on;). '
                    + 'A hyphenated name is assigned by its camelCase (at-top: atTop = on;); `@state name as other;` names it otherwise, '
                    + 'with an identifier that is not a reserved word.',
            });
            continue;
        }

        // ─── @provide Token = expression; — declarative context provider (#496) ───
        // Match: @provide Theme = theme;  @provide Auth = new AuthService();
        // Groups: [1]=the token [2]=the value. That the token is imported is checked after the loop.
        const provideMatch = trimmed.match(/^@provide\s+(\w+)\s*=\s*(.+?)\s*;?\s*$/);
        if (provideMatch) {
            provides.push({ token: provideMatch[1], expr: provideMatch[2] });
            contextLines.push({ token: provideMatch[1], text: trimmed, rune: 'provide' });
            usedFeatures.add('provide');
            continue;
        }

        // ─── @inject name from Token; / @inject name from Token = fallback; (#496) ───
        // Match: the name and the token. Groups: [1]=the name [2]=the token. The rest is read by
        // hand: an optional `= fallback` and the `;`.
        const injectHead = trimmed.match(/^@inject\s+(\w+)\s+from\s+(\w+)/);
        const injectRest = injectHead ? trimmed.slice(injectHead[0].length).trim().replace(/;$/, '').trim() : null;
        if (injectHead && injectRest !== null && (injectRest === '' || injectRest.startsWith('='))) {
            const fallback = injectRest.startsWith('=') ? injectRest.slice(1).trim() : undefined;
            if (fallback !== '') {
                injects.push({ name: injectHead[1], token: injectHead[2], ...(fallback ? { fallback } : {}) });
                contextLines.push({ token: injectHead[2], text: trimmed, rune: 'inject' });
                usedFeatures.add('inject');
                // Auto-export the injected value
                if (!injectHead[1].startsWith('_')) exports.push({ name: injectHead[1], kind: 'const' });
                continue;
            }
        }

        // ─── @inject key; / @inject key as alias; — the alpha's string key (#496) ───
        // Match: the alpha form. Groups: [1]=the key [2]=the alias
        const alphaInject = trimmed.match(/^@inject\s+(\w+)(?:\s+as\s+(\w+))?\s*;?\s*$/);
        if (alphaInject) {
            const name = alphaInject[2] ?? alphaInject[1];
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: `"${trimmed}" names no context token: @inject reads a value by a token, \`from\` it. It was dropped — nothing is generated for it.`,
                hint: `Use: @inject ${name} from Token; — with Token = context<T>('${alphaInject[1]}') declared in a module and imported.`,
            });
            continue;
        }

        // ─── @tag 'app-custom-name' — override file-derived CE tag ───
        const tagMatch = trimmed.match(/^@tag\s+['"]([^'"]+)['"]\s*;?\s*$/);
        if (tagMatch) {
            customTag = tagMatch[1];
            // `pdx-` is the @pdxui packages' (#136): a .pdx is an application's component.
            if (customTag.startsWith(RESERVED_TAG_PREFIX)) {
                warnings.push({
                    code: 'PDX_TAG_RESERVED',
                    severity: 'error',
                    message: `@tag '${customTag}' uses the 'pdx-' prefix, which the @pdxui packages own: an application's component would take, or collide with, a library tag.`,
                    hint: `Use your app's prefix: @tag '${DEFAULT_TAG_PREFIX}-${customTag.slice(RESERVED_TAG_PREFIX.length)}';`,
                });
            }
            continue;
        }

        // ─── @internal; — a component only its own folder renders (#1102) ───
        if (/^@internal\s*;?\s*$/.test(trimmed)) {
            internal = true;
            // In a library a `pdx-` file name is what makes a component public: one file cannot be both.
            // The name is cut by hand: the compiler also runs in a browser (the builder), without node:path.
            const file = _filename.slice(Math.max(_filename.lastIndexOf('/'), _filename.lastIndexOf('\\')) + 1);
            if (file.startsWith('pdx-')) {
                warnings.push({
                    code: 'PDX_INTERNAL_NAMED_PUBLIC',
                    severity: 'error',
                    message: `${file} is declared @internal, but a file named pdx-… is a public component of its library: its manifest, exports and pages list it.`,
                    hint: `Rename the file without the pdx- prefix (${file.slice(4)}), or drop @internal if the component is public.`,
                });
            }
            continue;
        }

        // ─── @lazy pdx-icon, app-x; — tags the component loads itself (#1778) ───
        // Match: @lazy tag-a, tag-b;  Groups: [1]=the comma-separated names
        const lazyMatch = trimmed.match(/^@lazy\s+([^;]+?)\s*;?\s*$/);
        if (lazyMatch) {
            for (const name of lazyMatch[1].split(',').map((n) => n.trim()).filter(Boolean)) {
                // A custom element's name: lowercase, starting with a letter, with a hyphen.
                if (/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(name)) {
                    if (!lazyTags.includes(name)) lazyTags.push(name);
                    continue;
                }
                warnings.push({
                    code: 'PDX_LAZY_NOT_A_TAG',
                    severity: 'error',
                    message: `@lazy '${name}' is not a custom element's tag: @lazy names the tags of components this one loads itself.`,
                    hint: 'Name the tag as the template writes it, lowercase with a hyphen: @lazy pdx-icon;',
                });
            }
            continue;
        }

        // ─── Route and head forms the beta removed (#277) ───
        // `@route { … }`, `@alias`, `@prefetch`, the script's `@transition`, `@meta { … }` and
        // `@head { … }`: `@page` is the one home of every route field, and `@title` and `@meta` write the
        // head. PDX_REMOVED_FORM reports each, naming what replaces it (`language/route-fields.ts`).
        // The declaration is read to its end and dropped: left in the setup, it is code that does not
        // parse, reported against text the author did not write as code.
        if (REMOVED_ROUTE_FORM.test(trimmed)) {
            i = trimmed.includes('{') ? extractBlock(lines, i).endLine : collectDeclarationStatement(lines, i).endLine;
            continue;
        }

        // ─── Route directives: @page (paths and options), @guard, @loader, @search, @layout ───
        // Match: @page '/path'; or @page "/path"; or @page '/path' { options };
        // Groups: [1]=path [2]=options block (optional, without braces)
        // Support: @page '/users'; OR @page '/users', '/people'; OR @page '/path' { options };
        // The whole declaration: an options block may go on to the next lines, which were otherwise
        // left to the setup as code (#204).
        const pageDecl = trimmed.startsWith('@page') ? collectDeclarationStatement(lines, i) : null;
        const pageMatch = pageDecl ? pageDecl.text.replace(/\s*\n\s*/g, ' ').trim().match(/^@page\s+(.+?)\s*;?\s*$/) : null;
        if (pageMatch && pageDecl) i = pageDecl.endLine;
        if (pageMatch) {
            const raw = pageMatch[1];
            // The options block, if present: its first brace outside a string, read to the brace that
            // closes it — `meta: { … }` holds braces of its own (#277).
            const open = maskNonCode(raw).indexOf('{');
            const close = open >= 0 ? findClosing(raw, open) : -1;
            const options = close > open ? raw.slice(open + 1, close) : null;
            const pathsPart = options !== null ? raw.slice(0, open).trim() : raw;
            // Parse comma-separated paths: '/users', '/people'
            // Match properly quoted strings: "value with 'quotes'" or 'value with "quotes"'
            const paths = pathsPart.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g)?.map(p => p.slice(1, -1)) ?? [];
            if (paths.length > 0) {
                route.page = paths[0];
                if (paths.length > 1) {
                    route.aliases = [...(route.aliases ?? []), ...paths.slice(1)];
                }
            }
            if (options !== null) {
                for (const name of parsePageOptions(options, route)) {
                    warnings.push({
                        code: 'PDX_PAGE_UNKNOWN_OPTION',
                        severity: 'error' as const,
                        message: `\`${name}\` is not an option of @page: it would be ignored.`,
                        hint: `The options are ${PAGE_OPTIONS.join(', ')}. A guard, a loader or a layout is a declaration of its own: @guard 'name';`,
                    });
                }
            }
            continue;
        }

        // Match: @guard 'permission.name';
        const guardMatch = trimmed.match(/^@guard\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*;?\s*$/);
        if (guardMatch) { route.guard = guardMatch[1] ?? guardMatch[2]; continue; }

        // Match: @loader user: loadUser; — the named form (#506), with its options block (#148).
        // Groups: [1]=the name [2]=the function [3]=the options block, braces included
        const namedLoader = trimmed.match(/^@loader\s+(\w+)\s*:\s*(\w+)\s*(\{[^{}]*\})?\s*;?\s*$/);
        if (namedLoader) {
            route.loaderName = namedLoader[1];
            route.loader = namedLoader[2];
            if (namedLoader[3]) {
                const read = readLoaderOptions(namedLoader[3]);
                if (read.staleTime !== undefined) route.loaderStaleTime = read.staleTime;
                if (read.problem) {
                    warnings.push({
                        code: 'PDX_LOADER_UNKNOWN_OPTION',
                        severity: 'error' as const,
                        message: `\`@loader ${namedLoader[1]}\` ${read.problem}`,
                        hint: '`@loader user: loadUser { staleTime: 30_000 };` — staleTime is the one option, a number of milliseconds: a literal, or a product of literals such as 5 * 60_000.',
                    });
                }
            }
            continue;
        }
        // Match: @loader functionName; — the alpha's anonymous form, a removed form (#506) that still
        // registers the loader. Groups: [1]=the function
        const loaderMatch = trimmed.match(/^@loader\s+(\w+)\s*;?\s*$/);
        if (loaderMatch) { route.loader = loaderMatch[1]; continue; }

        // @search { ... } — tokenizer-based brace matching for nested objects, read up to its closing
        // brace across lines (#105)
        if (trimmed.startsWith('@search ') && trimmed.includes('{')) {
            const block = extractBlock(lines, i);
            const searchBlock = extractSearchBlock(block.content.trim());
            if (searchBlock) {
                route.search = searchBlock;
                route.searchParams = parseSearchParams(searchBlock);
                warnings.push(...routeFieldWarnings(searchBlock, 'search'));
                declareRouteNames(route, exports);
                i = block.endLine;
                continue;
            }
        }

        // Match: @layout 'name';
        const layoutMatch = trimmed.match(/^@layout\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*;?\s*$/);
        if (layoutMatch) { route.layout = layoutMatch[1] ?? layoutMatch[2]; continue; }

        // Match: @scroll 'behavior'; — page-level scroll override
        const scrollMatch = trimmed.match(/^@scroll\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*;?\s*$/);
        if (scrollMatch) { route.scroll = scrollMatch[1] ?? scrollMatch[2]; continue; }

        // Match: @redirect '/from' -> '/to'; OR @redirect '/target';
        const redirectMatch = trimmed.match(/^@redirect\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*(?:->\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'))\s*;?\s*$/) ??
            trimmed.match(/^@redirect\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*;?\s*$/);
        if (redirectMatch) {
            const from = redirectMatch[1] ?? redirectMatch[2];
            const to = redirectMatch[3] ?? redirectMatch[4];
            if (to) {
                if (!route.redirects) route.redirects = [];
                route.redirects.push({ from, to });
            } else {
                route.redirectTo = from;
            }
            continue;
        }

        // Match: @outlet 'name' -> 'pdx-component-tag';
        const outletMatch = trimmed.match(/^@outlet\s+(?:"(\w+)"|'(\w+)')\s*->\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*;?\s*$/);
        if (outletMatch) {
            if (!route.outlets) route.outlets = [];
            route.outlets.push({ name: outletMatch[1] ?? outletMatch[2], tag: outletMatch[3] ?? outletMatch[4] });
            continue;
        }

        // ─── @params { id: number, slug: string }; — typed route param schema ───
        // Match: @params { id: number }; — same syntax as @search
        if (trimmed.startsWith('@params') && trimmed.includes('{')) {
            const block = extractBlock(lines, i);
            const paramsBlock = extractSearchBlock(block.content.trim());
            if (paramsBlock) {
                // Read after the loop: a name alone takes its type from @page's pattern (#564),
                // which may be written below.
                paramsBlockText = paramsBlock;
                i = block.endLine;
                continue;
            }
        }

        // ─── @i18n { locales: [...], default: '...', ... } — multi-line block ───
        // Match start: @i18n {
        if (trimmed.startsWith('@i18n') && (trimmed.includes('{') || (i + 1 < lines.length && lines[i + 1].trim().startsWith('{')))) {
            const block = extractBlock(lines, i);
            const parsed = parseI18nBlock(block.content);
            i18nInfo = parsed.info;
            // A key the block does not take was dropped without a word (#1655): a misspelt
            // `numberFormat` left `$n(x, 'money')` a plain number.
            for (const key of parsed.unknown) {
                warnings.push({
                    code: 'PDX_I18N_UNKNOWN_OPTION',
                    severity: 'warn' as const,
                    message: `\`${key}\` is not an option of @i18n: it is ignored.`,
                    hint: `@i18n takes ${I18N_KEYS.join(', ')}.`,
                });
            }
            i = block.endLine;
            continue;
        }

        // ─── @store name; or @store name { persist: 'local' }; — global store module ───
        // Match: @store cart; OR @store cart { persist: 'local' };
        // Groups: [1]=name [2]=persist value (optional)
        const globalStoreMatch = trimmed.match(/^@store\s+(\w+)\s*(?:\{\s*persist\s*:\s*['"](\w+)['"]\s*\})?\s*;?\s*$/);
        if (globalStoreMatch) {
            // `persist` is one of the two storages: any other word was cast to them and kept in
            // sessionStorage, gone when the tab closed — whatever the author asked for (#278).
            const persist = globalStoreMatch[2];
            const storage = persist === 'local' || persist === 'session' ? persist : undefined;
            if (persist !== undefined && storage === undefined) {
                warnings.push({
                    code: 'PDX_UNKNOWN_DECLARATION',
                    severity: 'error' as const,
                    message: `Unrecognised @store declaration: "${trimmed}". '${persist}' is not a storage, and the store would not be kept where you meant.`,
                    hint: "`persist` is 'local' or 'session': @store name { persist: 'local' };",
                });
            }
            globalStore = { name: globalStoreMatch[1], persist: storage };
            usedFeatures.add('createGlobalStore');
            continue;
        }

        // ─── @title 'Static Title'; or @title expression; — head management ───
        // Match: @title 'My Page'; OR @title product.data()?.name;
        const titleMatch = trimmed.match(/^@title\s+(.+?)\s*;?\s*$/);
        if (titleMatch) {
            const val = titleMatch[1].trim();
            // Static ONLY if the whole value is one string literal — i.e. the closing quote
            // is the LAST char. `'A' + x` (concatenation) or `'A'.toUpperCase()` are dynamic.
            // A static title is the text the literal reads as, escapes read (#1745).
            const literal = stringLiteralValue(val);
            head.title = literal === null ? { value: val, isDynamic: true } : { value: literal, isDynamic: false };
            continue;
        }

        // ─── @meta name: 'content'; or @meta property og:title: 'content'; ───
        // The content is one string literal, read as JavaScript reads it (#1745).
        // Match: @meta property og:title: 'My Site';   Groups: [1]=property [2]=the literal
        const metaPropMatch = trimmed.match(/^@meta\s+property\s+([\w:-]+)\s*:\s*(['"].*?)\s*;?\s*$/);
        const metaPropContent = metaPropMatch ? stringLiteralValue(metaPropMatch[2]) : null;
        if (metaPropMatch && metaPropContent !== null) {
            head.meta.push({ property: metaPropMatch[1], content: metaPropContent });
            continue;
        }
        // Match: @meta description: 'Browse products';   Groups: [1]=name [2]=the literal
        const metaNameMatch = trimmed.match(/^@meta\s+([\w-]+)\s*:\s*(['"].*?)\s*;?\s*$/);
        const metaNameContent = metaNameMatch ? stringLiteralValue(metaNameMatch[2]) : null;
        if (metaNameMatch && metaNameContent !== null) {
            head.meta.push({ name: metaNameMatch[1], content: metaNameContent });
            continue;
        }

        // ─── let/const/var name = $signal/$derived/$store(...) — runes ───
        // Accepts any declaration keyword (not just `let`) and multiple declarators on one
        // statement: `let a = $signal(0), b = $signal(1);`. The declaration may span lines.
        const runeDeclStart = trimmed.match(/^(let|const|var)\s/);
        if (runeDeclStart) {
            const stmt = collectDeclarationStatement(lines, i);
            // Only treat as a rune statement if at least one declarator uses a rune.
            const codeView = maskNonCode(stmt.text);
            // A rune may carry a type argument, `$signal<number>(0)`, which the editor declares and the
            // module's type erasure removes — whatever it holds: `Record<string, string>`,
            // `(A & B)[]`, `() => void`. The statement is read by TypeScript's parser, which balances
            // every bracket, and the type argument is skipped whole (#275).
            if (RUNE_CALL.test(codeView)) {
                const read = readDeclarators(stmt.text);
                // A rune is only read as the whole initialiser of a named declarator. Anywhere else —
                // a statement that does not parse, `wrap($signal(1))`, a pattern — it would reach the
                // module as `$signal`, a ReferenceError at run time: an error here instead.
                // A rune call inside an initialiser that is not the rune itself, `wrap($signal(1))`, is
                // PDX_RUNE_POSITION at the call (#278). What is left here is a statement that does not
                // parse — `$signal<Record<string, number>(1)` is no call at all — or a pattern bound to
                // a rune.
                const misplaced = misplacedRunes(stmt.text).length > 0;
                const unread = !misplaced && (!read || read.declarators.some(d =>
                    d.kind ? d.name === null : RUNE_CALL.test(maskNonCode(d.text))));
                if (unread || misplaced || !read) {
                    if (unread) warnings.push({
                        code: 'PDX_UNKNOWN_DECLARATION',
                        severity: 'error' as const,
                        message: `Unrecognised rune declaration: "${trimmed}". It was dropped — nothing is generated for it.`,
                        hint: 'Use: let name = $signal<Type>(initial); — the rune is the whole initialiser, and its brackets are balanced.',
                    });
                    i = stmt.endLine;
                    continue;
                }
                for (const d of read.declarators) {
                    const name = d.name!;
                    if (d.kind === 'signal') {
                        signals.push({ name, initialExpr: d.arg, type: d.type, origin: originOf(i) ?? undefined, bodyLine: bodyLineOrigins.length });
                        if (!name.startsWith('_')) exports.push({ name, kind: 'signal' });
                        usedFeatures.add('signal');
                    } else if (d.kind === 'derived') {
                        // The body's lines so far: the derived was written before the next one. Mapped
                        // to a line of the final body once it is assembled.
                        deriveds.push({ name, expr: d.arg, type: d.type, origin: originOf(i) ?? undefined, bodyLine: bodyLineOrigins.length });
                        if (!name.startsWith('_')) exports.push({ name, kind: 'derived' });
                        usedFeatures.add('computed');
                    } else if (d.kind === 'store') {
                        stores.push({ name, initialExpr: d.arg, keyword: runeDeclStart[1] as 'let' | 'const' | 'var', origin: originOf(i) ?? undefined, bodyLine: bodyLineOrigins.length });
                        if (!name.startsWith('_')) exports.push({ name, kind: 'const' });
                        usedFeatures.add('store');
                    } else {
                        // A non-rune declarator on the same statement (e.g. `let a=$signal(0), x=2`).
                        // Keep it as a real binding using the ORIGINAL keyword — degrading `let x`
                        // to `const x` would break a later reassignment `x = …`.
                        const kw = runeDeclStart[1];
                        if (d.name && !d.name.startsWith('_')) {
                            exports.push({ name: d.name, kind: (kw === 'let' ? 'let' : 'const') });
                        }
                        pushBody(`    ${kw} ${d.text};`, i);
                    }
                }
                // Code after the statement on its last line stays code.
                if (read.rest) pushBody(`    ${read.rest}`, stmt.endLine);
                i = stmt.endLine;
                continue;
            }
        }

        // ─── $watch(source, callback) — may span multiple lines ───
        // A top-level statement only: one inside a block is left where it is written, and is
        // PDX_RUNE_POSITION — lifted out, it ran whatever the block's condition said (#278).
        if (trimmed.startsWith('$watch(') && setupDepthAt[i] === 0) {
            const body = extractCallBody(lines, i, '$watch');
            watchOrigins.push(callOrigins(i, body.content));
            watchLines.push(pdxLineOf(i));
            // Parse: source, callback [, options]
            // Simple approach: find first comma at depth 0 to split source from rest
            const parts = splitWatchArgs(body.content);
            watches.push({
                source: parts.source,
                callback: parts.callback,
                options: parts.options,
            });
            usedFeatures.add('watch');
            i = body.endLine;
            continue;
        }

        // ─── $effect(() => { ... }) — may span multiple lines ───
        // A top-level statement only, as `$watch` above (#278).
        if (trimmed.startsWith('$effect(') && setupDepthAt[i] === 0) {
            const body = extractCallBody(lines, i, '$effect');
            effects.push(body.content);
            effectOrigins.push(callOrigins(i, body.content));
            effectLines.push(pdxLineOf(i));
            i = body.endLine;
            // No `effect` feature: a component compiles this to `ctx.track()`. The modules that call
            // `effect()` for it import it themselves, the script-only one and the store (#1265).
            continue;
        }

        // ─── $inline { ... } — not part of the language (#361) ───
        // It copied its body into the render, where the template could not reach what it declared
        // and its signals were not rewritten: a ReferenceError at render. The block is read to its
        // closing brace and dropped, so none of it reaches the module, and the compile says what to
        // write instead.
        if (codeLines[i].trim().startsWith('$inline') && trimmed.includes('{')) {
            let depth = 0;
            for (const ch of codeLines[i]) { if (ch === '{') depth++; if (ch === '}') depth--; }
            while (depth > 0 && i + 1 < lines.length) {
                i++;
                for (const ch of codeLines[i]) { if (ch === '{') depth++; if (ch === '}') depth--; }
            }
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: '`$inline { … }` is not part of the language: the block was dropped — nothing is generated for it.',
                hint: 'Declare what the template reads as a derived value: const sorted = $derived([...items].sort(…));',
            });
            continue;
        }

        // ─── onMount(() => { ... }) ───
        // A hook inside a branch must keep access to the block's locals.
        if (trimmed.startsWith('onMount(') && setupDepthAt[i] === 0) {
            const body = extractCallBody(lines, i, 'onMount');
            onMountBodies.push(body.content);
            mountOrigins.push(callOrigins(i, body.content));
            i = body.endLine;
            continue;
        }

        // ─── onDestroy(() => { ... }) ───
        if (trimmed.startsWith('onDestroy(') && setupDepthAt[i] === 0) {
            const body = extractCallBody(lines, i, 'onDestroy');
            onDestroyBodies.push(body.content);
            destroyOrigins.push(callOrigins(i, body.content));
            i = body.endLine;
            continue;
        }

        // ─── function declarations ───
        const funcMatch = trimmed.match(/^(?:async\s+)?function\s+(\w+)\s*\(/);
        if (funcMatch) {
            const name = funcMatch[1];
            if (!name.startsWith('_') && setupDepthAt[i] === 0) exports.push({ name, kind: 'function' });
            // Collect entire function body
            const funcBody = extractBlock(lines, i);
            pushBody(funcBody.content, i, true);
            i = funcBody.endLine;
            continue;
        }

        // ─── Auto-detect framework API usage in body for imports ───
        detectCoreApis(stripLineComment(trimmed), usedFeatures);

        // ─── const/let declarations ───
        // Match: `const NAME =` or `const NAME: Type =` — the name, then its initialiser or its type
        // annotation. Groups: [1]=keyword [2]=name. Without the `:` a typed declaration was never
        // returned: undefined in the template, and a throw on the inline path (#44).
        const constMatch = trimmed.match(/^(const|let)\s+(\w+)\s*[=:]/);
        if (constMatch) {
            const [, keyword, name] = constMatch;
            // Only top-level (depth 0) declarations are auto-exported — a nested const/let (inside
            // an if/try/arrow block) is block-scoped and must not leak into the auto-return.
            if (!name.startsWith('_') && setupDepthAt[i] === 0) {
                exports.push({ name, kind: keyword as 'const' | 'let' });
            }
            pushBody(line, i);
            continue;
        }

        // ─── const/let { a, b: c } = … / const/let [a, b] = … ───
        // A pattern binds names too, and the template reads them like any other: without this
        // branch they would reach the body and never the return, so a destructured handler would be
        // `undefined` in the template, in silence. The line itself still falls through
        // to the body below, like every line of a multi-line declaration.
        const patternDecl = trimmed.match(/^(const|let)\s*[{[]/);
        if (patternDecl && setupDepthAt[i] === 0) {
            const stmt = collectDeclarationStatement(lines, i);
            for (const name of destructuredNames(stmt.text)) {
                if (!name.startsWith('_')) exports.push({ name, kind: patternDecl[1] as 'const' | 'let' });
            }
        }

        // ─── A declaration no rule understood ───
        // Read from the masked view, so a `@form` inside a comment or a string is a mention and not
        // a declaration — the same rule the mode detection above uses.
        const unknownDecl = codeLines[i].trim().match(/^@([a-zA-Z]\w*)/);
        if (unknownDecl && unknownDecl[1] in DECLARATION_SHAPES) {
            const keyword = unknownDecl[1];
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: `Unrecognised @${keyword} declaration: "${trimmed}". It was dropped — nothing is generated for it.`,
                hint: `Use: ${DECLARATION_SHAPES[keyword]}`,
            });
            // Dropped, and NOT pushed into the body: left there it reaches the generated module as
            // text, which then does not parse, and the real error is reported against code the
            // developer never wrote.
            continue;
        }

        // ─── Everything else → body ───
        pushBody(line, i);
    }

    if (paramsBlockText !== null) {
        route.params = parseRouteParams(paramsBlockText, route.page ?? '');
        warnings.push(...routeFieldWarnings(paramsBlockText, 'params', route.page));
        // Each param is a name the template and the script read, a computed like a
        // $derived: without this it was emitted and reachable by nobody (#185).
        declareRouteNames(route, exports);
    }

    // A named `@loader user: loadUser;` (#506): `user` is the route's loader as a source, read from the
    // router's state of this page's pattern. First in the setup, so every line below can read it, and
    // after the loop, which is when the pattern of `@page` is known wherever it was written. A page with
    // several patterns hands all of them: the router keeps the result under the one the path matched.
    if (route.loaderName) {
        const patterns = [route.page ?? '', ...(route.aliases ?? [])];
        const arg = patterns.length === 1 ? JSON.stringify(patterns[0]) : JSON.stringify(patterns);
        bodyLines.unshift(`    const ${route.loaderName} = loaderSource(${arg});`);
        bodyLineOrigins.unshift(null);
        // Body positions were recorded before the loader source moved to line one.
        for (const group of [signals, stores, deriveds]) {
            for (const d of group) if (d.bodyLine !== undefined) d.bodyLine++;
        }
        // Named after its own function, the name is exported already — and now reads the source.
        if (!route.loaderName.startsWith('_') && !exports.some((e) => e.name === route.loaderName)) {
            exports.push({ name: route.loaderName, kind: 'const' });
        }
    }

    // A context token is a module-level `context<T>()` the script imports (#496). Anything else — the
    // alpha's string key, or a token declared in the script, which would be a new token per component
    // (the script is the setup), shared with nobody — is refused and generates nothing.
    const imported = new Set(importedNames);
    for (const line of contextLines) {
        if (imported.has(line.token)) continue;
        const declaredHere = exports.some(e => e.name === line.token);
        warnings.push({
            code: 'PDX_UNKNOWN_DECLARATION',
            severity: 'error' as const,
            message: `"${line.text}": '${line.token}' is not an imported context token. It was dropped — nothing is generated for it.`,
            hint: line.rune === 'provide'
                ? `Use: @provide Token = …;, with Token = context<T>('${line.token}') imported${declaredHere ? ' — a token declared in the script is a new one for each component, so nothing else can reach it' : ''}.`
                : `Use: @inject name from Token;, with Token = context<T>('…') declared in a module and imported.`,
        });
        if (line.rune === 'provide') provides.splice(provides.findIndex(p => p.token === line.token), 1);
        else injects.splice(injects.findIndex(i => i.token === line.token), 1);
    }

    // Each @part is the ref of its element (#134): a signal holding it, null until the element is
    // rendered, which the script reads by the part's name — as a `:ref` written to a `$signal(null)`.
    // A part the template renders more than once starts as `[]` instead (#988): the compiler knows it
    // once the template is read (codegen-new).
    // A name the script already declares is left to that declaration (#999): a `$signal` receives the
    // element; any other name keeps its meaning, and the part is the template's and the theme's only
    // (PDX_PART_NAME_TAKEN, validate-parts.ts). An import is a declaration too (#1066): a part signal
    // of its name replaced it, and every call of the import called the element's signal. So is a slot
    // (#1112): the part's signal replaced the snippet on the context, and `@render` drew the fallback.
    const importedHere = new Set(importedNames);
    for (const name of parts) {
        // An external part (#1284) is on no element the template renders: no ref would ever hold one.
        if (externalParts.includes(name)) continue;
        // A hyphenated name (#1299) is no identifier: the script cannot read it, so it has no ref.
        if (!/^[A-Za-z_$][\w$]*$/.test(name)) continue;
        if (signals.some(s => s.name === name) || props.some(p => p.name === name) || exports.some(e => e.name === name)
            || importedHere.has(name) || slots.some(s => s.name === name)) continue;
        signals.push({ name, initialExpr: 'null', part: true });
        exports.push({ name, kind: 'signal' });
        // As a `$signal` does: a component whose only declaration is a part would call it unimported.
        usedFeatures.add('signal');
    }

    // The loop above scans LINE BY LINE, and several of its branches swallow a whole block and
    // `continue` — a `function` declaration, `onMount(…)`, `$effect(…)`. So the body of a function
    // never reaches the detector there, and none of the core APIs called inside one would be
    // auto-imported; only top-level statements would.
    //
    // Scanning the collected text afterwards covers both, and it is the same detector rather than
    // a second copy that can drift. Strings are blanked first, so `const msg = "call pipe()"` is
    // prose and not a use — the line-by-line pass has no such guard, and needs none, because a
    // `const` line is swallowed too.
    detectCoreApis(maskNonCode([...bodyLines, ...effects, ...onMountBodies, ...onDestroyBodies].join('\n')), usedFeatures);

    dropLocallyDeclared(usedFeatures, codeLines, setupDepthAt);

    // A prefetch policy the router does not have: it normalised it to `hover`, in silence.
    if (route.prefetch !== undefined && !PREFETCH_POLICIES.includes(route.prefetch)) {
        warnings.push({
            code: 'PDX_PREFETCH_POLICY',
            severity: 'error' as const,
            message: `@page's prefetch '${route.prefetch}' is not a policy the router has: it would behave as 'hover'.`,
            hint: `Use one of: ${PREFETCH_POLICIES.map((p) => `'${p}'`).join(', ')}.`,
        });
    }

    // A page's title as data the route tables can carry (#389): read without importing the page.
    if (route.page) Object.assign(route, routeTitleOf(head.title));

    // The host's name (#750) is a constant of the script, as a `const` the body declared would be: the
    // template reads it, and it is not a signal. A script name of the same name is PDX_DUP_DECLARATION.
    if (hostName && !exports.some((e) => e.name === hostName)) exports.push({ name: hostName, kind: 'const' });

    // `{ length }` (#1865) is judged against a `maxlength` prop: without one, nothing reads it.
    if (lengthModels.length > 0 && !props.some((p) => p.name === 'maxlength')) {
        for (const model of lengthModels) {
            warnings.push({
                code: 'PDX_UNKNOWN_DECLARATION',
                severity: 'error' as const,
                message: `@model '${model}' declares { length }, but the component has no maxlength prop to judge it against.`,
                hint: 'Declare it: @prop maxlength: number = 0; (0 is no limit).',
            });
        }
    }

    // `{ form: () => expr }` (#751): after the script, which the expression may read.
    for (const call of formValueCalls) pushBody(call.text, call.line);

    const analysis: ScriptAnalysis = {
        props,
        events,
        slots,
        snippets,
        actions,
        generics,
        signals,
        deriveds,
        stores,
        watches,
        fetches,
        forms,
        exposes,
        exposeGetters,
        states,
        ...(hydrate ? { hydrate } : {}),
        ...(host ? { host } : {}),
        ...(hostName ? { hostName } : {}),
        ...(variants.length ? { variants } : {}),
        parts,
        ...(externalParts.length ? { externalParts } : {}),
        route,
        globalStore,
        customTag,
        ...(internal ? { internal: true as const } : {}),
        ...(lazyTags.length ? { lazyTags } : {}),
        i18n: i18nInfo,
        head,
        provides,
        injects,
        effects,
        emits,
        lifecycle: { onMount: onMountBodies, onDestroy: onDestroyBodies },
        exports,
        ...bodyWithOrigins(bodyLines.join('\n'), [signals, stores, deriveds], originBase === undefined ? undefined : bodyLineOrigins),
        ...(originBase === undefined ? {} : { origins: { effects: effectOrigins, watches: watchOrigins, onMount: mountOrigins, onDestroy: destroyOrigins } }),
        ...(options.lineBase === undefined ? {} : { runeLines: { effects: effectLines, watches: watchLines } }),
        userImports,
        coreImportNames,
        importedNames,
        usedFeatures,
        warnings,
    };
    // A @store module's exports are lifted out of the store's factory by the code generator; the one
    // that reads the store's own names cannot be, and is reported here, with the others.
    if (globalStore) warnings.push(...liftStoreExports(analysis).warnings);
    return analysis;
}

const primitiveCalls = ['effect', 'computed', 'batch', 'watch', 'onCleanup', 'onDispose', 'collectDisposers',
    'onMount', 'onDestroy', 'onUpdated', 'onError', 'onShow', 'onHide', 'onPropsChange',
    'onBeforeLeave', 'onRouteChange', 'onVisible', 'onResize']
    .map(name => ({ name, pattern: new RegExp(`(?<![\\w.])${name}\\(`) }));

function detectCoreApis(code: string, usedFeatures: Set<string>): void {
    // All the auto-imports below except easings are calls.
    if (!code.includes('(')) {
        if (code.includes('easings.')) usedFeatures.add('easings');
        return;
    }
    if (code.includes('linkedSignal(')) usedFeatures.add('linkedSignal');
    if (code.includes('mutation(')) usedFeatures.add('mutation');
    if (code.includes('invalidate(')) usedFeatures.add('invalidate');
    if (code.includes('resource(')) usedFeatures.add('resource');
    if (code.includes('createHttpClient(')) usedFeatures.add('createHttpClient');
    if (code.includes('getDefaultClient(')) usedFeatures.add('getDefaultClient');
    // Signal operators & utilities
    if (code.includes('untracked(')) usedFeatures.add('untracked');
    if (code.includes('useQuery(')) usedFeatures.add('useQuery');
    // The PRIMITIVES. `$effect(` at the start of a line is recorded further up and imported
    // from there; `effect(…)` called INSIDE a function — one effect per transfer, per row, per
    // subscription — is caught only here, and without it compiles to a module referencing an
    // undefined name. No diagnostic: the page mounts, and the function throws the first time it runs.
    //
    // `(?<![\w.])` twice over: not a property access (`runner.effect()`), and not the tail of
    // a longer name (`sideEffect(`, `stopwatch(`, `linkedSignal(`).
    // The LIFECYCLE hooks belong to the same list: only `onMount` and `onDestroy` have an import
    // through their own branch further up. Without them here, `onBeforeLeave(…)` in a setup
    // compiles to `onBeforeLeave is not defined`, and the page renders "Error in <pdx-intake>"
    // instead of itself.
    for (const { name, pattern } of primitiveCalls) {
        if (pattern.test(code)) usedFeatures.add(name);
    }
    // Pipe + pipe operators (regex avoids matching .map()/.filter() on arrays)
    if (/(?<!\.)pipe\(/.test(code)) usedFeatures.add('pipe');
    if (/(?<!\.)debounce\(/.test(code)) usedFeatures.add('debounce');
    if (/(?<!\.)throttle\(/.test(code)) usedFeatures.add('throttle');
    // `(?<!\.)`, not `(?<!\w\.)`: a method call is a method call whatever precedes the dot, and
    // `rows().filter(r => …)` has a `)` there. The narrower lookbehind read that as the pipe
    // operator and imports `filter` into a module that never uses it.
    if (/(?<!\.)map\(/.test(code)) usedFeatures.add('map');
    if (/(?<!\.)filter\(/.test(code)) usedFeatures.add('filter');
    if (/(?<!\.)tap\(/.test(code)) usedFeatures.add('tap');
    if (/(?<!\.)catchError\(/.test(code)) usedFeatures.add('catchError');
    // Async signal operators
    if (code.includes('switchSignal(')) usedFeatures.add('switchSignal');
    if (code.includes('exhaustSignal(')) usedFeatures.add('exhaustSignal');
    if (code.includes('retrySignal(')) usedFeatures.add('retrySignal');
    if (code.includes('concatSignal(')) usedFeatures.add('concatSignal');
    // Utility operators
    if (code.includes('distinct(')) usedFeatures.add('distinct');
    if (code.includes('previous(')) usedFeatures.add('previous');
    if (code.includes('scan(')) usedFeatures.add('scan');
    if (code.includes('pairwise(')) usedFeatures.add('pairwise');
    if (code.includes('sample(')) usedFeatures.add('sample');
    if (code.includes('skipUntil(')) usedFeatures.add('skipUntil');
    if (code.includes('takeUntil(')) usedFeatures.add('takeUntil');
    // DOM→Signal bridge
    if (code.includes('fromEvent(')) usedFeatures.add('fromEvent');
    if (code.includes('fromEvents(')) usedFeatures.add('fromEvents');
    if (code.includes('fromIntersection(')) usedFeatures.add('fromIntersection');
    if (code.includes('fromResize(')) usedFeatures.add('fromResize');
    if (code.includes('fromMutation(')) usedFeatures.add('fromMutation');
    // Promise↔Signal bridge
    if (code.includes('fromPromise(')) usedFeatures.add('fromPromise');
    if (code.includes('fromCallback(')) usedFeatures.add('fromCallback');
    if (code.includes('toPromise(')) usedFeatures.add('toPromise');
    if (code.includes('toAsync(')) usedFeatures.add('toAsync');
    // Animation
    if (code.includes('tween(')) usedFeatures.add('tween');
    if (code.includes('tweenMulti(')) usedFeatures.add('tweenMulti');
    if (code.includes('easings.')) usedFeatures.add('easings');
}

/**
 * A name the setup DECLARES is the setup's own, whatever the framework also calls it.
 *
 * The auto-import list matches a call — `map(`, `filter`, `sample(`, `effect(` — and a developer's
 * own helper by one of those names is a call too. Emitting the import then produces two bindings
 * for one name in the generated module, which does not parse: the build fails, on a line the
 * author did not write, and only for the author who wrote a helper rather than using ours.
 *
 * Applied to EVERY auto-imported name: `map` and
 * `filter` are far likelier to be somebody's local function than `effect` is.
 *
 * Top-level declarations only. A parameter or a nested `const` of the same name merely shadows the
 * import inside its own scope, which is legal and is what the author asked for.
 */
function dropLocallyDeclared(usedFeatures: Set<string>, lines: string[], depthAt: number[]): void {
    if (usedFeatures.size === 0) return;
    for (let i = 0; i < lines.length; i++) {
        // Depth 0 only: a `const map = …` inside a function is block-scoped and shadows the import
        // in its own scope, which is legal and is what the author asked for. A TOP-LEVEL one is
        // the second binding that does not parse.
        if (depthAt[i] !== 0) continue;
        // Groups: [1]=the declared name.
        const decl = /^(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/.exec(lines[i].trim());
        if (decl && usedFeatures.has(decl[1])) usedFeatures.delete(decl[1]);
    }
}

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Is `text` a complete import statement? Complete when braces balance AND it ends with a module
 * specifier — either a bare side-effect import (`import 'x'`) or a `from '…'` clause. Used to
 * accumulate multi-line imports before flattening.
 */
/**
 * The alias to suggest for a prop whose public name is reserved (#1239): the DOM's own name where it
 * has one (`htmlFor` for a label's `for`, `className` for `class`), else the name with `Value` after it.
 */
function aliasFor(name: string): string {
    const DOM: Record<string, string> = { for: 'htmlFor', class: 'className' };
    return DOM[name] ?? `${name}Value`;
}

/**
 * Whether an `export {…}` / `export *` statement is complete: its braces closed, and either a
 * `from '…'` or the closing brace ends it (a list of the script's own names).
 */
function isCompleteExportList(text: string): boolean {
    const opens = (text.match(/\{/g) ?? []).length;
    const closes = (text.match(/\}/g) ?? []).length;
    if (opens !== closes) return false;
    const t = text.trim();
    // Match: ends with `from '…'`, or with the list's `}`, each with an optional `;`. Groups: none
    return /from\s+['"][^'"]+['"]\s*;?$/.test(t) || /\}\s*;?$/.test(t);
}

function isCompleteImport(text: string): boolean {
    const opens = (text.match(/\{/g) ?? []).length;
    const closes = (text.match(/\}/g) ?? []).length;
    if (opens !== closes) return false;
    const t = text.trim();
    // Side-effect import: import 'x'; / import "x";
    if (/^import\s+['"][^'"]+['"]\s*;?\s*$/.test(t)) return true;
    // default / named / namespace import: ends with from '…'
    if (/from\s+['"][^'"]+['"]\s*;?\s*$/.test(t)) return true;
    return false;
}

/**
 * Collect a full `let/const/var ...;` declaration starting at `startLine`, possibly spanning
 * multiple lines. Ends at the top-level `;` (string/comment/bracket-aware) or at balanced
 * end-of-input. Returns the joined text and the last line index consumed.
 */
function collectDeclarationStatement(lines: string[], startLine: number): { text: string; endLine: number } {
    let depth = 0;
    const collected: string[] = [];
    for (let i = startLine; i < lines.length; i++) {
        const line = lines[i];
        collected.push(line);
        for (let j = 0; j < line.length; j++) {
            const skip = skipNonCode(line, j);
            if (skip !== null) { j = skip - 1; continue; }
            const ch = line[j];
            if (ch === '(' || ch === '[' || ch === '{') depth++;
            else if (ch === ')' || ch === ']' || ch === '}') depth--;
            else if (ch === ';' && depth === 0) {
                return { text: collected.join('\n'), endLine: i };
            }
        }
        // No `;` but brackets balanced — the line ends the declaration unless the next one goes on
        // with it. The first line too: a script written without semicolons ends its statements at
        // the line, and a complete first line must not run on into the next.
        if (depth <= 0 && (i > startLine || !continuesOnNextLine(line, lines[i + 1]))) {
            return { text: collected.join('\n'), endLine: i };
        }
    }
    return { text: collected.join('\n'), endLine: lines.length - 1 };
}

/**
 * Whether a declaration whose brackets are balanced at the end of `line` goes on into `next`: the
 * line ends in something that wants an operand (`=`, `+`, `,`, `=>`…), or the next one starts with
 * something that cannot begin a statement (`.`, `?.`, an operator). Otherwise the line ends it.
 */
function continuesOnNextLine(line: string, next: string | undefined): boolean {
    if (next === undefined) return false;
    const end = maskNonCode(line).trimEnd();
    // Match: a line ending in an operator, a separator or an opener that needs what follows.
    if (/[=+\-*/%&|^!<>?:,.([{]$/.test(end)) return true;
    // Match: a next line starting with member access, a ternary arm or a binary operator.
    return /^(?:\?\.|\.(?!\.\.)|\?|:|&&|\|\||\?\?|[+\-*/%&|^<>=,]|in\s|instanceof\s)/.test(next.trimStart());
}


/** Strip comments AND string contents from a line for safe feature detection.
 *  Returns only actual code — string bodies replaced with spaces, comments removed. */
function stripLineComment(line: string): string {
    let result = '';
    let inSingle = false, inDouble = false, inTemplate = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '\\') { result += '  '; i++; continue; }
        if (!inDouble && !inTemplate && ch === "'") {
            inSingle = !inSingle; result += ' '; continue;
        }
        if (!inSingle && !inTemplate && ch === '"') {
            inDouble = !inDouble; result += ' '; continue;
        }
        if (!inSingle && !inDouble && ch === '`') {
            inTemplate = !inTemplate; result += ' '; continue;
        }
        if (!inSingle && !inDouble && !inTemplate && ch === '/' && line[i + 1] === '/') {
            break; // strip rest of line (comment)
        }
        // Inside string → replace with space; outside → keep
        result += (inSingle || inDouble || inTemplate) ? ' ' : ch;
    }
    return result;
}

/**
 * Process @raw { ... } blocks ANYWHERE in body (including inside functions).
 * Replaces @raw { content } with /*@raw* / content (marker for signal rewriter to skip).
 * Works after body assembly so it handles @raw nested in function bodies.
 */
function processRawBlocks(body: string, origins?: (number | null)[]): { text: string; origins?: (number | null)[] } {
    const RAW_MARKER = '/*@raw*/';
    const lines = body.split('\n');
    const result: string[] = [];
    const out: (number | null)[] = [];
    const push = (text: string, k: number) => { result.push(text); out.push(origins?.[k] ?? null); };
    let inRaw = false;
    let rawDepth = 0;

    for (const [k, line] of lines.entries()) {
        const trimmed = line.trim();

        if (!inRaw && trimmed.startsWith('@raw') && trimmed.includes('{')) {
            inRaw = true;
            rawDepth = 0;
            for (const ch of trimmed) { if (ch === '{') rawDepth++; if (ch === '}') rawDepth--; }
            const content = trimmed.replace(/^@raw\s*\{/, '').trim();
            if (rawDepth <= 0) {
                // Single-line @raw
                const inner = content.replace(/\}\s*$/, '');
                if (inner) push(RAW_MARKER + inner, k);
                inRaw = false;
            } else if (content) {
                push(RAW_MARKER + content, k);
            }
            continue;
        }

        if (inRaw) {
            for (const ch of trimmed) { if (ch === '{') rawDepth++; if (ch === '}') rawDepth--; }
            if (rawDepth <= 0) {
                const content = trimmed.replace(/\}\s*$/, '');
                if (content) push(RAW_MARKER + content, k);
                inRaw = false;
            } else {
                push(RAW_MARKER + line, k);
            }
            continue;
        }

        push(line, k);
    }

    return { text: result.join('\n'), origins: origins ? out : undefined };
}

/**
 * The body as the code generator reads it — trimmed, its @raw blocks marked — and, when the caller
 * asked for them, one origin per line of it.
 */
function bodyWithOrigins(joined: string, groups: { bodyLine?: number }[][], origins?: (number | null)[]): {
    body: string; bodyOrigins?: (number | null)[];
} {
    const trimmed = joined.trim();
    const dropped = joined.slice(0, joined.length - joined.trimStart().length).split('\n').length - 1;
    const count = trimmed.split('\n').length;
    // @raw can consume lines. Map the source map and declaration positions
    // through the same rewrite. The normal case only needs the trim offset.
    const raw = trimmed.includes('@raw')
        ? processRawBlocks(trimmed, Array.from({ length: count }, (_, i) => dropped + i))
        : undefined;
    const lines = raw?.origins;
    for (const group of groups) {
        // Each group is already in source order. Never rescan the body for each rune.
        let i = 0;
        for (const d of group) {
            if (d.bodyLine === undefined) continue;
            if (lines) {
                while (i < lines.length && (lines[i] ?? -1) < d.bodyLine) i++;
                d.bodyLine = i;
            } else d.bodyLine = Math.max(0, Math.min(count, d.bodyLine - dropped));
        }
    }
    const body = raw?.text ?? trimmed;
    if (!origins) return { body };
    return { body, bodyOrigins: lines ? lines.map(n => n === null ? null : origins[n]) : origins.slice(dropped, dropped + count) };
}

/**
 * Split an inline `@form`'s block into its FIELDS and its optional options block.
 *
 * An external form writes its options in its only pair of braces —
 * `@form f: Schema { save: 'onSubmit' }` — because its braces are free. An inline form's braces
 * are its fields, so the options follow them: `@form f: { …fields… } { validate: rule }`. That is
 * the only way in for `createForm`'s cross-field `validate` rule.
 *
 * The split is done here rather than by `extractBlock`: `extractBlock` counts braces a LINE at a
 * time, so on `} {` the depth closes and reopens within one line and it reads straight past the end
 * of the fields into the options. Both blocks would come back as one, and `validate: rule` would be
 * parsed as a field.
 */
/**
 * The fields an inline `@form` declaration declares, read as `analyzeScript` reads them — the
 * fields block split from any options block, then parsed. The language server types the form
 * from this, so the editor and the compiler cannot read a declaration two ways.
 */
export function inlineFormFields(declaration: string): FormFieldDecl[] {
    return parseInlineFormSchema(splitInlineFormBlock(declaration).fields);
}

function splitInlineFormBlock(content: string): { fields: string; options: string | null } {
    let depth = 0;
    let started = false;
    for (let i = 0; i < content.length; i++) {
        const skip = skipNonCode(content, i);
        if (skip !== null) { i = skip - 1; continue; }
        if (content[i] === '{') { depth++; started = true; }
        else if (content[i] === '}') {
            depth--;
            if (started && depth === 0) {
                const rest = content.slice(i + 1).trim();
                return { fields: content.slice(0, i + 1), options: rest.startsWith('{') ? rest : null };
            }
        }
    }
    return { fields: content, options: null };
}

/**
 * The names an inline `@form` block declares that produced no field.
 *
 * Compares what the block SAYS against what the parser produced, by the leading `name:` of each
 * top-level declaration. Anything with no name at all is reported by its text, truncated — it is
 * still better than reporting nothing.
 */
function unparsedFieldNames(blockContent: string, parsed: FormDecl['fields']): string[] {
    const braceStart = blockContent.indexOf('{');
    const braceEnd = blockContent.lastIndexOf('}');
    if (braceStart === -1 || braceEnd === -1) return [];
    const got = new Set((parsed ?? []).map(f => f.name));
    const missing: string[] = [];
    for (const decl of splitAtTopLevelCommas(blockContent.slice(braceStart + 1, braceEnd))) {
        const text = decl.trim();
        if (!text) continue;
        const declared = text.match(/^(\w+)\s*\??\s*:/)?.[1];
        if (declared ? !got.has(declared) : true) missing.push(declared ?? text.slice(0, 40));
    }
    return missing;
}
