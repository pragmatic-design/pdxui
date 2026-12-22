// Compiler Bridge — error-safe wrappers around @pdxui/compiler APIs.
// The LSP must never crash on malformed input; these wrappers catch errors.

// Import from @pdxui/compiler — resolved via esbuild alias to source
import { parseSFC, parseTemplate, templateStartInFile, analyzeScript, validate, compile, partDependencies, positionWarnings, applyIgnores } from '@pdxui/compiler';
import type { AlphaLookup, SFCDescriptor, TemplateNode, ScriptAnalysis, ValidationWarning } from '@pdxui/compiler';

export interface AnalysisResult {
    descriptor: SFCDescriptor | null;
    ast: TemplateNode[];
    analysis: ScriptAnalysis | null;
    warnings: ValidationWarning[];
}

export interface AnalyzeOptions {
    /** The props a component declares, for the bound names compile() checks. */
    propsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The attributes a component reads besides its props', for the static ones compile() checks (#1957). */
    attributesOf?: (tag: string) => ReadonlySet<string> | null;
    /** The icons the component packages publish, and the props that name one, for PDX_UNKNOWN_ICON (#1996). */
    iconNames?: ReadonlySet<string>;
    iconPropsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The allowed values of enum props, for PDX_INVALID_ENUM_VALUE. */
    enumValues?: (tag: string, prop: string) => readonly string[] | null;
    /** The props components declare boolean, for PDX_BOOLEAN_PROP_LITERAL. */
    booleanPropsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The components with no slot, for PDX_CONTENT_NOT_RENDERED (#1996). */
    slotlessTags?: ReadonlySet<string>;
    /** The methods library components expose, for PDX_COMMAND_UNKNOWN. */
    methodsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The models components declare, for PDX_TWO_WAY_NOT_MODEL. */
    modelsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The alpha events library components no longer emit, for PDX_REMOVED_FORM (#478). */
    alphaOf?: AlphaLookup;
    /** The props components require, for PDX_PROP_REQUIRED. */
    requiredPropsOf?: (tag: string) => ReadonlySet<string> | null;
    /** The typed snippets project components require, for PDX_SLOT_REQUIRED (#489). */
    requiredSlotsOf?: (tag: string) => ReadonlySet<string> | null;
    /** Whether the project listens to an event above a component, for PDX_EVENT_BUBBLES_UNUSED (#138). */
    eventHeardAbove?: (event: string, tag: string) => boolean;
}

/** Parse and analyze a .pdx source string. Never throws. */
export function analyzeDocument(source: string, filename: string, options?: AnalyzeOptions): AnalysisResult {
    let parts: ReturnType<typeof partDependencies> | undefined;
    const result: AnalysisResult = {
        descriptor: null,
        ast: [],
        analysis: null,
        warnings: [],
    };

    try {
        result.descriptor = parseSFC(source);
    } catch {
        return result;
    }

    // The parser's coded errors (#1249): `compile()` stops at them, so its warnings below never come,
    // and without these the editor would draw nothing where the build refuses the file. Each names
    // its line in the message; the first `line N` is where it is drawn.
    for (const error of result.descriptor.errors ?? []) {
        // Match: `[PDX_CODE] message …line N…`. Groups: [1]=the code [2]=the line
        const coded = /^\[(PDX_[A-Z_]+)\][^\n]*?\bline (\d+)/.exec(error);
        if (coded) result.warnings.push({ code: coded[1], severity: 'error', message: error.replace(/^\[PDX_[A-Z_]+\]\s*/, ''), line: Number(coded[2]) });
    }

    if (result.descriptor.template) {
        try {
            result.ast = parseTemplate(result.descriptor.template.content, 1);
        } catch { /* malformed template */ }
    }

    if (result.descriptor.script) {
        try {
            parts = partDependencies(result.descriptor.script.content, filename);
            result.analysis = analyzeScript(result.descriptor.script.content, filename);
            result.warnings.push(...result.analysis.warnings);
        } catch { /* malformed script */ }
    }

    if (result.analysis && result.ast.length > 0 && result.descriptor.template) {
        try {
            // `result.ast` counts lines from the template, and the editor's other features read it
            // that way. validate() gets its own parse, counted from the file, so its findings carry
            // file positions — PDX_RAW_INTERPOLATION_IN_BINDING above all, which compile() throws on
            // and so never returns.
            const template = result.descriptor.template;
            // The column too, for a template that starts on the `<template>` line.
            const start = templateStartInFile(source, template);
            const fileAst = parseTemplate(template.content, start.line, undefined, start.column);
            result.warnings.push(...validate(result.analysis, fileAst, filename, { ...parts, enumValues: options?.enumValues, methodsOf: options?.methodsOf, modelsOf: options?.modelsOf, requiredPropsOf: options?.requiredPropsOf, requiredSlotsOf: options?.requiredSlotsOf }));
        } catch { /* validation error */ }
    }

    // What the compiler finds while GENERATING code (PDX_UNKNOWN_PROP, PDX_PROP_NAME_CASE,
    // PDX_REWRITE_FALLBACK): validate() never sees it, and without this the editor would show
    // nothing where `vite dev` warns. compile() returns the analyzer's and validate()'s warnings too, in
    // file positions: those replace the ones listed above, and the rest are added.
    if (result.descriptor.template) {
        try {
            const listed = new Map(result.warnings.map((w, i) => [`${w.code}: ${w.message}`, i]));
            for (const w of compile(source, filename, [], undefined, { readComponent: parts?.readComponent, propsOf: options?.propsOf, attributesOf: options?.attributesOf, iconNames: options?.iconNames, iconPropsOf: options?.iconPropsOf, enumValues: options?.enumValues, booleanPropsOf: options?.booleanPropsOf, slotlessTags: options?.slotlessTags, methodsOf: options?.methodsOf, modelsOf: options?.modelsOf, alphaOf: options?.alphaOf, requiredPropsOf: options?.requiredPropsOf, requiredSlotsOf: options?.requiredSlotsOf, eventHeardAbove: options?.eventHeardAbove, applyIgnores: false }).warnings) {
                const key = `${w.code}: ${w.message}`;
                const at = listed.get(key);
                if (at !== undefined) { result.warnings[at] = w; continue; }
                listed.set(key, result.warnings.length);
                result.warnings.push(w);
            }
        } catch { /* a document the compiler cannot build (an external src=, a half-typed block) keeps the warnings above */ }
    }

    // parseSFC(source) succeeded above, so placing them cannot throw on it.
    positionWarnings(source, result.warnings, result.analysis?.body);
    // The file's `pdx-ignore` exemptions, once over everything. Unused ones are
    // `pdx check`'s to report: the editor does not run the design heuristics an exemption may be for.
    result.warnings = applyIgnores(source, result.warnings).warnings;

    return result;
}
