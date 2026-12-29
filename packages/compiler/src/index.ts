// @pdxui/compiler — Vite plugin for .pdx Single File Components

export { pdx, compile, partDependencies } from './plugin';
export type { PdxPluginOptions, PdxPluginApi, CompileResult, CompileOptions } from './plugin';
export type { HydrateApi } from './hydrate-entry';
// Where a project's components are declared, for `pdx check` and the editor (#1743, #1746).
export {
    projectComponents, viteConfigPlugins, viteConfigComponents, pdxConfigComponents, readPdxConfigComponents,
    PDX_PLUGIN_NAME, DEFAULT_COMPONENTS_DIR,
    type ProjectComponents, type PdxConfigComponents, type ViteConfigLoader,
} from './project-components';
export type { BrowserTarget } from './compiler/compile-context';

// The registry of language changes (#121): what `pdx migrate` applies and PDX_REMOVED_FORM reports.
export { LANGUAGE_CHANGES, languageChanges, removedExport, setLanguageChangesForTests } from './language/changes';
export { projectTagRenames } from './language/app-prefix';
export { importedLocalNames } from './compiler/import-names';
export { projectedButtons } from './language/slot-markup';
export { buttonArgumentMatcher } from './compiler/validate-action-arguments';
export { parseActionDecl, type ActionDecl } from './compiler/action-decl';
export { typeToSchema, type JsonSchema } from './compiler/type-schema';
export { stringContextKeys, contextTokenName, LIBRARY_CONTEXT_TOKENS, type ContextTokenRef } from './language/context-keys';
export { projectRoutePatterns, routeTypesDts, writeRouteTypes, routeParamsType, routeParamsTypeOf, ROUTE_TYPES_FILE } from './route-types';
export type { LanguageChange, LanguageChangeKind, LanguageChangeScope, LanguageChangeFinding, LanguageChangeContext } from './language/changes';
export type { AlphaEvents, AlphaLookup } from './language/alpha-events';
export { generateDts, modelEventName, exposedMembers, scriptImportStatements } from './compiler/dts-generator';
export { SourceMapBuilder } from './compiler/sourcemap';
export type { SourceMapJSON } from './compiler/sourcemap';

// Re-export parser/compiler for advanced use
export { parseSFC } from './parser/sfc';
export { withParseCache } from './compiler/parse-ts';
export type { SFCDescriptor, SFCBlock, SFCScript, SFCStyle } from './parser/sfc';

export { parseTemplate, templateStartInFile } from './parser/template';
export type {
    TemplateNode, HtmlNode, InterpolationNode,
    IfNode, ForNode, SwitchNode, RequireNode, TransitionConfig,
} from './parser/template';

export { compileSFC } from './compiler/codegen';
/** The filename → custom element tag rule. The one rule: the CLI and the LSP call it. */
export { deriveTag } from './compiler/codegen-shared';
export { DEFAULT_TAG_PREFIX, RESERVED_TAG_PREFIX } from './compiler/tag-prefix';
/** Whether a .pdx source declares `@internal` (#1102): what a library's manifest generator leaves out. */
export { declaresInternal, internalViews, type InternalView } from './internal-components';
export { analyzeScript, inlineFormFields } from './compiler/script-analyzer';
// A .pdx component with its doc comments (#1003): what the library's manifest generator reads.
export { describeComponent, type ComponentDescription } from './describe-component';
export { scriptDocComments, type ScriptDocs, type DeclarationDoc, type DocTarget } from './compiler/component-docs';
export type {
    ScriptAnalysis, PropInfo, EventInfo, SlotInfo, FormFieldDecl,
    SignalDecl, DerivedDecl, StoreDecl, WatchDecl, ExportDecl,
    RouteInfo,
} from './compiler/script-analyzer';
export { minifyHTML } from './compiler/minify';
export { findComponentTags, generateComponentImports } from './compiler/resolve';
export { ComponentResolver } from './component-resolver';
export { componentPackages } from './component-packages';
export { RUNES, DECORATOR_RUNES } from './compiler/runes';
// A quoted `@event` name and its emitter (#749): the editor declares the emitter the compiler generates.
export { isEventName, eventEmitterName, isReservedWord } from './compiler/event-names';
/** The one reading of an `@fetch` line: the LSP types the resource from its `as Type`. */
export { parseFetchDecl } from './compiler/script-analyzer-helpers';
// The `@defer (…)` trigger grammar (#281): the editor's strict projection types its `when ( … )`.
export { parseDeferTriggers } from './compiler/defer-triggers';
export type { DeferTriggers, DeferPhase } from './compiler/defer-triggers';
// The axes of `@variants` (#153), read by the language server as the analyzer reads them.
export { parseVariantsBlock } from './compiler/variants';
export { readModelOptions, propOptionsOf, withoutStatementEnd } from './compiler/model-options';
export type { VariantAxis } from './compiler/variants';
/**
 * The one reading of an `@params` / `@search` block: the LSP declares each param, and `searchParams`,
 * under its type.
 */
export { parseRouteParams, parseSearchParams } from './compiler/script-analyzer-helpers';
export type { RuneInfo } from './compiler/runes';
export type { ComponentPackage } from './component-packages';
export type { ComponentEntry } from './component-resolver';

// Validation
export { validate, collectTemplateIdentifiers } from './compiler/validate';
// How many elements of each part the template can render at once (#988): the editor types a part by it.
export { dataPartCounts } from './compiler/validate-parts';
export type { ValidationWarning, DiagnosticSeverity, FixProposal, FixEdit } from './compiler/validate';
export { proposeFixes } from './compiler/fix-proposals';
export { applyIgnores, parseIgnores, exemptionFor } from './compiler/ignores';
export { positionWarnings } from './compiler/position-warnings';
// What every PDX_* code means, and where it is explained.
export { DIAGNOSTICS, diagnosticUrl, explainDiagnostic } from './diagnostics/catalog';
export type { DiagnosticEntry, DiagnosticCategory } from './diagnostics/catalog';
// CD-L1, across files — `pdx check` runs it over the whole app
export { findRepeatedLogic, repeatedLogicWarning } from './compiler/repeated-logic';
export type { RepeatedLogic } from './compiler/repeated-logic';
// The heuristic rules, per file and CD-D1 across files — `pdx check` only
export { designHeuristics } from './compiler/design-heuristics';
export { findSharedLoading, sharedLoadingWarning } from './compiler/shared-loading';
export type { SharedLoading } from './compiler/shared-loading';

// Tokenizer utilities — mask strings/comments while preserving offsets (used by
// tooling like the LSP for offset-stable identifier matching in the script block).
export { maskNonCode, skipNonCode } from './compiler/tokenizer';

// Plugin system
export { PluginRunner } from './plugin-system';
export type { CompilerPlugin, PluginContext } from './plugin-system';
