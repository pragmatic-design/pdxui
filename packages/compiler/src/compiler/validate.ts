// Validation Pass — semantic checks on analyzed .pdx components.
// Runs after Script Analyzer + Template Parser, before Code Generator.
// Detects: non-reactive variables, unused exports, duplicate events,
// missing types, empty loops, accessibility hints.

import ts from 'typescript';
import type { ScriptAnalysis } from './script-analyzer';
import { findComponentTags, selfDefinedTags } from './resolve';
import { onlyNear } from './edit-distance';
import { checkUndeclaredRefs } from './validate-refs';
import { checkFormRules, checkFormFieldNames } from './form-rules';
import { DEFER_TRIGGERS, unknownDeferTriggers, unknownHydrateTriggers, parseDeferTriggers } from './defer-triggers';
import { checkEnumValues, type EnumLookup } from './validate-enums';
import type { TemplateNode, SourceLoc } from '../parser/template';
import { skipNonCode, findClosing, maskNonCode, maskComments } from './tokenizer';
import { openingTagTexts, routeParams } from '../text-scan';
import { escapeForRegExp } from './regexp-escape';
import { bindingNames } from './codegen-prefix';
import { stateExprIsNotBoolean } from './validate-state';
import { invalidHostAttribute } from './host-block';
import { checkParts, writesPart, withScriptSnippets } from './validate-parts';
import { checkVirtualFor } from './validate-virtual';
import { checkCommands, type MethodsLookup } from './validate-commands';
import { checkTwoWay, checkBindingModifiers, type ModelsLookup } from './validate-two-way';
import { checkOneWayEditedField } from './validate-one-way-field';
import { checkSinglePipes } from './validate-pipes';
import { checkRequiredProps, type RequiredPropsLookup } from './validate-required-props';
import { checkRequiredSlots, type RequiredSlotsLookup } from './validate-required-slots';
import { checkReservedNames } from './validate-reserved-names';
import { checkExposeGetters } from './validate-expose-get';
import { checkSetStates } from './validate-state-set';
import { checkBubblesUnused, type EventHeardLookup } from './validate-event-bubbles';
import { checkAttachments } from './validate-attach';
import { isAssertionOperator, skipAssertedType } from './asserted-type';
import { checkAwaitTiming } from './validate-await';
import { snippetReads } from './validate-snippet-reads';
import { checkRouteFnReads } from './validate-route-fn-reads';
import { parseTs, parseTsExpression } from './parse-ts';
import { collectBlockBindings, isLiteralKey, scopeBindings } from './signal-rewrite-ast';
import { checkUnknownEntities } from './validate-entities';
import { checkActionArguments } from './validate-action-arguments';

/**
 * Map a character offset inside a node's text to an absolute source {line, column}, given the
 * node's own start location. Newlines before the offset advance the line; the column resets on
 * each newline, else adds to the node's start column. SourceLoc counts columns from 0; a finding
 * counts them from 1, like every other position it reports.
 */
function offsetToLineColumn(text: string, offset: number, base: SourceLoc): { line: number; column: number } {
    let line = base.line;
    let column = base.column;
    for (let i = 0; i < offset && i < text.length; i++) {
        if (text[i] === '\n') { line++; column = 0; } else { column++; }
    }
    return { line, column: column + 1 };
}

/**
 * Is `name` referenced (read/write) anywhere in the setup body? Uses the TS AST so it counts
 * only REAL identifier references — excluding member names (`obj.name`) and property-assignment
 * keys (`{ name: … }`), and ignoring comments/strings by construction (they are not Identifiers).
 * The $signal/$derived declarations are already extracted from `body`, so any reference here is a
 * genuine use — one is enough. An unparseable body is treated as referenced (conservative: no warn).
 */
function isReferencedInBody(body: string, name: string): boolean {
    if (!body.includes(name)) return false;
    const names = referencedNamesOf(body);
    return names === null || names.has(name);
}

/** Bodies already read, and the names each references: `null` for a body that does not parse. */
const referencedByBody = new Map<string, Set<string> | null>();
/** How many bodies are kept: one compile looks up the same few, and a file edited again is new text. */
const REFERENCED_KEPT = 64;

/**
 * Every identifier `body` references, collected in one visit, with the exclusions `isReferencedInBody`
 * documents. The check asks it once per name, and parsed the same body again for each (#915).
 */
function referencedNamesOf(body: string): Set<string> | null {
    const known = referencedByBody.get(body);
    if (known !== undefined) return known;
    const sf = parseTs(body);
    const diags = (sf as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics;
    let names: Set<string> | null = null;
    if (!diags?.length) {
        const found = new Set<string>();
        const visit = (n: ts.Node): void => {
            if (ts.isIdentifier(n)) {
                const p = n.parent;
                const isMemberName = p && ts.isPropertyAccessExpression(p) && p.name === n;
                const isPropKey = p && ts.isPropertyAssignment(p) && p.name === n;
                if (!isMemberName && !isPropKey) found.add(n.text);
            }
            ts.forEachChild(n, visit);
        };
        visit(sf);
        names = found;
    }
    if (referencedByBody.size >= REFERENCED_KEPT) referencedByBody.clear();
    referencedByBody.set(body, names);
    return names;
}

/**
 * Every piece of REAL CODE the analyzer lifted OUT of `analysis.body`, as parseable statements.
 *
 * `body` is only what is left over. A reactive read inside another rune's initialiser, a lifecycle
 * block, a watch or a store is therefore absent from `body` and looks unread. Checking `body` alone,
 * each of these is reported as unused while being read:
 *
 *     const b = $derived(a + 1);     let b = $signal(a);      let s = $store({ x: a });
 *     onMount(() => use(a));         onDestroy(() => use(a));
 *     $watch(a, ...);                $watch(t, () => use(a));
 *
 * That is the check inverted: it tells the author to rename a live variable to `_name`, which
 * breaks the component. A warning that is wrong is worse than no warning — it teaches people to
 * stop reading them.
 *
 * The pieces are used rather than the raw script on purpose. The script still carries its
 * directives, and `@page '/x';` is a decorator followed by a string that does not parse as
 * TypeScript — so feeding the whole script to the parser makes every routed file "unparseable",
 * and the conservative branch would silence this check across most of the codebase: a variable
 * read nowhere would no longer be reported. Each piece below is an
 * expression or a block the analyzer already isolated, so each one parses on its own.
 *
 * The declaration under test is excluded by name, so a rune never counts as reading itself.
 */
function reactiveSurfaces(analysis: ScriptAnalysis): { code: string; owner?: string }[] {
    const out: { code: string; owner?: string }[] = [];
    const expr = (e: string | undefined, owner?: string): void => {
        if (e?.trim()) out.push({ code: '(' + e + ')', owner });
    };
    const block = (b: string | undefined): void => { if (b?.trim()) out.push({ code: 'function __pdx() {' + b + '}' }); };

    for (const sig of analysis.signals) expr(sig.initialExpr, sig.name);
    for (const der of analysis.deriveds) expr(der.expr, der.name);
    for (const sto of analysis.stores) expr(sto.initialExpr, sto.name);
    for (const w of analysis.watches) { expr(w.source); expr(w.callback); expr(w.options); }
    for (const pr of analysis.provides) expr(pr.expr);
    for (const inj of analysis.injects) if (inj.fallback) expr(inj.fallback);
    // A @fetch's options and a @form's expressions read the script's names too: `enabled: () => ready`
    // is a use of `ready` (#203). The URL's `${…}` are read through the same template literal.
    for (const f of analysis.fetches) { expr(f.options); if (f.hasReactiveParams) expr('`' + f.url + '`'); }
    for (const f of analysis.forms) { expr(f.validate); expr(f.source); expr(f.parent); }
    for (const ef of analysis.effects) block(ef);
    for (const m of analysis.lifecycle.onMount) block(m);
    for (const d of analysis.lifecycle.onDestroy) block(d);
    if (analysis.head.title && analysis.head.title.isDynamic) expr(analysis.head.title.value);
    // A @state's condition (#132) and a @host binding's value or handler (#133) read the script too.
    for (const s of analysis.states) expr(s.expr);
    for (const h of analysis.host ?? []) if (h.value !== undefined && /^[:@]/.test(h.name)) expr(h.value);
    return out;
}

/** Index once, only if a name wasn't found in the template or body. As in isReferencedInBody,
 * a piece that does not parse conservatively counts as a use of the names it contains. */
function reactiveReads(pieces: ReturnType<typeof reactiveSurfaces>): (name: string) => boolean {
    const reads = new Set<string>();
    const invalid: typeof pieces = [];
    for (const piece of pieces) {
        const { code, owner } = piece;
        if (!/[$_\p{ID_Start}]/u.test(code)) continue;
        const names = referencedNamesOf(code);
        if (!names) invalid.push(piece);
        else for (const name of names) if (name !== owner && code.includes(name)) reads.add(name);
    }
    return name => reads.has(name) || invalid.some(p => p.owner !== name && p.code.includes(name));
}

// ─── Types ─────────────────────────────────────────────────────────

export type DiagnosticSeverity = 'error' | 'warn' | 'info';

export interface ValidationWarning {
    /** Diagnostic code (e.g. 'PDX_NON_REACTIVE', 'PDX_PROP_NO_TYPE'). */
    code: string;
    /** Severity level. */
    severity: DiagnosticSeverity;
    /** Human-readable message. */
    message: string;
    /** Suggested fix. */
    hint?: string;
    /** Structured fix proposal for --fix mode. */
    fix?: FixProposal;
    /**
     * The name the finding's text should be, when exactly one is right: the declared prop for a
     * misspelt or miscased binding, the lowercase event name, the one known tag near a misspelt
     * one. `proposeFixes` turns it into edits; with no single answer it is absent, and so is the
     * fix.
     */
    suggestion?: string;
    /** 1-based source line, when the check can locate it. Enables `file:line:col` downstream. */
    line?: number;
    /** 1-based source column, when known. */
    column?: number;
    /** Where the code is explained: its anchor on the generated diagnostics page. */
    url?: string;
}

/** One text edit into the `.pdx` source: replace [start, end) with `newText`. An LSP TextEdit, in offsets. */
export interface FixEdit {
    start: number;
    end: number;
    newText: string;
}

/**
 * A fix, as edits into the `.pdx` source the finding came from. Built from the finding's
 * position by `proposeFixes`, so it rewrites the declaration the finding is about, not the first
 * text that looks like it. `pdx check --fix` and the editor's quick fix apply the same edits.
 */
export interface FixProposal {
    /** What applying it does, as a quick-fix title. */
    title: string;
    /** Non-overlapping edits; applied together. */
    edits: FixEdit[];
}

// ─── Public API ────────────────────────────────────────────────────

/**
 * Cross-check template expressions against script declarations.
 * Returns diagnostics with severity levels and fix proposals.
 * Only runs in new mode (@prop/$signal) — legacy mode has explicit return.
 */
/**
 * What the caller knows that the validator cannot work out on its own.
 *
 * `isKnownTag` answers whether a custom-element tag will actually be registered. A predicate
 * rather than a set because that is the shape both callers already have: `ComponentResolver`
 * exposes `resolve(tag)` and keeps its map private, and the LSP holds two separate indexes.
 * When it is absent the unresolved-component check does not run at all: a caller with no
 * resolver must not be told every component in the file is missing.
 */
export interface ValidateOptions {
    isKnownTag?: (tag: string) => boolean;
    /**
     * The tags a misspelt one may have meant — the resolver's registered tags, the editor's index.
     * With exactly one within 2 edits, PDX_UNRESOLVED_COMPONENT names it and carries the rename.
     * Absent, the finding names nothing.
     */
    knownTags?: () => Iterable<string>;
    /**
     * The allowed values of an enum prop — the resolver's `enumValues`. With it, a static or
     * literal value outside them is PDX_INVALID_ENUM_VALUE; without it, nothing is
     * checked.
     */
    enumValues?: EnumLookup;
    /**
     * The methods a library component exposes — the resolver's `methodsOf`. With it, a
     * `command="--name"` its target does not expose is PDX_COMMAND_UNKNOWN (#140); without it, a
     * custom command is not checked.
     */
    methodsOf?: MethodsLookup;
    /**
     * The models a component declares — the resolver's `modelsOf`: a project .pdx's `@model`s, a
     * library component's from its manifest. With it, `::x` on a component prop that is not a model is
     * PDX_TWO_WAY_NOT_MODEL (#124); without it, a two-way binding is not checked.
     */
    modelsOf?: ModelsLookup;
    /**
     * The props a component requires — the resolver's `requiredPropsOf`: a project .pdx's `@prop`s with
     * no default and no `?`, a library component's from its manifest. With it, a use that leaves one
     * unset is PDX_PROP_REQUIRED (#130); without it, required props are not checked.
     */
    requiredPropsOf?: RequiredPropsLookup;
    /**
     * The typed snippets a component requires — the resolver's `requiredSlotsOf`: a project .pdx's
     * `@slot name: (…)` without `?`. With it, a use that does not fill one is PDX_SLOT_REQUIRED (#489).
     */
    requiredSlotsOf?: RequiredSlotsLookup;
    /**
     * The parts the `@internal` views this component imports draw, each with the view that draws it
     * (#1110): they are this component's parts.
     */
    viewParts?: ReadonlyMap<string, string>;
    /**
     * Whether a module the script imports writes an `@part(external)` (#1338): `importedPartWrites`.
     * Without it, only the script's own writes count.
     */
    importedPartWrites?: (name: string) => boolean;
    /**
     * Whether the project listens to one of this component's events above it — the resolver's
     * `eventHeardAbove`, bound to the component's tag. With it, an `@event(bubbles)` nothing hears
     * above the component is PDX_EVENT_BUBBLES_UNUSED (#138); without it, the marker is not checked.
     */
    eventHeardAbove?: EventHeardLookup;
    /**
     * Where the caller looked for components — the resolver's `searched`: its component packages,
     * then its project folders. PDX_UNRESOLVED_COMPONENT's hint names them, so a package that was
     * not found shows in the message.
     */
    searched?: () => readonly string[];
}

/** A let holding a reactive result or form handler can be used in a template as it is. */
function hasReactiveCall(node: ts.Node): boolean {
    if (ts.isCallExpression(node)) {
        const target = node.expression;
        const member = ts.isPropertyAccessExpression(target);
        const name = member ? target.name.text : ts.isIdentifier(target) ? target.text : '';
        if (/^(?:resource|linkedSignal|mutation|createForm|use[A-Z]\w*)$/.test(name)) return true;
        if (member && /^(?:handleSubmit|handleChange|handleBlur)$/.test(name)) return true;
    }
    return ts.forEachChild(node, hasReactiveCall) ?? false;
}

export function validate(
    analysis: ScriptAnalysis,
    ast: TemplateNode[],
    _filename: string,
    options?: ValidateOptions
): ValidationWarning[] {
    // @store files are store modules — no template usage checks apply
    if (analysis.globalStore) return [];

    const warnings: ValidationWarning[] = [];

    // ─── Check 0: setup-body syntax ────────────────────────────────
    // A genuine syntax error in <script> would otherwise pass straight through into the
    // generated module as broken code, with no diagnostic. Parse the assembled setup
    // body and surface the first syntax error as a PDX finding. The body's lines are not the file's:
    // positionWarnings() places it in the file.
    const sf = analysis.body?.trim() ? parseTs(analysis.body) : undefined;
    if (sf) {
        const diags = (sf as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics;
        if (diags && diags.length > 0) {
            const d = diags[0];
            warnings.push({
                code: 'PDX_SCRIPT_SYNTAX_ERROR',
                severity: 'error',
                message: `Syntax error in <script>: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`,
                hint: `Fix the syntax error in the setup script before it reaches code generation.`,
            });
        }
    }

    // ─── Build name sets ───────────────────────────────────────────

    // Reactive names — safe to use in template, auto-update UI
    const reactiveNames = new Set<string>();
    for (const p of analysis.props) reactiveNames.add(p.name);
    for (const s of analysis.signals) reactiveNames.add(s.name);
    for (const d of analysis.deriveds) reactiveNames.add(d.name);
    for (const s of analysis.stores) reactiveNames.add(s.name);
    for (const f of analysis.forms) reactiveNames.add(f.name);
    for (const f of analysis.fetches) reactiveNames.add(f.name);
    for (const inj of analysis.injects) reactiveNames.add(inj.name);

    // Function names — ok in template (event handlers, helpers)
    const functionNames = new Set<string>();
    for (const e of analysis.exports) {
        if (e.kind === 'function') functionNames.add(e.name);
    }

    // All declared names (for undeclared detection)
    const allDeclaredNames = new Set<string>([
        ...reactiveNames, ...functionNames,
    ]);
    for (const e of analysis.exports) allDeclaredNames.add(e.name);

    // Look up each exported let by its own declaration in the already parsed setup.
    // A name prefix, a shadow in a function or an adjacent line belongs to another binding.
    const nonReactiveNames = new Set<string>();
    for (const e of analysis.exports) {
        if (e.kind === 'let' && !reactiveNames.has(e.name)) nonReactiveNames.add(e.name);
    }
    if (sf && nonReactiveNames.size) {
        for (const statement of sf.statements) {
            if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Let)) continue;
            for (const decl of statement.declarationList.declarations) {
                if (ts.isIdentifier(decl.name) && nonReactiveNames.has(decl.name.text)
                    && decl.initializer && hasReactiveCall(decl.initializer)) nonReactiveNames.delete(decl.name.text);
            }
        }
    }

    // ─── Template identifier extraction ────────────────────────────

    const declaredNames = new Set([...analysis.exports.map(e => e.name), ...analysis.props.map(p => p.name)]);
    const templateIds = collectTemplateIdentifiers(ast, declaredNames);
    // A name read and declared nowhere.
    checkUndeclaredRefs(analysis, templateIds, warnings);
    // A @loader or @page label function, lifted to module scope, that reads the setup (#977).
    checkRouteFnReads(analysis, warnings);
    // A @form rule that is neither core's nor the script's.
    checkFormRules(analysis, warnings);
    // A @form field named like a member of the form.
    checkFormFieldNames(analysis, warnings);

    // ─── Check 1: Non-reactive variables in template ───────────────

    for (const id of templateIds) {
        if (nonReactiveNames.has(id)) {
            // Its fix — `let x = 5;` → `let x = $signal(5);` — is built from the declaration's
            // position in the file, by proposeFixes.
            warnings.push({
                code: 'PDX_NON_REACTIVE',
                severity: 'warn',
                message: `Variable '${id}' is used in template but not declared as $signal(). It won't update the UI when changed.`,
                hint: `Did you mean: let ${id} = $signal(...); ?`,
            });
        }
    }

    // ─── Check 2: Duplicate event names ────────────────────────────

    const eventNames = new Set<string>();
    // A quoted name's emitter is its camelCase (#749): `@event 'open-change'` and `@event openChange`
    // are two events with one function, so only one would be generated.
    const emitterNames = new Set<string>();
    for (const ev of analysis.events) {
        const emitter = ev.emitter ?? ev.name;
        if (eventNames.has(ev.name) || emitterNames.has(emitter)) {
            warnings.push({
                code: 'PDX_DUP_EVENT',
                severity: 'error',
                message: eventNames.has(ev.name)
                    ? `Duplicate @event declaration '${ev.name}'.`
                    : `@event '${ev.name}' has the emitter ${emitter}(…), which another @event already declares.`,
                hint: `Remove the duplicate @event ${ev.name};`,
            });
        }
        eventNames.add(ev.name);
        emitterNames.add(emitter);
        // A listener is written as an attribute (`@itemPicked="…"`), and HTML lowercases attribute
        // names: it is registered for `itempicked` while the child dispatches `itemPicked`, and
        // never runs.
        if (ev.name !== ev.name.toLowerCase()) {
            warnings.push({
                code: 'PDX_EVENT_NAME_CASE',
                severity: 'warn',
                message: `@event '${ev.name}' has an uppercase letter: a parent's @${ev.name}="…" listens for '${ev.name.toLowerCase()}' (HTML lowercases attribute names) and never hears it.`,
                // Not kebab-case: the name is also the emitter's JS identifier, and the analyzer
                // reads `@event` names as \w+.
                hint: `Use a lowercase name — a listener attribute cannot carry case: @event ${ev.name.toLowerCase()};`,
                suggestion: ev.name.toLowerCase(),
            });
        }
    }

    // ─── Check 3: Duplicate prop names ─────────────────────────────

    const propNames = new Set<string>();
    for (const p of analysis.props) {
        if (propNames.has(p.name)) {
            warnings.push({
                code: 'PDX_DUP_PROP',
                severity: 'error',
                message: `Duplicate @prop declaration '${p.name}'.`,
                hint: `Remove the duplicate @prop ${p.name};`,
            });
        }
        propNames.add(p.name);
    }

    // ─── Check 4: Unused declared variables ────────────────────────

    // A script @snippet's body is a template too: what it reads is read (#683).
    const snippetIds = snippetReads(analysis, (nodes) => collectTemplateIdentifiers(nodes, declaredNames));
    const surfaces = reactiveSurfaces(analysis);
    let readOutsideBody: ((name: string) => boolean) | undefined;
    for (const e of analysis.exports) {
        if (e.name.startsWith('_')) continue; // underscore = intentionally unused
        // A @part's ref (#134) is public by declaration: the element is the use, not a read.
        if (analysis.parts.includes(e.name)) continue;
        // An @expose'd name is read by the caller, through the element (#752).
        if (analysis.exposes.includes(e.name)) continue;
        if (!templateIds.has(e.name) && !snippetIds.has(e.name) && e.kind !== 'function') {
            // Only warn for signals/derived that are never in template.
            if (e.kind === 'signal' || e.kind === 'derived') {
                // Indirect use: read/written in a body function (idiomatic .pdx wrapper, e.g.
                // `function isOpen(){ return open; }`, or uncontrolled inputs read in handlers) → not dead.
                // AST-based: one real reference is enough, and names in comments/strings don't count.
                if (isReferencedInBody(analysis.body, e.name)) continue;
                // …and everywhere the analyzer moved OUT of the body: another rune's
                // initialiser, a lifecycle block, a watch, a store.
                readOutsideBody ??= reactiveReads(surfaces);
                if (readOutsideBody(e.name)) continue;
                warnings.push({
                    code: 'PDX_UNUSED_REACTIVE',
                    severity: 'info',
                    message: `Reactive variable '${e.name}' is declared but not used in the template.`,
                    hint: `If unused, prefix with _ to suppress: let _${e.name} = $signal(...);`,
                });
            }
        }
    }

    // ─── Check 4-bis: components the caller cannot resolve ─────────
    // The failure this guards is the first silent one CONTRIBUTING.md names: a <pdx-*>
    // tag with no matching export is not auto-imported, the custom element is never registered,
    // and the page renders an inert unknown element with ZERO console errors. A console.warn from
    // the plugin alone would be seen by no editor and no `pdx check`.
    //
    // Only runs when the caller supplies what it knows. Without `knownTags` this check is silent:
    // a caller with no resolver has no evidence, and reporting every component as missing would be
    // worse than reporting none.
    if (options?.isKnownTag) {
        // A tag the file's own script registers is known: a string literal passed first to
        // customElements.define / defineComponent / component. A name held in a variable
        // is not guessed.
        const selfDefined = selfDefinedTags([analysis.body,
            ...analysis.lifecycle.onMount, ...analysis.lifecycle.onDestroy, ...analysis.effects].join('\n'));
        for (const tag of findComponentTags(ast).filter(t => !options.isKnownTag!(t) && !selfDefined.has(t))) {
            const meant = options.knownTags ? onlyNear(tag, options.knownTags(), 2) ?? withPrefix(tag, options.knownTags()) : undefined;
            warnings.push({
                code: 'PDX_UNRESOLVED_COMPONENT',
                severity: 'warn',
                message: `<${tag}> is not resolved — no component package exports it and no project component declares it. The custom element will not be registered.${meant ? ` Did you mean <${meant}>?` : ''}`,
                hint: `Add an export for it in the owning package's package.json, or import the module that defines it.`
                    + (options.searched ? ` Searched: ${options.searched().join(', ') || 'nothing'}.` : ''),
                ...(meant ? { suggestion: meant } : {}),
            });
        }
    }

    // ─── Check 4-ter: enum values the component does not declare ───
    if (options?.enumValues) checkEnumValues(ast, options.enumValues, warnings);

    // ─── Check 5: Empty @for bodies ────────────────────────────────

    checkEmptyLoops(ast, warnings);

    // ─── Check 6: @form without submit handler ─────────────────────

    const templateHtml = htmlOf(ast);
    for (const f of analysis.forms) {
        // A section's inherited form (#613) is submitted by the page that owns it.
        if (f.kind === 'inherited') continue;
        const hasSubmitHandler = analysis.body.includes(`.handleSubmit(`) ||
                                 analysis.body.includes(`${f.name}.handleSubmit`);
        // A form handed to `<pdx-form :form="…">` must NOT wire one: that component validates and
        // emits `pdx-submit` itself (`pdx-form.ts:99-119`), so a `handleSubmit` beside it would
        // validate twice.
        const handedToFormElement = new RegExp(
            `<pdx-form\\b[^>]*:form\\s*=\\s*["']\\s*${escapeForRegExp(f.name)}\\s*["']`,
        ).test(templateHtml);
        if (!hasSubmitHandler && !handedToFormElement) {
            warnings.push({
                code: 'PDX_FORM_NO_SUBMIT',
                severity: 'info',
                message: `Form '${f.name}' has no handleSubmit() call. Did you forget to wire form submission?`,
                hint: `Add: const handleSubmit = ${f.name}.handleSubmit(async (values) => { ... });`,
            });
        }
    }

    // ─── Check 7: @fetch without error handling in template ────────

    for (const f of analysis.fetches) {
        const hasErrorCheck = templateIds.has(f.name) && ast.some(node =>
            findInAST(node, n => n.type === 'if' && n.condition.includes('error'))
        );
        if (!hasErrorCheck && analysis.fetches.length > 0) {
            // Only info — not every fetch needs explicit error UI
            warnings.push({
                code: 'PDX_FETCH_NO_ERROR_UI',
                severity: 'info',
                message: `@fetch '${f.name}' has no error state handling in template.`,
                hint: `Consider adding: @if (${f.name}.state() === 'error') { <div role="alert">{{ ${f.name}.error()?.message }}</div> }`,
            });
        }
    }

    // ─── Check 8: @await without @loading ──────────────────────────

    checkAwaitWithoutLoading(ast, warnings);
    checkAwaitTiming(ast, warnings);

    // ─── Check 9: Circular $derived dependencies ─────────────────

    checkCircularDerived(analysis, warnings);

    // ─── Check 10: @expose references undeclared names ──────────

    for (const name of analysis.exposes) {
        if (!allDeclaredNames.has(name)) {
            warnings.push({
                code: 'PDX_EXPOSE_UNDECLARED',
                severity: 'error',
                message: `@expose references '${name}' which is not declared in this component.`,
                hint: `Declare it first: let ${name} = $signal(...); or function ${name}() { ... }`,
            });
        }
    }
    warnings.push(...checkExposeGetters(analysis, allDeclaredNames));

    // ─── Check 10b: @state holds a boolean (#132) ─────────────────

    for (const s of analysis.states) {
        if (s.expr === undefined || !stateExprIsNotBoolean(s.expr, analysis)) continue;
        warnings.push({
            code: 'PDX_STATE_NOT_BOOLEAN',
            severity: 'error',
            message: `@state '${s.name}' is '${s.expr}', which is not a boolean: a state is on or off.`,
            hint: `Write the condition it is on for (@state ${s.name} = count > 0;). For reactive data, use $signal.`,
        });
    }
    // @state name; is set, never read (#1436).
    warnings.push(...checkSetStates(analysis, [analysis.body, ...surfaces.map(p => p.code)], templateIds, allDeclaredNames));

    // ─── Check 10c: @host holds what a host can carry (#133) ─────

    for (const h of analysis.host ?? []) {
        const why = invalidHostAttribute(h.name);
        if (!why) continue;
        warnings.push({
            code: 'PDX_HOST_INVALID_ATTRIBUTE',
            severity: 'error',
            message: why,
            hint: 'Remove it from @host.',
        });
    }

    // ─── Check 10d: the @part declarations and the data-part attributes (#134, #988, #999) ────

    // The script's code as the analyzer split it: the setup body, the effects, the lifecycle bodies.
    const scriptWithStrings = maskComments([analysis.body, ...analysis.effects, ...analysis.lifecycle.onMount, ...analysis.lifecycle.onDestroy].join('\n'));
    const setupCode = maskNonCode(scriptWithStrings);
    // The script's `@snippet` bodies draw the component's elements too (#1412).
    warnings.push(...checkParts(analysis.parts, withScriptSnippets(ast, analysis.snippets), new Set(analysis.signals.map(s => s.name)), {
        internal: analysis.internal === true,
        drawnBy: options?.viewParts,
        // Match: the name as a whole identifier, not a member (`x.grid`) — strings and comments masked.
        scriptReads: (name) => new RegExp(`(?<![\\w$.])${escapeForRegExp(name)}(?![\\w$])`).test(setupCode),
        external: analysis.externalParts,
        // The same code with its strings kept: an external part is written as one (#1284), here or in
        // a module the script imports (#1338).
        scriptWrites: (name) => writesPart(scriptWithStrings, name) || !!options?.importedPartWrites?.(name),
        // `@prop` and `@model` both: a model is a prop (#124). The name the script reads, the alias.
        propNames: new Set(analysis.props.map((p) => p.name)),
    }));

    // ─── Check 10e: invoker commands reach a target that answers them (#140) ──

    warnings.push(...checkCommands(ast, options?.methodsOf));
    if (analysis.actions?.length) checkActionArguments(ast, analysis, warnings, offsetToLineColumn);
    warnings.push(...checkTwoWay(ast, options?.modelsOf));
    warnings.push(...checkRequiredProps(ast, options?.requiredPropsOf));
    warnings.push(...checkRequiredSlots(ast, options?.requiredSlotsOf));
    warnings.push(...checkReservedNames(analysis));
    warnings.push(...checkBubblesUnused(analysis.events, options?.eventHeardAbove));
    warnings.push(...checkAttachments(ast, analysis));
    warnings.push(...checkBindingModifiers(ast));
    warnings.push(...checkOneWayEditedField(ast, analysis.body));
    warnings.push(...checkSinglePipes(ast));

    // ─── Check 10f: a @for … @virtual has the shape it needs (#283) ──

    warnings.push(...checkVirtualFor(ast));

    // ─── Check 11: @prop default type mismatch ──────────────────

    for (const p of analysis.props) {
        if (p.default !== undefined) {
            const mismatch = checkPropDefaultType(p.tsType, p.default);
            if (mismatch) {
                warnings.push({
                    code: 'PDX_PROP_TYPE_MISMATCH',
                    severity: 'warn',
                    message: `@prop '${p.name}' is typed as '${p.tsType}' but default value '${p.default}' looks like ${mismatch}.`,
                    hint: `Change the type to match the default (@prop ${p.name}: ${mismatch.replace(/^an? /, '')} = ${p.default}), or give a '${p.tsType}' default.`,
                });
            }
        }
    }

    // ─── Check 13: Raw ${...} interpolation in template (rule #7) ──
    // `:attr=` is the binding syntax; `${...}` inside attributes or text is a common mistake
    // (it is NOT reactive in the template). Warn so authors switch to {{ }} or :attr binding.
    checkRawInterpolation(ast, warnings);

    // ─── @defer triggers the runtime does not know (#260) ──
    // The runtime fires an unknown trigger at once — the safe failure for a hand-written defer(),
    // the opposite of what `@defer (viewprt)` meant. So it is an error here, at the @defer.
    checkDeferTriggers(ast, warnings);

    // ─── Check 12: @page path validation ────────────────────────

    if (analysis.route.page) {
        // Every path the page answers to — a second path is registered as a route too (#204).
        const pathIssues = [analysis.route.page, ...(analysis.route.aliases ?? [])].flatMap(validateRoutePath);
        for (const issue of pathIssues) {
            warnings.push(issue);
        }
    }

    return warnings;
}

// ─── AST Helpers ──────────────────────────────────────────────────

/**
 * The one known tag that is `tag` with a prefix before it — `<mail-boxes>` for `app-mail-boxes` — or
 * undefined when none is, or two are (#1996). A left-out prefix is more edits away than a misspelling
 * is given, and drew no hint.
 */
function withPrefix(tag: string, known: Iterable<string>): string | undefined {
    let found: string | undefined;
    for (const k of known) {
        if (!k.endsWith(`-${tag}`) || k.length === tag.length + 1) continue;
        if (found) return undefined;
        found = k;
    }
    return found;
}

function checkEmptyLoops(ast: TemplateNode[], warnings: ValidationWarning[]): void {
    for (const node of ast) {
        if (node.type === 'for' && node.body.length === 0) {
            warnings.push({
                code: 'PDX_EMPTY_FOR',
                severity: 'warn',
                message: `Empty @for loop body for '${node.items}'.`,
                hint: `Add content inside the @for block or remove it.`,
                ...(node.loc ? { line: node.loc.line, column: node.loc.column + 1 } : {}),
            });
        }
        // Recurse
        if (node.type === 'if') {
            checkEmptyLoops(node.body, warnings);
            if (node.elseBody) checkEmptyLoops(node.elseBody, warnings);
        }
        if (node.type === 'for') checkEmptyLoops(node.body, warnings);
    }
}

/**
 * Every piece of raw markup in the template, concatenated.
 *
 * The parser keeps elements as text — `HtmlNode.content` — and only the PDX blocks (`@if`, `@for`,
 * `@defer`…) become nodes. So a question about an ELEMENT is asked of this string, and the walk has
 * to enter every kind of block or a `<pdx-form>` inside an `@if` would be invisible.
 */
function htmlOf(nodes: TemplateNode[]): string {
    let out = '';
    const walk = (list: TemplateNode[] | undefined): void => {
        for (const n of list ?? []) {
            if (n.type === 'html') { out += n.content; continue; }
            const branches = n as unknown as Record<string, TemplateNode[] | undefined>;
            for (const key of ['body', 'elseBody', 'loading', 'errorBody', 'placeholder', 'fallback', 'cases']) {
                const branch = branches[key];
                if (Array.isArray(branch)) walk(branch as TemplateNode[]);
            }
        }
    };
    walk(nodes);
    return out;
}

function findInAST(node: TemplateNode, predicate: (n: TemplateNode) => boolean): boolean {
    if (predicate(node)) return true;
    if (node.type === 'if') {
        return node.body.some(n => findInAST(n, predicate)) ||
               (node.elseBody?.some(n => findInAST(n, predicate)) ?? false);
    }
    if (node.type === 'for') return node.body.some(n => findInAST(n, predicate));
    if (node.type === 'await') {
        return node.body.some(n => findInAST(n, predicate)) ||
               (node.loading?.some(n => findInAST(n, predicate)) ?? false) ||
               (node.errorBody?.some(n => findInAST(n, predicate)) ?? false);
    }
    return false;
}

/** Warn if @await is used without @loading — the user probably wants a loading state. */
function checkAwaitWithoutLoading(ast: TemplateNode[], warnings: ValidationWarning[]): void {
    for (const node of ast) {
        if (node.type === 'await' && !node.loading) {
            warnings.push({
                code: 'PDX_AWAIT_NO_LOADING',
                severity: 'info',
                message: `@await without @loading block. Users will see nothing while waiting.`,
                hint: `Add @loading { <skeleton /> } after the @await block to show a placeholder.`,
                ...(node.loc ? { line: node.loc.line, column: node.loc.column + 1 } : {}),
            });
            // Recurse into body
            checkAwaitWithoutLoading(node.body, warnings);
            if (node.errorBody) checkAwaitWithoutLoading(node.errorBody, warnings);
        }
        // Recurse into sub-nodes
        if (node.type === 'if') {
            checkAwaitWithoutLoading(node.body, warnings);
            if (node.elseBody) checkAwaitWithoutLoading(node.elseBody, warnings);
        }
        if (node.type === 'for') checkAwaitWithoutLoading(node.body, warnings);
        if (node.type === 'await' && node.loading) {
            checkAwaitWithoutLoading(node.body, warnings);
            checkAwaitWithoutLoading(node.loading, warnings);
            if (node.errorBody) checkAwaitWithoutLoading(node.errorBody, warnings);
        }
    }
}

/**
 * The names an expression reads: its identifiers, walked on the TypeScript AST. A property name
 * (`currentParams().tag`, `obj?.tag`), an object key (`{ tag: 1 }`) and a string are not references.
 * A regex over the text counts all three, so `currentParams().tag` would "read" a derived named `tag`.
 */
function referencedNames(expr: string): Set<string> {
    const names = new Set<string>();
    const sf = parseTsExpression(expr);
    const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node)) {
            const p = node.parent;
            const isName = (ts.isPropertyAccessExpression(p) && p.name === node)
                || (ts.isPropertyAssignment(p) && p.name === node)
                || (ts.isMethodDeclaration(p) && p.name === node);
            if (!isName) names.add(node.text);
        }
        ts.forEachChild(node, visit);
    };
    visit(sf);
    return names;
}

/**
 * Detect circular $derived dependencies: a → b → a. Only the deriveds ON a cycle are reported, each
 * once, and the message names the cycle. A derived that can merely REACH a cycle is not reported as
 * being on it.
 */
function checkCircularDerived(analysis: ScriptAnalysis, warnings: ValidationWarning[]): void {
    const derivedNames = new Set(analysis.deriveds.map(d => d.name));
    const deps = new Map<string, string[]>();
    for (const d of analysis.deriveds) {
        deps.set(d.name, [...referencedNames(d.expr)].filter(n => derivedNames.has(n) && n !== d.name));
    }
    const state = new Map<string, 'visiting' | 'done'>();
    const path: string[] = [];
    const reported = new Set<string>();
    const visit = (name: string): void => {
        state.set(name, 'visiting');
        path.push(name);
        for (const dep of deps.get(name) ?? []) {
            if (state.get(dep) === 'visiting') {
                const cycle = [...path.slice(path.indexOf(dep)), dep];
                for (const member of cycle.slice(0, -1)) {
                    if (reported.has(member)) continue;
                    reported.add(member);
                    warnings.push({
                        code: 'PDX_CIRCULAR_DERIVED',
                        severity: 'error',
                        message: `Circular dependency detected: $derived '${member}' references itself through other deriveds: ${cycle.join(' → ')}.`,
                        hint: `Break the cycle by using a $signal instead of $derived for one of the variables.`,
                    });
                }
            } else if (!state.has(dep)) {
                visit(dep);
            }
        }
        path.pop();
        state.set(name, 'done');
    };
    for (const d of analysis.deriveds) if (!state.has(d.name)) visit(d.name);
}

/** Check if a @prop default value type-mismatches its declared type. */
function checkPropDefaultType(tsType: string, defaultVal: string): string | null {
    const t = tsType.trim().toLowerCase();
    const v = defaultVal.trim();
    // string type but default is a number literal
    if (t === 'string' && /^\d+(\.\d+)?$/.test(v)) return 'a number';
    // number type but default is a string literal
    if (t === 'number' && /^['"]/.test(v)) return 'a string';
    // boolean type but default is string/number
    if (t === 'boolean' && v !== 'true' && v !== 'false' && v !== 'undefined' && v !== 'null') return `'${v}'`;
    return null;
}

/** Validate @page route path syntax. */
function validateRoutePath(path: string): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];
    if (!path.startsWith('/')) {
        warnings.push({
            code: 'PDX_PAGE_INVALID_PATH',
            severity: 'error',
            message: `@page path '${path}' must start with '/'.`,
            hint: `Change to: @page '/${path}';`,
        });
    }
    // Check param constraints
    const validConstraints = new Set(['string', 'number', 'uuid', 'slug']);
    for (const { name, constraint } of routeParams(path)) {
        if (constraint !== undefined && !validConstraints.has(constraint)) {
            warnings.push({
                code: 'PDX_PAGE_INVALID_CONSTRAINT',
                severity: 'warn',
                message: `Param constraint '${constraint}' on ':${name}' is not a known type.`,
                hint: `Valid constraints: ${[...validConstraints].join(', ')}.`,
            });
        }
        if (constraint === '') {
            warnings.push({
                code: 'PDX_PAGE_EMPTY_CONSTRAINT',
                severity: 'error',
                message: `Empty param constraint on ':${name}()' — did you forget the type?`,
                hint: `Use: :${name}(number) or remove the parentheses.`,
            });
        }
    }
    return warnings;
}

/**
 * The values of bound attributes (`:x`, `::x`, `@x`) in a piece of markup, as [from, to) offsets
 * into it, and an error for each that holds a `${` outside a template literal.
 *
 * A bound value is already an expression: `:label="${x}"` has one meaning, `:label="x"`, and the
 * binding codegen writes it into the module as it is — JavaScript that does not parse, which kills
 * the build in rollup. A `${` inside backticks (`:class="\`btn-${size}\`"`) is a template
 * literal of the expression, and fine.
 */
function checkBoundValues(content: string, loc: SourceLoc | undefined, warnings: ValidationWarning[]): Array<[number, number]> {
    const ranges: Array<[number, number]> = [];
    // Match: a bound attribute with a quoted value. Groups: [1]=name [2]=double-quoted [3]=single-quoted
    const attr = /(?<=[\s<])((?:::|:|@)[\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    while ((m = attr.exec(content)) !== null) {
        const value = m[2] ?? m[3] ?? '';
        const valueStart = m.index + m[0].length - value.length - 1;
        ranges.push([valueStart, valueStart + value.length]);
        let backticks = 0;
        for (let i = 0; i < value.length - 1; i++) {
            if (value[i] === '`') backticks++;
            if (value[i] !== '$' || value[i + 1] !== '{' || backticks % 2 === 1 || value[i - 1] === '\\') continue;
            const close = value.indexOf('}', i);
            const inner = value.slice(i + 2, close < 0 ? undefined : close).trim();
            const pos = loc ? offsetToLineColumn(content, valueStart + i, loc) : undefined;
            warnings.push({
                code: 'PDX_RAW_INTERPOLATION_IN_BINDING',
                severity: 'error',
                message: `'${m[1]}' is bound, so its value is already an expression: '\${${inner}}' in it does not compile.`,
                hint: `Write ${m[1]}="${inner}".`,
                ...(pos ?? {}),
            });
            break;
        }
    }
    return ranges;
}

/**
 * Report every part of a `@defer (…)` trigger the runtime does not read: PDX_DEFER_UNKNOWN_TRIGGER,
 * an error, one per unknown part, at the `@defer`. The walk reaches a `@defer` inside any block.
 */
function checkDeferTriggers(nodes: TemplateNode[], warnings: ValidationWarning[]): void {
    const walk = (list: TemplateNode[] | undefined): void => {
        for (const node of list ?? []) {
            switch (node.type) {
                case 'defer':
                    for (const part of unknownDeferTriggers(node.trigger)) {
                        warnings.push({
                            code: 'PDX_DEFER_UNKNOWN_TRIGGER',
                            severity: 'error',
                            message: `@defer (${node.trigger}): '${part}' is not a trigger. The runtime would load the block at once — the opposite of deferring it.`,
                            hint: `The triggers are ${DEFER_TRIGGERS.join(', ')} and when (<expression>), combined with |; `
                                + 'the triggers after `; prefetch` only load the code. Write immediate to load at once.',
                            ...(node.loc ? { line: node.loc.line, column: node.loc.column } : {}),
                        });
                    }
                    walk(node.body); walk(node.placeholder); walk(node.loading); walk(node.error);
                    break;
                case 'hydrate':
                    for (const part of unknownHydrateTriggers(node.trigger)) {
                        warnings.push({
                            code: 'PDX_HYDRATE_UNKNOWN_TRIGGER',
                            severity: 'error',
                            message: `@hydrate (${node.trigger}): '${part}' is not a trigger. The runtime would take the part over at once — the opposite of putting it off.`,
                            hint: `The triggers are @defer's: ${DEFER_TRIGGERS.join(', ')} and when (<expression>), combined with |. A @hydrate loads nothing, so it has no \`; prefetch\`.`,
                            ...(node.loc ? { line: node.loc.line, column: node.loc.column } : {}),
                        });
                    }
                    walk(node.body);
                    break;
                case 'if': walk(node.body); walk(node.elseBody); break;
                case 'for': walk(node.body); walk(node.emptyBody); break;
                case 'switch': for (const c of node.cases) walk(c.body); walk(node.defaultBody); break;
                case 'require': walk(node.body); walk(node.elseBody); break;
                case 'show': walk(node.body); break;
                case 'portal': walk(node.body); break;
                case 'try': walk(node.body); walk(node.catchBody); break;
                case 'await': walk(node.body); walk(node.loading); walk(node.errorBody); break;
                case 'snippet': walk(node.body); break;
                case 'render': walk(node.fallback); break;
                case 'custom-directive': walk(node.body); break;
            }
        }
    };
    walk(nodes);
}

/**
 * Walk the AST and warn on raw `${...}` interpolation inside HTML node content — either in an
 * attribute value or in text. This is the documented PDX_RAW_INTERPOLATION diagnostic (rule #7):
 * `${}` is not reactive in templates; use {{ expr }} for text or `:attr="expr"` for attributes.
 */
function checkRawInterpolation(nodes: TemplateNode[], warnings: ValidationWarning[]): void {
    const walk = (list: TemplateNode[]): void => {
        for (const node of list) {
            // An @raw block is text as written: a `${` in it is shown, not interpolated.
            // A reference HTML does not know, in any markup (an @raw block decodes its text too).
            if (node.type === 'html') {
                const { content, loc } = node;
                checkUnknownEntities(content, (offset) => (loc ? offsetToLineColumn(content, offset, loc) : undefined), warnings);
            }
            if (node.type === 'html' && !node.raw) {
                const bound = checkBoundValues(node.content, node.loc, warnings);
                // Match ${ ... } occurrences (template-literal interpolation leaking into markup).
                // Negative lookbehind for `\` — an author's `\${` is escaped on purpose.
                const re = /(?<!\\)\$\{[^}]*\}/g;
                let m: RegExpExecArray | null;
                while ((m = re.exec(node.content)) !== null) {
                    // Inside a bound value it is an expression's business: checkBoundValues judged it.
                    const at = m.index;
                    if (bound.some(([from, to]) => at >= from && at < to)) continue;
                    const snippet = m[0];
                    // Resolve source position: node.loc points at the html node's start; add the
                    // newlines/columns consumed up to the match offset inside node.content.
                    const pos = node.loc ? offsetToLineColumn(node.content, m.index, node.loc) : undefined;
                    warnings.push({
                        code: 'PDX_RAW_INTERPOLATION',
                        severity: 'warn',
                        message: `Raw '${snippet}' in template is not reactive. Use {{ ... }} for text, or :attr="..." for attributes.`,
                        hint: `Replace '${snippet}' with {{ ${snippet.slice(2, -1).trim()} }} (text) or bind via :attr="${snippet.slice(2, -1).trim()}".`,
                        ...(pos ?? {}),
                    });
                }
            }
            // Recurse into block-directive bodies that carry HTML children.
            switch (node.type) {
                case 'if': walk(node.body); if (node.elseBody) walk(node.elseBody); break;
                case 'for': walk(node.body); if (node.emptyBody) walk(node.emptyBody); break;
                case 'switch': for (const c of node.cases) walk(c.body); if (node.defaultBody) walk(node.defaultBody); break;
                case 'require': walk(node.body); if (node.elseBody) walk(node.elseBody); break;
                case 'show': walk(node.body); break;
                case 'portal': walk(node.body); break;
                case 'hydrate': walk(node.body); break;
                case 'defer': walk(node.body); if (node.placeholder) walk(node.placeholder); if (node.loading) walk(node.loading); if (node.error) walk(node.error); break;
                case 'try': walk(node.body); walk(node.catchBody); break;
                case 'await': walk(node.body); if (node.loading) walk(node.loading); if (node.errorBody) walk(node.errorBody); break;
                case 'render': if (node.fallback) walk(node.fallback); break;
                case 'snippet': walk(node.body); break;
                case 'custom-directive': walk(node.body); break;
            }
        }
    };
    walk(nodes);
}

// ─── Template Identifier Extraction ────────────────────────────────

/**
 * Walk the template AST and collect all bare identifiers from expressions.
 * Excludes: loop variables, arrow params, globals, JS keywords, string contents.
 *
 * `declared` are the names the component's script declares. A GLOBAL is a name the template may
 * use WITHOUT the component declaring it; one the component does declare is the component's and
 * shadows it. The validators are in GLOBALS, so a variable named `email`, `url` or `min` read in
 * its own template would count as unused and never be checked for reactivity.
 */
export function collectTemplateIdentifiers(ast: TemplateNode[], declared: ReadonlySet<string> = new Set()): Set<string> {
    const ids = new Set<string>();
    const loopVars = new Set<string>();
    walkNodes(ast, ids, loopVars);
    for (const lv of loopVars) ids.delete(lv);
    for (const g of GLOBALS) if (!declared.has(g)) ids.delete(g);
    return ids;
}

function walkNodes(
    nodes: TemplateNode[],
    ids: Set<string>,
    loopVars: Set<string>
): void {
    for (const node of nodes) {
        switch (node.type) {
            case 'interpolation':
                extractIdentifiers(node.expr, ids);
                for (const p of node.pipes) extractIdentifiers(p, ids);
                break;
            case 'if':
                extractIdentifiers(node.condition, ids);
                walkNodes(node.body, ids, loopVars);
                if (node.elseBody) walkNodes(node.elseBody, ids, loopVars);
                break;
            case 'for':
                extractIdentifiers(node.items, ids);
                // Each name of a destructuring pattern, not the pattern's text as one name (#201).
                for (const n of bindingNames(node.item)) loopVars.add(n);
                // The index of `@for (items as item, i; …)` is the loop's too, and `@empty` is
                // template like the body.
                if (node.index) loopVars.add(node.index);
                // The key reads names too: `track $index` compiled to `ctx.$index()` (#1996).
                extractIdentifiers(node.track, ids);
                walkNodes(node.body, ids, loopVars);
                if (node.emptyBody) walkNodes(node.emptyBody, ids, loopVars);
                break;
            case 'let':
                // `@let total = a + b;` reads `a` and `b`, and names `total` for the template.
                extractIdentifiers(node.expr, ids);
                loopVars.add(node.name);
                break;
            case 'custom-directive':
                extractIdentifiers(node.expr, ids);
                walkNodes(node.body, ids, loopVars);
                break;
            case 'switch':
                extractIdentifiers(node.expr, ids);
                for (const c of node.cases) walkNodes(c.body, ids, loopVars);
                if (node.defaultBody) walkNodes(node.defaultBody, ids, loopVars);
                break;
            case 'require':
                walkNodes(node.body, ids, loopVars);
                if (node.elseBody) walkNodes(node.elseBody, ids, loopVars);
                break;
            case 'show':
                extractIdentifiers(node.condition, ids);
                walkNodes(node.body, ids, loopVars);
                break;
            case 'portal':
                walkNodes(node.body, ids, loopVars);
                break;
            case 'hydrate':
                // `when ( … )` reads the script's names, as `@defer`'s does.
                for (const e of parseDeferTriggers(node.trigger).render.when) extractIdentifiers(e, ids);
                walkNodes(node.body, ids, loopVars);
                break;
            case 'defer': {
                // `when ( … )` reads the script's names, in either phase (#281).
                const triggers = parseDeferTriggers(node.trigger);
                for (const e of [...triggers.render.when, ...(triggers.prefetch?.when ?? [])]) extractIdentifiers(e, ids);
                walkNodes(node.body, ids, loopVars);
                if (node.placeholder) walkNodes(node.placeholder, ids, loopVars);
                if (node.loading) walkNodes(node.loading, ids, loopVars);
                if (node.error) {
                    // `@error (err, retry)`: the branch's names, `err` and `retry` by default (#281).
                    loopVars.add(node.errorVar || 'err');
                    loopVars.add(node.retryVar ?? 'retry');
                    walkNodes(node.error, ids, loopVars);
                }
                break;
            }
            case 'await':
                extractIdentifiers(node.condition, ids);
                // `@await (x as name)`: the result's name is the block's, like a @for item.
                if (node.as) loopVars.add(node.as);
                walkNodes(node.body, ids, loopVars);
                if (node.loading) walkNodes(node.loading, ids, loopVars);
                if (node.errorBody) {
                    if (node.errorVar) loopVars.add(node.errorVar);
                    loopVars.add(node.retryVar ?? 'retry');
                    walkNodes(node.errorBody, ids, loopVars);
                }
                break;
            case 'try':
                // Without this, every read inside @try { … } @catch { … } goes uncounted, and a
                // signal used only there is reported "declared but not used".
                walkNodes(node.body, ids, loopVars);
                loopVars.add(node.errorVar);
                loopVars.add(node.retryVar);
                walkNodes(node.catchBody, ids, loopVars);
                break;
            case 'html':
                extractHtmlBindingIds(node.content, ids);
                break;
            case 'render':
                // `@render row(it, i)` (#489): the arguments read the template's names; the name is
                // the snippet's, not a variable of the script.
                for (const a of node.args) extractIdentifiers(a, ids);
                if (node.fallback) walkNodes(node.fallback, ids, loopVars);
                break;
            case 'snippet':
                // A snippet's parameters are the values the child passes: seen, then removed, as a
                // loop variable is. What else it reads is the page's (#489).
                for (const p of node.params) loopVars.add(p);
                walkNodes(node.body, ids, loopVars);
                break;
        }
    }
}

/** `outerLocals`: the names an enclosing expression binds, for a template literal's `${…}`. */
function extractIdentifiers(expr: string, ids: Set<string>, outerLocals?: Set<string>): void {
    let pos = 0;
    const localVars = new Set<string>(outerLocals);

    while (pos < expr.length) {
        const ch = expr[pos];

        // A template literal's substitutions are reads like the expression around them (#371): a
        // signal read only in `${…}` was reported unused.
        if (ch === '`') {
            pos = templateLiteralIdentifiers(expr, pos, ids, localVars);
            continue;
        }

        // Skip strings, comments using shared tokenizer
        const skip = skipNonCode(expr, pos);
        if (skip !== null) { pos = skip; continue; }

        if (ch === '(' && expr.includes('=>', pos)) {
            const closeIdx = findClosing(expr, pos);
            if (closeIdx > pos && expr.slice(closeIdx + 1).trimStart().startsWith('=>')) {
                const params = expr.slice(pos + 1, closeIdx);
                for (const p of params.split(',')) {
                    const name = p.trim().replace(/[=:].*/, '').replace(/[{}[\]]/g, '').trim();
                    if (name && /^[a-zA-Z_$][\w$]*$/.test(name)) localVars.add(name);
                }
            }
        }

        if (/[a-zA-Z_$]/.test(ch)) {
            const start = pos;
            while (pos < expr.length && /[\w$]/.test(expr[pos])) pos++;
            const id = expr.slice(start, pos);

            const prevChar = start > 0 ? expr[start - 1] : '';
            const before = expr.slice(0, start).trimEnd().slice(-1);
            const after = expr.slice(pos).trimStart();
            // `e => …`: the parameter of an arrow function with no parentheses is the expression's
            // own name, like the parenthesised ones above.
            if (after.startsWith('=>')) { localVars.add(id); continue; }
            // `x as Resource<User[]>`: a type assertion names a type, not a value (#145 —
            // `@await ((x as T) as list)` is the spec's form). The module's types are erased.
            if (isAssertionOperator(expr, id, start, pos)) {
                pos = skipAssertedType(expr, pos);
                continue;
            }
            // `{ key: value }`: a key is not a read. A ternary's `a ? b : c` is — its `b` follows `?`.
            if ((before === '{' || before === ',') && after.startsWith(':') && !after.startsWith('::')) continue;
            // GLOBALS are not dropped here: `collectTemplateIdentifiers` drops the ones the
            // component does not declare, and only it knows which those are.
            if (prevChar !== '.' && !localVars.has(id)) {
                ids.add(id);
            }
            continue;
        }

        pos++;
    }
}

/** The identifiers each `${…}` of the template literal opening at `start` reads; the index past it. */
function templateLiteralIdentifiers(expr: string, start: number, ids: Set<string>, locals: Set<string>): number {
    let i = start + 1;
    while (i < expr.length) {
        const c = expr[i];
        if (c === '\\') { i += 2; continue; }
        if (c === '`') return i + 1;
        if (c === '$' && expr[i + 1] === '{') {
            const close = findClosing(expr, i + 1);
            if (close === -1) return expr.length;
            extractIdentifiers(expr.slice(i + 2, close), ids, locals);
            i = close + 1;
            continue;
        }
        i++;
    }
    return expr.length;
}

/** A block handler has lexical scopes. Use the same bindings as the write rewriter. */
function handlerIdentifiers(expr: string, ids: Set<string>): void {
    const tree = parseTs(expr);
    const scopes = [new Set(collectBlockBindings(tree.statements))];
    function visit(node: ts.Node): void {
        const bound = scopeBindings(node);
        if (bound) scopes.push(new Set(bound));
        if (ts.isIdentifier(node) && !scopes.some(scope => scope.has(node.text))) {
            const p = node.parent;
            if (!(ts.isPropertyAccessExpression(p) && p.name === node) &&
                !isLiteralKey(node) &&
                !(ts.isBindingElement(p) && p.propertyName === node) && !ts.isTypeNode(p)) ids.add(node.text);
        }
        ts.forEachChild(node, visit);
        if (bound) scopes.pop();
    }
    visit(tree);
}

function extractHtmlBindingIds(html: string, ids: Set<string>): void {
    // Match: a binding attribute `:name="expr"` / `@name='expr'` — the name may carry `-` and `.`
    // (`:active-key`, `@click.prevent`). Groups: [1]=double-quoted expr [2]=single-quoted expr.
    // Without the `-`, every read in a hyphenated binding would be invisible.
    // After whitespace: `xmlns:xlink="http://…"` and `xlink:href="#x"` are namespaced attributes,
    // not bindings, and their values are not expressions.
    const bindingRegex = /(?<=\s)(?:::|[:@])[\w.-]*=(?:"([^"]*?)"|'([^']*?)')/g;
    // Only inside a real opening tag. Code shown on a page is escaped — `&lt;pdx-x :items="items"&gt;`
    // is text — and its `:items="items"` binds nothing.
    // Each `<tag …>` with its quoted values, which may hold `>` (`e => …`). Scanned, not matched (#70).
    for (const tag of openingTagTexts(html)) {
        let match;
        while ((match = bindingRegex.exec(tag)) !== null) {
            const expr = match[1] ?? match[2];
            // Object methods and inline callbacks have keys and parameters of their own.
            if (match[0][0] === '@' && /[{}]|=>|\b(?:for|const|let|var|catch|function)\b/.test(expr)) handlerIdentifiers(expr, ids);
            else if (expr) extractIdentifiers(expr, ids);
        }
    }
}

// findCloseParen and skipString removed — using findClosing/skipNonCode from tokenizer.ts

const GLOBALS = new Set([
    'true', 'false', 'null', 'undefined', 'NaN', 'Infinity',
    'if', 'else', 'for', 'while', 'return', 'const', 'let', 'var', 'function',
    'new', 'typeof', 'instanceof', 'void', 'delete', 'in', 'of', 'this',
    'Math', 'Date', 'JSON', 'console', 'window', 'document', 'globalThis',
    'Array', 'Object', 'String', 'Number', 'Boolean', 'Map', 'Set', 'WeakMap', 'WeakSet',
    'Promise', 'Error', 'RegExp', 'Symbol', 'BigInt',
    'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent',
    'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'fetch',
    'signal', 'computed', 'effect', 'batch', 'ref', 'html', 'component',
    'when', 'each', 'match', 'pipe', 'show', 'portal', 'defer', 'dynamic',
    'resource', 'mutation', 'linkedSignal', 'createForm',
    'required', 'minLength', 'maxLength', 'email', 'pattern', 'url', 'min', 'max',
    '$t', '$n', '$d', '$r',
    'ctx',
]);
