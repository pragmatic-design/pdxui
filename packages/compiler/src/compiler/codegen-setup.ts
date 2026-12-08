// Setup Body Generator — builds the setup() function body for new-mode SFC compilation.
// Extracted from codegen.ts for single-responsibility: this module handles
// prop accessors, signal/store/fetch/form declarations, derived, effects, lifecycle,
// head management, CSS scoping, and auto-return.

import type { SFCDescriptor } from '../parser/sfc';
import type { ScriptAnalysis } from './script-analyzer';
import { extractCSSBindings, hash, styleBlocks, generateShadowStyles } from './codegen-styles';
import { escapeForReactiveTemplate } from './codegen-shared';
import { generateSignalDeclarations, generateDerivedDeclarations, generateAutoReturn, rewriteInitialiser } from './signal-rewrite';
import { rewriteAst, parsesCleanly, type WarningSink } from './signal-rewrite-ast';
import { emitWatchSource } from './watch-source';
import { lateSignals, lateSignalOffsets, insertLateSignalMarkers, replaceLateSignalMarkers, dependencyOrder } from './setup-signal-placement';
import { originMark } from './sourcemap';
import { maskNonCode, maskComments } from './tokenizer';
import { arrowOf, jsQuote, jsString } from './js-literal';
import { formRuleNames, CORE_FORM_RULES } from './form-rules';
import { splitUnion } from './model-options';
import { mayHoldFunction } from './script-analyzer-helpers';
import { escapeForRegExp } from './regexp-escape';
import { coreUntrackedName } from './core-import-names';

// ─── Public API ────────────────────────────────────────────────────

/**
 * Core's `prop`, imported by name like every runtime name a compiled module uses. Not aliased: the
 * site's playground runs a module by turning its core import into a destructuring, where `as` is not
 * valid.
 */
export const PROP_BUILDER = 'prop';

/**
 * Build the props: { ... } object string from PropInfo array: each entry a descriptor (#300), with its
 * runtime type always written, so the coercion is the one the analyser chose and never an inference.
 * The caller imports `prop` (see codegen-new) when there is any.
 */
export function buildPropsObject(props: { name: string; publicName?: string; tsType?: string; runtimeType: string; default?: string; required?: true; form?: true }[]): string {
    if (props.length === 0) return '{}';
    const entries = props.map(p => {
        const type = `{ type: ${p.runtimeType} }`;
        // A literal default whose kind IS the runtime type leaves the type out (#1207): core's `prop`
        // infers it from that default, the same type, decided here. Any other default keeps it written.
        const typeArg = p.default !== undefined && literalType(p.default) === p.runtimeType ? '' : `, ${type}`;
        // Core reports a required prop the host did not set, in development (#123, #130).
        const spec = p.required ? `${PROP_BUILDER}.required(${type})`
            : p.default !== undefined ? `${PROP_BUILDER}(${defaultEntry(p.runtimeType, p.default)}${typeArg})`
            // Absent, a prop whose type says `null` holds null, not its kind's empty value (#960):
            // `'top' | 'bottom' | null` is a String now, and '' is not a value its type allows.
            : p.runtimeType !== 'Object' && p.tsType !== undefined && splitUnion(p.tsType).includes('null')
                ? `${PROP_BUILDER}(null, ${type})`
                : `${PROP_BUILDER}.optional(${type})`;
        // A model `{ form }` (#135) carries core's form wiring, as `model(d, { form: true })` does: the
        // caller imports `wireFormModel` (see codegen-new), and an app without one does not carry it.
        // The descriptor declares the public name (#1239): `for`, which a key may be.
        return `    ${p.publicName ?? p.name}: ${p.form ? `{ ...${spec}, form: wireFormModel }` : spec}`;
    });
    return `{\n${entries.join(',\n')}\n  }`;
}

/**
 * The runtime type core's `prop` infers from a default written as a literal (`inferType` in
 * component-descriptor.ts): a quoted string is String, a number is Number, `true`/`false` is Boolean.
 * Null for any other default — a name, an expression, a template literal, an array — whose inference
 * the compiler does not take for granted.
 */
function literalType(value: string): 'String' | 'Number' | 'Boolean' | null {
    const v = value.trim();
    // Match: a whole single- or double-quoted string with no unescaped quote of its kind inside.
    if (/^'(?:[^'\\\n]|\\.)*'$/.test(v) || /^"(?:[^"\\\n]|\\.)*"$/.test(v)) return 'String';
    // Match: a decimal number, signed or not: `0`, `-1`, `2.5`, `1e3`. The fraction is optional as a
    // whole, `(?:\.\d*)?`, so there is one way to read the digits: no backtracking over them.
    if (/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)) return 'Number';
    if (v === 'true' || v === 'false') return 'Boolean';
    return null;
}

/**
 * A prop's default as the descriptor holds it. An array or object literal for an Array or Object
 * prop is a factory, `() => ([])`, which core calls once per instance (resolveDefault): written as it
 * is, it was one literal every instance shared (#677). Any other default, a name included, is as
 * written: a name is the author's own value, and a factory would change what it means.
 */
function defaultEntry(runtimeType: string, value: string): string {
    const literal = /^[[{]/.test(value.trim());
    return (runtimeType === 'Array' || runtimeType === 'Object') && literal ? `() => (${value})` : value;
}

/** The script code setup() runs: the body, the effects, the lifecycle hooks, the watches, the reactive fetch URLs. */
function setupSourceText(analysis: ScriptAnalysis): string {
    // One piece a line: a piece that ends in a `//` comment does not swallow the next when comments
    // are blanked (propAccessors).
    return [analysis.body, ...analysis.effects,
        ...analysis.lifecycle.onMount, ...analysis.lifecycle.onDestroy,
        ...analysis.watches.map(w => `${w.source}\n${w.callback}\n${w.options ?? ''}`),
        ...analysis.fetches.filter(f => f.hasReactiveParams).map(f => f.url)].join('\n');
}

/**
 * What a setup body is compiled for, which decides what `$effect`, `onMount` and `onDestroy` become:
 * - `component` — a component's setup: `ctx.track()`, and core's hooks on the component's scope;
 * - `module` — a script-only `.pdx.ts`: `effect()`, `onMount` called at once, no `onDestroy`;
 * - `store` — a `@store`'s factory (#1458): `effect()`, owned by the store, and the hooks of the
 *   `StoreLifecycle` the factory is given, `__store.onMount()` / `__store.onDestroy()`.
 */
export type SetupTarget = 'component' | 'module' | 'store';

/**
 * Build all parts of the setup() function body for new mode.
 * @param target - What the body is compiled for (SetupTarget)
 */
export function buildSetupBody(
    analysis: ScriptAnalysis,
    filename: string,
    descriptor?: SFCDescriptor,
    production = false,
    target: SetupTarget = 'component',
    /** Codegen diagnostics sink — CompileContext.warnings. Omitted by direct callers in tests. */
    sink?: WarningSink,
    /** In a build, the names the code outside the setup reads off the context: the return keeps only these (#1289). */
    returnOnly?: ReadonlySet<string>,
): string {
    const propNames = new Set(analysis.props.map(p => p.name));
    // The $signals an initialiser may read (#682): a model is read through ctx like a prop.
    const initSignalNames = new Set(analysis.signals.map(s => s.name));
    const parts: string[] = [];

    // i18n initialization (before props — runs once in app root)
    if (analysis.i18n) {
        const cfg = analysis.i18n;
        const localesStr = cfg.locales.map(l => jsString(l)).join(', ');
        const opts: string[] = [`locales: [${localesStr}]`, `default: ${jsString(cfg.default)}`];
        if (cfg.detect !== undefined) opts.push(`detect: ${cfg.detect}`);
        if (cfg.persist !== undefined) {
            opts.push(`persist: ${typeof cfg.persist === 'string' ? jsString(cfg.persist) : cfg.persist}`);
        }
        // The named formats (#1655), the block's object literals as the author wrote them.
        if (cfg.numberFormats) opts.push(`numberFormats: ${cfg.numberFormats}`);
        if (cfg.dateFormats) opts.push(`dateFormats: ${cfg.dateFormats}`);
        parts.push(`    initI18n({ ${opts.join(', ')} });`);
        parts.push(`    const __i18nLoader = createI18nLoader({ mode: 'static', basePath: ${jsQuote(cfg.translationsPath)} });`);
    }

    // Prop accessors — only generate if prop is actually referenced in body/lifecycle/effects/watches.
    // The watches count too: a prop read only in a `$watch` is rewritten to a call of the
    // accessor, and without the accessor declared, setup throws.
    // A reactive `@fetch` URL counts as well: `${userId}` is rewritten to a call of the accessor (#101).
    const bodyText = setupSourceText(analysis);
    // A `@model` (#124) is a signal of the script, as a `$signal` is: reads are calls and an
    // assignment is `.set()`, on the context's model signal, whose writes dispatch `<name>-change`.
    for (const p of analysis.props) if (p.model) parts.push(`    const __${p.name} = ctx.${p.name};`);
    // The accessors of the other props are decided once the setup is written (below, before the join):
    // a rune's code reads a prop too — `@state invalid = !!error;`, a dynamic `@title`, an `@expose` —
    // and an accessor left out made the mount throw `ReferenceError` (#980).
    const accessorsAt = parts.length;
    parts.push(PROP_ACCESSORS_SLOT);

    // @inject — declarative context consumer (walks up DOM tree). BEFORE the body, with the props: the
    // body reads what it injects, and emitted after it a top-level read would be in the name's TDZ.
    // The lookup needs nothing the body declares — an imported token and the host element (#496). A
    // fallback is the third argument, as written: read before the body, it is a literal or an import,
    // since a name the script declares would still be in its temporal dead zone.
    for (const inj of analysis.injects) {
        const fallback = inj.fallback !== undefined ? `, ${inj.fallback}` : '';
        parts.push(`    const ${inj.name} = inject(${inj.token}, ctx.el${fallback});`);
    }

    // TDZ-safe ordering. Signals normally emit BEFORE the body, but a signal may
    // depend on a body-local const (`const base = 10; let c = $signal(base)`).
    // Such signals must wait for that declaration. Conversely a derived used in the body
    // must emit BEFORE the body. We compute body-local declared names and partition.
    const bodyLocalNames = collectBodyLocalNames(analysis.body);
    // `@host el;` (#750): the component's own element, a constant from the first line of setup — the
    // host exists before setup runs. It is returned to the template with the script's other names.
    if (analysis.hostName) parts.push(`    const ${analysis.hostName} = ctx.el;`);
    // @event name: T → `name(detail)` dispatches it from the host; it stays there unless declared
    // `@event(bubbles)` (#138). Declared before everything else, so the body can call it at setup
    // time. An author who declares the name themselves keeps their own function.
    // A quoted name (`@event 'open-change'`, #749) dispatches that name from its camelCase emitter.
    const emitters = analysis.events
        .map(e => ({ ...e, fn: e.emitter ?? e.name }))
        .filter(e => !bodyLocalNames.has(e.fn));
    // `@event(cancelable)` (#1035) passes `cancelable: true`, and the emitter returns what the dispatch
    // returns: false when a listener refused it, as `ctx.emit` answers in a TypeScript component.
    for (const e of emitters) {
        const opts = [e.bubbles ? 'bubbles: true' : '', e.cancelable ? 'cancelable: true' : ''].filter(Boolean);
        parts.push(`    const ${e.fn} = (detail) => ctx.emit(${jsQuote(e.name)}, detail${opts.length > 0 ? `, { ${opts.join(', ')} }` : ''});`);
    }

    // Late signals and stores: those reading a body-local, and those reading a late one, signal or
    // store alike (#1051: a store was always declared before the body, in the TDZ of a `const` above
    // it). They are declared inside the body, after the statement that declares what they read.
    const late = lateSignals([...analysis.signals, ...analysis.stores], bodyLocalNames);
    const signalsBeforeBody = analysis.signals.filter(s => !late.has(s.name));
    const signalsAfterBody = analysis.signals.filter(s => late.has(s.name));
    const storesAfterBody = analysis.stores.filter(s => late.has(s.name));
    // Where each line of the body was written: marked before anything moves or rewrites
    // it, so the mark travels with the line.
    const originBody = analysis.bodyOrigins && analysis.bodyOrigins.length === analysis.body.split('\n').length
        ? markEach(analysis.body, analysis.bodyOrigins, true)
        : analysis.body;
    const declareSignal = (sig: (typeof analysis.signals)[number]) =>
        markFirst(generateSignalDeclarations([sig], filename, propNames, production, initSignalNames), sig.origin);
    const declareDerived = (d: (typeof analysis.deriveds)[number]) =>
        markFirst(generateDerivedDeclarations([d], signalNames, allCallableInDerived, filename, production, sink, functionNames), d.origin);

    // Signal declarations with debug names (independent ones — emit before body)
    if (signalsBeforeBody.length > 0) {
        parts.push(signalsBeforeBody.map(declareSignal).join('\n'));
    }

    // Store declarations ($store → store()) — rewrite prop references with .peek()
    // (string/object-key-aware so keys and string contents aren't touched).
    const declareStore = (s: (typeof analysis.stores)[number]): string => {
        const storeExpr = rewriteInitialiser(s.initialExpr, propNames, initSignalNames, filename);
        // The keyword as written: `let state = $store(…)` emitted as `const` threw on `state = …` (#202).
        return markFirst(`    ${s.keyword ?? 'const'} ${s.name} = store(${storeExpr});`, s.origin);
    };
    for (const s of analysis.stores) if (!late.has(s.name)) parts.push(declareStore(s));

    // @params — typed route params with coercion: the outlet's routeParams signal, and one computed
    // per param under the param's own name, like a $derived, so the script reads `id` (as `id()`)
    // and the auto-return hands it to the template. Declared before the deriveds and the body that
    // read them (#185).
    if (analysis.route.params && analysis.route.params.length > 0) {
        // The outlet provides them under the router's `RouteParams` token (#495), imported in
        // codegen-new; outside an outlet the fallback makes them empty rather than a throw.
        parts.push(`    const __routeParams = inject(RouteParams, ctx.el, null) ?? (() => ({}));`);
        for (const p of analysis.route.params) {
            const coerce = p.type === 'number' ? `Number(__routeParams()?.${p.name} ?? 0)`
                : p.type === 'boolean' ? `__routeParams()?.${p.name} === 'true'`
                : `__routeParams()?.${p.name} ?? ''`;
            parts.push(`    const ${p.name} = computed(() => ${coerce});`);
        }
    }

    // @search — `searchParams`, a computed of the typed query. Declared here, before the deriveds and
    // the body, like @params: the analyzer exports it as a derived, so both read `searchParams.page`
    // as `searchParams().page` (#204).
    if (analysis.route.searchParams && analysis.route.searchParams.length > 0) {
        // Simple form vs validation form
        const hasValidation = analysis.route.searchParams.some(p => p.type === 'number' && !p.optional);
        if (hasValidation) {
            // Complex form with per-field validation
            const fieldLines = analysis.route.searchParams.map(p => {
                if (p.type === 'number') {
                    const def = p.default ?? '0';
                    return `        const __v_${p.name} = Number(__sp.get(${jsQuote(p.name)}) ?? ${def});\n` +
                           `        if (isNaN(__v_${p.name})) console.warn('[pdx] Invalid search param: ${p.name} must be a number');`;
                }
                return null;
            }).filter(Boolean);
            const returnFields = analysis.route.searchParams.map(p => {
                if (p.type === 'number') return `${p.name}: isNaN(__v_${p.name}) ? ${p.default ?? '0'} : __v_${p.name}`;
                if (p.type === 'boolean') return `${p.name}: __sp.get(${jsQuote(p.name)}) === 'true'`;
                const def = p.default ? ` ?? ${jsString(p.default)}` : p.optional ? '' : " ?? ''";
                return `${p.name}: __sp.get(${jsQuote(p.name)})${def}`;
            });
            parts.push(`    const searchParams = computed(() => {\n      const __sp = new URLSearchParams(currentSearch());\n${fieldLines.join('\n')}\n      return { ${returnFields.join(', ')} };\n    });`);
        } else {
            // Simple form: no validation
            const returnFields = analysis.route.searchParams.map(p => {
                if (p.type === 'number') return `${p.name}: Number(__sp.get(${jsQuote(p.name)}) ?? ${p.default ?? '0'})`;
                if (p.type === 'boolean') return `${p.name}: __sp.get(${jsQuote(p.name)}) === 'true'`;
                const def = p.default ? ` ?? ${jsString(p.default)}` : p.optional ? '' : " ?? ''";
                return `${p.name}: __sp.get(${jsQuote(p.name)})${def}`;
            });
            parts.push(`    const searchParams = computed(() => {\n      const __sp = new URLSearchParams(currentSearch());\n      return { ${returnFields.join(', ')} };\n    });`);
        }
    }

    // Callable names: props + derived + route params — need () appended in body/effect/lifecycle
    const signalNames = new Set(analysis.signals.map(s => s.name));
    for (const p of analysis.props) if (p.model) signalNames.add(p.name);
    const callableNames = new Set<string>();
    for (const p of analysis.props) if (!p.model) callableNames.add(p.name);
    // A typed snippet is the signal core keeps on the context, read as a prop is (#1291).
    for (const s of typedSlots(analysis)) callableNames.add(s);
    for (const d of analysis.deriveds) callableNames.add(d.name);
    // @params: typed route params are generated as computed() → need () reads
    if (analysis.route.params) {
        for (const rp of analysis.route.params) callableNames.add(rp.name);
    }
    // @search: searchParams is a computed too (#204)
    if (analysis.route.searchParams && analysis.route.searchParams.length > 0) callableNames.add('searchParams');
    // The names that hold a function — a typed @slot, a @prop typed as a function or as a union with a
    // function in it — are read, then called, where the script calls them (#1451, #1695). Any other
    // callable called is left as written.
    const functionNames = new Set<string>([
        ...typedSlots(analysis),
        ...analysis.props.filter((p) => !p.model && (p.runtimeType === 'Function' || mayHoldFunction(p.tsType))).map((p) => p.name),
    ]);
    // @state name; (#1436): an assignment to its binding sets the state, `ctx.state('name', !!(on))` —
    // binding → state, `atTop` → `at-top` (#1441).
    const setStateNames = new Map(analysis.states.flatMap(s => s.binding !== undefined ? [[s.binding, s.name] as const] : []));
    // The local name of core's `untracked`, when the script imports it (`untracked as u` too):
    // `untracked(() => x)` is `x.peek()` (#1287).
    const untrackedName = coreUntrackedName(analysis.coreImportNames);

    // Helper: rewrite signals (__name / .set) and callables (name()) in one AST pass. Declared
    // before the first statement that uses it: the sets above are consts, and a call ahead of them
    // would be in their temporal dead zone.
    function rewriteAll(code: string): string {
        return rewriteAst(code, signalNames, callableNames, filename, undefined, sink, false, setStateNames, untrackedName, functionNames);
    }

    // @fetch declarations → resource() calls with HttpClient
    // (BEFORE derived — derived may reference fetch results)
    if (analysis.fetches.length > 0) {
        parts.push(`    const __httpClient = getDefaultClient();`);
        for (const f of analysis.fetches) {
            // Escape the URL so a backtick in it cannot close the generated literal and turn the
            // rest into an executed expression. Static URLs go through jsString, which
            // cannot be escaped out of. Reactive URLs must keep their `${...}` interpolations —
            // that is the feature — so they get the sibling escape that leaves `${` alone, and
            // then the setup's own rewrite: `${page}` reads the signal (`${__page()}`) and `${userId}`
            // the prop (`${userId()}`), inside the getter resource() tracks (#101).
            const safeUrl = escapeForReactiveTemplate(f.url);
            const cacheKey = f.hasReactiveParams
                ? `() => ${rewriteAll(`\`${f.method}:${safeUrl}\``)}`
                : jsString(`${f.method}:${f.url}`);
            const fetchUrl = f.hasReactiveParams ? rewriteAll(`\`${safeUrl}\``) : jsString(f.url);
            // The request's signal reaches the client, so a superseded or disposed request stops on
            // the network (beta spec, E2). `__signal`: the module imports core's `signal` by name.
            // The transport's retry is off: the source's `retry` is the only one (E6), or a `retry: 2`
            // over the client's own three made twelve requests.
            const fetcher = `({ signal: __signal }) => __httpClient.get(${fetchUrl}, { signal: __signal, retry: false })`;
            // Every @fetch is tagged with its own cache key (#282): an array given to `invalidate`
            // matches tags, so `invalidate: ['GET:/api/users']` reaches the fetch whose key it is.
            // `k` is the key the resource resolved at that write — the current one for a reactive URL,
            // the author's for a custom `key` option.
            if (f.options) {
                // Rewritten like any script expression: `enabled: () => ready` reads the signal
                // (`__ready()`), not a name the module does not have (#203). In parentheses so the
                // block parses as an object, not as statements. Evaluated ONCE into a constant, so the
                // author's own `tags` are spread after the key without being rewritten into the
                // function that runs at each write.
                const rewritten = rewriteAll(`(${f.options})`);
                const object = rewritten.startsWith('(') && rewritten.endsWith(')') ? rewritten.slice(1, -1) : f.options;
                const opts = `__${f.name}_opts`;
                parts.push(`    const ${opts} = ${object.trim()};`);
                parts.push(`    const ${f.name} = resource(${fetcher}, { key: ${cacheKey}, ...${opts}, tags: (k) => [k, ...(Array.isArray(${opts}.tags) ? ${opts}.tags : [])] });`);
            } else {
                parts.push(`    const ${f.name} = resource(${fetcher}, { key: ${cacheKey}, tags: (k) => [k] });`);
            }
        }
    }

    // @form declarations → createForm() calls with field configs
    // (BEFORE derived — derived may reference form state)
    //
    // A form whose schema, `validate`, `source`, `parent` or a rule of the script's own reads a
    // `const`/`let` the script declares cannot go before the body: it would read it in its temporal dead
    // zone. Such a form is late, declared right after the statement that declares what it reads (#203).
    const tdzLocals = collectBodyLocalTdzNames(analysis.body);
    const lateForms: { name: string; initialExpr: string; declare: () => string }[] = [];
    const placeForm = (f: (typeof analysis.forms)[number], decl: string): void => {
        const reads = [f.schemaExpr, f.validate, f.source, f.parent,
            ...formRuleNames(f).filter(n => !CORE_FORM_RULES.has(n))].filter(Boolean).join(' ');
        const readsLocal = [...tdzLocals].some(n => new RegExp(`(?<![\\w$.])${n}(?![\\w$])`).test(reads));
        if (readsLocal) lateForms.push({ name: f.name, initialExpr: reads, declare: () => decl });
        else parts.push(decl);
    };
    for (const f of analysis.forms) {
        // A section's inherited form (#613): the form of the `<pdx-form>` above, read lazily — each
        // `f.x` follows that form from the moment it is provided. It reads nothing the script declares.
        if (f.kind === 'inherited') {
            parts.push(`    const ${f.name} = inheritedForm(ctx.el);`);
            continue;
        }
        // Extended-option tail shared by inline + external forms. `warnUnsaved` goes to createForm,
        // which installs the leave guard itself: the in-app confirm, not window.confirm.
        const optionParts: string[] = [];
        if (f.saveMode) optionParts.push(`saveMode: ${jsQuote(f.saveMode)}`);
        if (f.warnUnsaved) optionParts.push('warnUnsaved: true');
        if (f.source) optionParts.push(`source: ${f.source}`);
        if (f.parent) optionParts.push(`parent: ${f.parent}`);
        // The cross-field rule, emitted as the expression it was written as.
        if (f.validate) optionParts.push(`validate: ${f.validate}`);
        // name lets a parent coordinator + DataSource identify this form.
        if (f.source || f.parent) optionParts.push(`name: ${jsQuote(f.name)}`);
        if (f.fieldConfig && Object.keys(f.fieldConfig).length > 0) {
            const entries = Object.entries(f.fieldConfig).map(([k, v]) => {
                const opts: string[] = [];
                if (v.saveMode) opts.push(`saveMode: ${jsQuote(v.saveMode)}`);
                if (v.saveDebounce) opts.push(`saveDebounce: ${v.saveDebounce}`);
                return `${k}: { ${opts.join(', ')} }`;
            });
            optionParts.push(`fieldConfig: { ${entries.join(', ')} }`);
        }
        const tail = optionParts.length > 0 ? `, ${optionParts.join(', ')}` : '';

        if (f.kind === 'external') {
            placeForm(f, `    const ${f.name} = createForm({ initialValues: {}, schema: ${f.schemaExpr}${tail} });`);
        } else if (f.fields) {
            /** A field's empty value, by declared type. A list type (`string[]`) starts empty. */
            const defaultFor = (type: string) => type.endsWith('[]') ? '[]'
                : type === 'number' ? '0' : type === 'boolean' ? 'false' : "''";
            const initEntries = f.fields.map(fd => {
                if (fd.isArray) return `${fd.name}: []`;
                // A nested object is emitted NESTED, not pre-flattened: `createForm` flattens
                // `initialValues` itself and recursively, and the nested shape is what
                // `getValues()` gives back.
                if (fd.objectFields) {
                    const subs = fd.objectFields.map(s => `${s.name}: ${defaultFor(s.type)}`);
                    return `${fd.name}: { ${subs.join(', ')} }`;
                }
                return `${fd.name}: ${defaultFor(fd.type)}`;
            });

            /** `required` plus the declared rules, as constructor calls. */
            const rulesOf = (fd: { required: boolean; rules: string[] }): string[] => {
                const rules: string[] = [];
                if (fd.required) rules.push('required()');
                for (const rule of fd.rules) {
                    // Parse rule: 'minLength: 3' → 'minLength(3)', 'email' → 'email()'
                    const colonIdx = rule.indexOf(':');
                    if (colonIdx !== -1) {
                        const fn = rule.slice(0, colonIdx).trim();
                        const arg = rule.slice(colonIdx + 1).trim();
                        rules.push(`${fn}(${arg})`);
                    } else {
                        rules.push(`${rule}()`);
                    }
                }
                return rules;
            };

            const validatorEntries: string[] = [];
            for (const fd of f.fields) {
                if (fd.isArray) continue;
                if (fd.objectFields) {
                    // Keyed by the DOTTED path the flattening will produce. Keyed by the bare
                    // sub-name it would sit on a field that does not exist — the same silence,
                    // one level down.
                    for (const sub of fd.objectFields) {
                        const rules = rulesOf(sub);
                        if (rules.length > 0) validatorEntries.push(`'${fd.name}.${sub.name}': [${rules.join(', ')}]`);
                    }
                    continue;
                }
                const rules = rulesOf(fd);
                if (rules.length > 0) {
                    validatorEntries.push(`${fd.name}: [${rules.join(', ')}]`);
                }
            }
            let formCode = `    const ${f.name} = createForm({ initialValues: { ${initEntries.join(', ')} }`;
            if (validatorEntries.length > 0) {
                formCode += `, validators: { ${validatorEntries.join(', ')} }`;
            }
            formCode += `${tail} });`;
            placeForm(f, formCode);
        }
    }

    // Partition deriveds: any derived referenced by the EAGERLY-executing body must
    // be declared BEFORE the body (else `const x = derived(); ... function f(){ x() }`
    // is fine, but a top-level body statement reading it would TDZ).
    const derivedNames = new Set(analysis.deriveds.map(d => d.name));
    // Route params are computeds too, read as `id()` inside a $derived (#185).
    const allCallableInDerived = new Set([...derivedNames, ...propNames, ...(analysis.route.params ?? []).map(p => p.name),
        ...(analysis.route.searchParams?.length ? ['searchParams'] : [])]);
    const bodyForDerived = analysis.body || '';
    // Deriveds reference EARLIER deriveds (source order = dependency order). computed() is lazy, so
    // a dependency need not be declared before its dependent, and the partition below is
    // belt-and-braces rather than load-bearing. Partition as a
    // SOURCE-ORDER PREFIX: emit every derived up to and including the LAST one referenced by the
    // body before the body. This keeps each before-body derived's derived-dependencies before it
    // too (filtering only by "name in body" would hoist `tag` but leave its dep `_decl` after the
    // body → TDZ "Cannot access _decl before initialization").
    let lastBeforeIdx = -1;
    analysis.deriveds.forEach((d, i) => {
        if (new RegExp(`\\b${d.name}\\b`).test(bodyForDerived)) lastBeforeIdx = i;
    });
    // A derived whose expression reads a TDZ-prone body-local (a `const`/`let` declared INSIDE
    // the body — e.g. `const docs = ...; const navItems = $derived(docs.map(...))`) cannot be
    // hoisted before the body: its dependency only exists after the body runs. The body's own
    // references to LATER deriveds (what set lastBeforeIdx) live in deferred closures —
    // `effect()`/`onMount`, guarded before they read — so they never TDZ even when their derived
    // is declared after the body. Since the before-body group is a contiguous source prefix,
    // clamp it to stop before the FIRST body-local-dependent derived.
    const bodyLocalTdzNames = collectBodyLocalTdzNames(analysis.body);
    const refsBodyLocalTdz = (expr: string): boolean => {
        for (const n of bodyLocalTdzNames) {
            if (new RegExp(`\\b${n}\\b`).test(expr)) return true;
        }
        return false;
    };
    let firstBodyLocalDerivedIdx = -1;
    for (let i = 0; i < analysis.deriveds.length; i++) {
        if (refsBodyLocalTdz(analysis.deriveds[i].expr)) { firstBodyLocalDerivedIdx = i; break; }
    }
    if (firstBodyLocalDerivedIdx !== -1) {
        lastBeforeIdx = Math.min(lastBeforeIdx, firstBodyLocalDerivedIdx - 1);
    }
    // Same clamp, one level of indirection out.
    //
    // A derived that reads a SIGNAL which is itself waiting for a body-local cannot be hoisted
    // either: that signal emits after the body, so the derived would call `__name()` above
    // `const __name = signal(...)`. computed() is lazy, so the TDZ would lie latent until the first
    // read, and its message would name `__name` — an internal the author never wrote. The clamp
    // costs nothing.
    //
    // One signal reading a body-local (`params`) can pull many signals after the body, and without
    // the clamp any derived reading one of them breaks the app.
    // A late store is waited for the same way (#1051).
    const afterBodySignalNames = [...signalsAfterBody, ...storesAfterBody].map(s => s.name);
    const refsAfterBodySignal = (expr: string): boolean =>
        afterBodySignalNames.some(n => new RegExp(`\\b${n}\\b`).test(expr));
    let firstAfterSignalDerivedIdx = -1;
    for (let i = 0; i < analysis.deriveds.length; i++) {
        if (refsAfterBodySignal(analysis.deriveds[i].expr)) { firstAfterSignalDerivedIdx = i; break; }
    }
    if (firstAfterSignalDerivedIdx !== -1) {
        lastBeforeIdx = Math.min(lastBeforeIdx, firstAfterSignalDerivedIdx - 1);
    }
    const derivedsBeforeBody = analysis.deriveds.slice(0, lastBeforeIdx + 1);
    const derivedsAfterBody = analysis.deriveds.slice(lastBeforeIdx + 1);

    // The late signals, then the deriveds past the prefix, each declared inside the body right after
    // the statement that declares what it reads. A derived goes where it was written in the source, or
    // later if what it reads is declared later: a top-level statement written after it — an effect()
    // that reads it — finds it declared, and the comment written above it stays above it. Placed only
    // by what it reads, one the body did not read went to the end of the body and dragged every
    // derived reading it there too, after the effect() that read one of them (#1596). Without the
    // line (an analysis that did not record it), one that reads nothing the body declares, and that the
    // body reads, goes at its start; one the body does not read, at its end.
    const bodyReads = (name: string): boolean => new RegExp(`\\b${name}\\b`).test(bodyForDerived);
    const lateDecls = [
        // Signals and stores in an order where each follows the late ones it reads: placement reads the
        // offsets of the declarations before it in this list.
        ...dependencyOrder([
            ...signalsAfterBody.map(s => ({ name: s.name, initialExpr: s.initialExpr, declare: () => declareSignal(s) })),
            ...storesAfterBody.map(s => ({ name: s.name, initialExpr: s.initialExpr, declare: () => declareStore(s) })),
        ]),
        ...lateForms,
        ...derivedsAfterBody.map(d => ({
            name: d.name, initialExpr: d.expr, line: d.bodyLine,
            unplaced: bodyReads(d.name) ? 'start' as const : 'end' as const,
            declare: () => declareDerived(d),
        })),
    ];
    const lateOffsets = lateDecls.length > 0 && originBody ? lateSignalOffsets(originBody, lateDecls) : null;
    const setupBody = lateOffsets ? insertLateSignalMarkers(originBody, lateDecls, lateOffsets) : originBody;

    if (derivedsBeforeBody.length > 0) {
        parts.push(derivedsBeforeBody.map(declareDerived).join('\n'));
    }

    // Rewritten function bodies (count++ → __count.set(...), total → total())
    // Lines prefixed with /*@raw*/ are excluded from signal rewriting (@raw {} blocks)
    if (setupBody) {
        const RAW_MARKER = '/*@raw*/';
        let bodyCode: string;
        if (setupBody.includes(RAW_MARKER)) {
            // Rewrite the WHOLE body as one unit so multiline statements parse correctly, but
            // PROTECT the @raw regions from rewriting. Per-line rewriting broke multiline
            // statements (the AST rewriter can't parse a lone `} else {` fragment). The
            // /*@raw*/ markers are comments (trivia), so the body parses with them in place;
            // we compute each raw line's char range, skip edits inside it, then strip markers.
            // Fallback: if the body doesn't parse cleanly (e.g. @raw wraps non-TS), keep the
            // legacy per-line rewrite so non-raw single-line statements still get rewritten.
            if (parsesCleanly(setupBody)) {
                const protectedRanges: [number, number][] = [];
                let offset = 0;
                for (const line of setupBody.split('\n')) {
                    if (line.trimStart().startsWith(RAW_MARKER)) {
                        protectedRanges.push([offset, offset + line.length]);
                    }
                    offset += line.length + 1; // +1 for the '\n'
                }
                const rewritten = rewriteAst(setupBody, signalNames, callableNames, filename, protectedRanges, sink, false, setStateNames, untrackedName, functionNames);
                bodyCode = indent(rewritten.split(RAW_MARKER).join(''), 4);
            } else {
                const rewrittenLines = setupBody.split('\n').map(line =>
                    line.trimStart().startsWith(RAW_MARKER) ? line.replace(RAW_MARKER, '') : rewriteAll(line),
                );
                bodyCode = indent(rewrittenLines.join('\n'), 4);
            }
        } else {
            bodyCode = indent(rewriteAll(setupBody), 4);
        }
        // Each late signal and derived where its marker stands.
        parts.push(lateOffsets
            ? replaceLateSignalMarkers(bodyCode, (i) => lateDecls[i].declare())
            : bodyCode);
    }

    // What the body could not place (it does not parse, or there is no body) — AFTER it: the late
    // signals, then the remaining deriveds.
    if (!lateOffsets) {
        for (const decl of lateDecls.slice(0, signalsAfterBody.length + storesAfterBody.length)) parts.push(decl.declare());
        for (const form of lateForms) parts.push(form.declare());
        if (derivedsAfterBody.length > 0) parts.push(derivedsAfterBody.map(declareDerived).join('\n'));
    }

    // $watch blocks — rewrite signal/prop reads in source and callback. The source is handed over
    // as something watch() can observe, element by element for a list: `emitWatchSource`.
    // A development build names each $effect and $watch after where it was written, `file.pdx:line`,
    // as it names a $signal: what the inspector's effects(), trace and subscribers report.
    const pdxFile = filename.replace(/\\/g, '/').split('/').pop() ?? '';
    const runeName = (line: number | null | undefined): string | null =>
        production || line == null ? null : jsString(`${pdxFile}:${line}`);
    analysis.watches.forEach((w, k) => {
        // The options are an expression too: `{ immediate: eager }` reads a prop.
        const name = runeName(analysis.runeLines?.watches[k]);
        const opts = w.options
            ? `, ${name ? `{ ...(${rewriteAll(w.options)}), name: ${name} }` : rewriteAll(w.options)}`
            : name ? `, { name: ${name} }` : '';
        const src = emitWatchSource(w.source, rewriteAll);
        const cb = rewriteAll(w.callback);
        parts.push(markCall(`    watch(${src}, ${cb}${opts});`, analysis.origins?.watches[k]));
    });

    // $effect blocks — rewrite signal/prop reads inside effect body
    analysis.effects.forEach((eff, k) => {
        const at = analysis.origins?.effects[k];
        const name = runeName(analysis.runeLines?.effects[k]);
        const opts = name ? `, { name: ${name} }` : '';
        if (target === 'component') {
            parts.push(markCall(`    ctx.track(${rewriteAll(eff)}${opts});`, at));
        } else {
            // A module or a store has no ctx: effect() itself. In a store it is owned by the store's
            // scope, and stops when the store is disposed (#1458).
            parts.push(markCall(`    effect(${rewriteAll(eff)}${opts});`, at));
        }
    });

    // Lifecycle: onMount — invoke as one-shot callback, NOT reactive effect.
    analysis.lifecycle.onMount.forEach((body, k) => {
        const at = analysis.origins?.onMount[k];
        if (target === 'component') {
            parts.push(markCall(`    onMount(${rewriteAll(body)});`, at));
        } else if (target === 'store') {
            // Once the store is created, its persisted state restored (#1458).
            parts.push(markCall(`    __store.onMount(${rewriteAll(body)});`, at));
        } else {
            // Plain module: call immediately (no mount lifecycle)
            parts.push(markCall(`    (${rewriteAll(body)})();`, at));
        }
    });

    // Lifecycle: onDestroy — core's hook, registered on the component's scope (#1407). It was an effect
    // returning the callback as its cleanup: one effect created and run at every mount, for nothing.
    analysis.lifecycle.onDestroy.forEach((body, k) => {
        if (target === 'component') {
            parts.push(markCall(`    onDestroy(${rewriteAll(body)});`, analysis.origins?.onDestroy[k]));
        } else if (target === 'store') {
            // When the store is disposed: disposeStore(id), clearStores() (#1458).
            parts.push(markCall(`    __store.onDestroy(${rewriteAll(body)});`, analysis.origins?.onDestroy[k]));
        }
        // Plain module: no destroy lifecycle — skip (modules don't unmount)
    });

    // @expose — expose declared names on the host element (#752). A reactive name becomes an accessor
    // to its value: a $derived a getter alone (read-only), a $signal a getter and a setter that stores
    // the value as an assignment in the script does (setRaw: a function is kept, not called). Functions
    // and constants keep their bare name. `@expose get name` (#1423) is a getter that calls the
    // function `name`: not reactive, nothing created at mount, as a TypeScript `get name()`.
    if (analysis.exposes.length > 0) {
        const derivedNames = new Set(analysis.deriveds.map(d => d.name));
        const getterNames = new Set(analysis.exposeGetters ?? []);
        const exposeObj = analysis.exposes.map(n =>
            getterNames.has(n) ? `get ${n}() { return ${n}(); }`
                : signalNames.has(n) ? `get ${n}() { return __${n}(); }, set ${n}(v) { __${n}.setRaw(v); }`
                    : derivedNames.has(n) ? `get ${n}() { return ${n}(); }`
                        : `${n}`,
        ).join(', ');
        parts.push(`    ctx.expose({ ${exposeObj} });`);
    }

    // @provide — declarative context provider (DOM-scoped on host element)
    for (const p of analysis.provides) {
        parts.push(`    provide(${p.token}, ${rewriteAll(p.expr)}, ctx.el);`);
    }

    // @state — a custom state of the host, kept in sync with its expression (#132). After the body
    // and the deriveds, so the expression can read anything the script declares.
    // One call for all of them (#1207): core's `ctx.states` tracks each in its own effect, as a
    // `ctx.track(() => { ctx.state(…) })` per state did, written out once per state.
    // A state with no expression (#1436) is not here: the script's assignments set it.
    const followed = analysis.states.filter((s): s is { name: string; expr: string } => s.expr !== undefined);
    if (target === 'component' && followed.length > 0) {
        const entries = followed.map(s =>
            `${/^[A-Za-z_$][\w$]*$/.test(s.name) ? s.name : jsQuote(s.name)}: ${arrowOf(rewriteAll(s.expr))}`);
        parts.push(`    ctx.states({ ${entries.join(', ')} });`);
    }

    // keepAlive pages need onShow for resume lifecycle (title refresh, state reconciliation)
    if (analysis.route.keepAlive) {
        analysis.usedFeatures.add('onShow');
    }

    // @title — head management (static: useHead, dynamic: useTitle). Both through core, which on the
    // server records the title a static page is written with (#160) instead of reaching for a document.
    if (analysis.head.title) {
        const titleValue = analysis.head.title.value;
        if (analysis.head.title.isDynamic) {
            parts.push(`    useTitle(() => ${rewriteAll(titleValue)});`);
        } else {
            parts.push(`    useHead({ title: ${jsString(titleValue)} });`);
        }
        // Keep-alive pages: refresh title on show (resume from freeze)
        if (analysis.route.keepAlive) {
            analysis.usedFeatures.add('onShow');
            if (analysis.head.title.isDynamic) {
                parts.push(`    onShow(() => { document.title = ${rewriteAll(titleValue)}; });`);
            } else {
                parts.push(`    onShow(() => { document.title = ${jsString(titleValue)}; });`);
            }
        }
    }

    // @meta — static meta tags via useHead
    if (analysis.head.meta.length > 0) {
        const metaEntries = analysis.head.meta.map(m => {
            const entries: string[] = [];
            if (m.name) entries.push(`name: ${jsString(m.name)}`);
            if (m.property) entries.push(`property: ${jsString(m.property)}`);
            entries.push(`content: ${jsString(m.content)}`);
            return `{ ${entries.join(', ')} }`;
        });
        parts.push(`    useHead({ meta: [${metaEntries.join(', ')}] });`);
    }

    // Scoped CSS — set data-pdx-HASH attribute on host element for descendant selector scoping.
    // ANY block being scoped is enough: a file may carry a plain block first and the scoped one
    // second, and reading only the first would leave that component's stylesheet matching nothing.
    const cssBlocks = descriptor ? styleBlocks(descriptor) : [];
    // Under `<template shadow>` the CSS goes into the root instead, unscoped: the root is already
    // the scope, and a head stylesheet cannot cross the boundary at all.
    const shadowStyles = descriptor ? generateShadowStyles(descriptor, filename, production) : '';
    if (shadowStyles) {
        parts.push(shadowStyles);
    } else if (cssBlocks.some(b => b.scoped)) {
        const scopeAttr = `data-pdx-${hash(filename)}`;
        parts.push(`    ctx.el.setAttribute(${jsQuote(scopeAttr)}, '');`);
    }

    // bind() CSS — generate effect that sets CSS custom properties on host element
    if (cssBlocks.length > 0) {
        const scopeHash = hash(filename);
        const bindings = extractCSSBindings(cssBlocks.map(b => b.content).join('\n'), `data-pdx-${scopeHash}`);
        if (bindings.length > 0) {
            // Read by its name in the setup: `ctx.width()` exists only for a prop, so a `$signal` or a
            // `$derived` threw while setup was still running and the component never mounted (#205).
            // The body's own rewrite turns the name into its read — `__width()`, `half()` — and a
            // prop is read off `ctx`, where its signal is.
            const publicOf = (name: string): string => analysis.props.find(p => p.name === name)?.publicName ?? name;
            const readOf = (name: string): string => propNames.has(name) ? `ctx.${publicOf(name)}()` : rewriteAll(name);
            const setProps = bindings.map(name =>
                `      ctx.el.style.setProperty('--pdx-${scopeHash}-${name}', String(${readOf(name)}));`
            ).join('\n');
            parts.push(`    ctx.track(() => {\n${setProps}\n    });`);
        }
    }

    // Auto-return (no manual return needed). The emitters go too: the template calls ctx.<name>.
    // Core copies it onto the context at every mount. In a build it holds only what the render, the
    // host and the snippets read (#1289); in development every name, which HMR and the devtools read.
    let returned = [...analysis.exports];
    for (const { fn: name } of emitters) {
        if (!returned.some(e => e.name === name)) returned.push({ name, kind: 'function' });
    }
    for (const name of aliasedProps(analysis)) {
        // Returned as it is named, the accessor `const htmlFor = ctx.for;`.
        if (!returned.some(e => e.name === name)) returned.push({ name, kind: 'const' });
    }
    if (returnOnly) returned = returned.filter(e => returnOnly.has(e.name));
    parts.push(generateAutoReturn(returned));

    const accessors = propAccessors(analysis, bodyText, parts.slice(accessorsAt + 1).join('\n'));
    if (accessors) parts[accessorsAt] = accessors;
    else parts.splice(accessorsAt, 1);
    return parts.join('\n');
}

/** The line `buildSetupBody` reserves for the props' accessors, filled once the rest is written. */
const PROP_ACCESSORS_SLOT = '/*__pdx_prop_accessors__*/';

/**
 * The accessor of every prop the setup reads, `const name = ctx.name;`, in the props' order. A prop is
 * read when the script reads it (the body, the effects, the lifecycle, the watches, a reactive @fetch
 * URL, a signal's or a derived's initialiser) or when the code generated after the accessors names it
 * as an identifier: a rune's expression, rewritten to a call of the accessor (#980). A name after a dot
 * is a property, `ctx.error()`, not a read of the accessor.
 */
function propAccessors(analysis: ScriptAnalysis, bodyText: string, generated: string): string {
    const lines: string[] = [];
    // A prop named in a comment is not read (#1207): the switch's JSDoc names `label`, `size` and
    // `value`, and each was an accessor nothing called. Strings stay: a template literal's `${…}` reads.
    const code = maskComments(bodyText);
    const generatedCode = maskComments(generated);
    // A typed snippet is read the same way: core keeps it in a signal on the context (#1291).
    const names = [...analysis.props.filter(p => !p.model).map(p => ({ name: p.name, publicName: p.publicName })),
        ...typedSlots(analysis).map(name => ({ name, publicName: undefined }))];
    for (const { name, publicName } of names) {
        const word = new RegExp(`\\b${escapeForRegExp(name)}\\b`);
        const read = new RegExp(`(?<![\\w$.])${escapeForRegExp(name)}(?![\\w$])`);
        // An aliased prop (#1239) is always read: the setup returns it, the template's way to it.
        if (publicName !== undefined || word.test(code) || analysis.signals.some(s => word.test(s.initialExpr))
            || analysis.deriveds.some(d => word.test(d.expr)) || read.test(generatedCode)) {
            lines.push(`    const ${name} = ctx.${publicName ?? name};`);
        }
    }
    return lines.join('\n');
}

/**
 * The props read by an alias (#1239), `@prop for as htmlFor`: the context holds the prop under its
 * public name, so the setup returns it under the alias, the name the template reads off the context.
 */
function aliasedProps(analysis: ScriptAnalysis): string[] {
    return analysis.props.filter(p => !p.model && p.publicName !== undefined).map(p => p.name);
}

/** The typed snippets the script declares (`@slot row?: (…)`): a projection slot is not a value. */
function typedSlots(analysis: ScriptAnalysis): string[] {
    return analysis.slots.filter(s => s.signature !== undefined).map(s => s.name);
}

// ─── Internal Helpers ──────────────────────────────────────────────

// Origin marks: a comment at the start of a generated line saying where the code after
// it was written in the .pdx. `compile()` reads them into the source map and removes them; they
// exist only when the analysis carries origins.

/** `code` with its first line marked as written at `origin`. */
function markFirst(code: string, origin: number | null | undefined): string {
    return origin == null ? code : code.replace(/^([ \t]*)/, `$1${originMark(origin)}`);
}

/**
 * `code` with each line that starts in code marked with its origin. A line that starts inside a
 * string, a template literal or a comment is left as it is: a mark there would be part of the
 * string. `skipRaw`: a line the rewriter must not touch starts with the @raw marker comment, and
 * the rewriter finds it by that start, so it stays unmarked.
 */
function markEach(code: string, origins: (number | null)[], skipRaw = false): string {
    const masked = maskNonCode(code).split('\n');
    return code.split('\n').map((line, k) => {
        const origin = origins[k];
        const first = line.search(/\S/);
        if (origin == null || first < 0 || masked[k]?.search(/\S/) !== first) return line;
        if (skipRaw && line.trimStart().startsWith('/*@raw*/')) return line;
        return line.replace(/^([ \t]*)/, `$1${originMark(origin)}`);
    }).join('\n');
}

/** A call body: each line marked when its origins still line up with it, else its first line. */
function markCall(code: string, origins: (number | null)[] | undefined): string {
    if (!origins) return code;
    return code.split('\n').length === origins.length ? markEach(code, origins) : markFirst(code, origins[0]);
}


/** Indent all lines of a code block by the given number of spaces. */
function indent(code: string, spaces: number): string {
    const pad = ' '.repeat(spaces);
    return code.split('\n').join('\n' + pad);
}

/**
 * Collect top-level const/let/var/function names declared in the setup body.
 * Used for TDZ-safe ordering: signals referencing these must emit after the body.
 */
function collectBodyLocalNames(body: string): Set<string> {
    const names = new Set<string>();
    if (!body) return names;
    const declRe = /\b(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/g;
    let m: RegExpExecArray | null;
    while ((m = declRe.exec(body)) !== null) names.add(m[1]);
    return names;
}

/**
 * Body-locals that are TDZ-prone: `const`/`let`/`var` only. `function` declarations are
 * hoisted, so referencing one before its textual position is safe. Used to decide which
 * deriveds genuinely depend on the body and therefore cannot be hoisted before it.
 */
function collectBodyLocalTdzNames(body: string): Set<string> {
    const names = new Set<string>();
    if (!body) return names;
    const declRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;
    let m: RegExpExecArray | null;
    while ((m = declRe.exec(body)) !== null) names.add(m[1]);
    return names;
}
