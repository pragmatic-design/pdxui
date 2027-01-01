// Component auto-resolver — builds a tag→import map from:
// 1. Component packages: every dependency that declares `customElements` (pdx-button → @pdxui/ui/button,
//    pdx-router-outlet → @pdxui/router/outlet) — see component-packages.ts
// 2. Project .pdx files (pdx-user-card → ./components/user-card.pdx)
// 3. Watches filesystem for new .pdx files in dev mode

import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname, relative, resolve } from 'path';
import { createRequire } from 'module';
import { deriveTag } from './compiler/codegen';
import { DEFAULT_TAG_PREFIX } from './compiler/tag-prefix';
import { tagPrefixFor } from './library-prefix';
import { moduleDir } from './module-dir';
import { NO_IMPORT_TAGS, STYLED_ATTRIBUTES } from './no-import-tags.generated';

/**
 * The tags that need no import — see `knownWithoutImport`. Generated from the @pdxui packages' sources
 * (`scripts/gen-no-import-tags.mjs`), not walked: the walk read 1,687 files in every process that
 * asked, and timed the gate out (#991).
 */
const noImportTags: ReadonlySet<string> = new Set(NO_IMPORT_TAGS);
import { componentPackages, type ComponentPackage } from './component-packages';
import type { ValidationWarning } from './compiler/validate';
import { jsQuote } from './compiler/js-literal';
import { parseSFC } from './parser/sfc';
import { analyzeScript } from './compiler/script-analyzer';
import { ProjectListeners } from './project-listeners';
import { modelEventName } from './compiler/dts-generator';
import type { AlphaEvents } from './language/alpha-events';
import { signatureParamNames } from './language/slot-markup';
import { outletSnippetParams } from './language/scoped-slot-outlet';
import { declaresInternal } from './internal-components';
import { loadClassSheets, type ClassSheets } from './class-sheet-imports';
import { loadClassProducers, loadFormControls, loadInlineEditors, loadMarkupParts, type ClassProducer, type MarkupPart } from './part-imports';

/** Resolved component: tag name → import path */
export interface ComponentEntry {
    tag: string;
    importPath: string;
    /** Optional UI registration for a proven text/select schema. */
    basicFormPath?: string;
    /** 'ui' = a component package (@pdxui/ui, @pdxui/router, any that declares customElements), 'project' = local .pdx file */
    source: 'ui' | 'project';
    /** A project `.pdx` that declares `@internal` (#1102): never auto-imported, rendered only from its folder. */
    internal?: true;
}

/** What a known component with no model answers: `::x` on it binds nothing back. */
const NO_MODELS: ReadonlySet<string> = new Set();

/**
 * Registry of all auto-importable components.
 * Built at plugin start, updated on new file detection.
 */
export class ComponentResolver {
    private map = new Map<string, ComponentEntry>();
    /** tag → (prop name → allowed enum values), populated from the manifest. */
    private enums = new Map<string, Map<string, string[]>>();
    /** tag → the props a binding can set (manifest fields that are not read-only). */
    private props = new Map<string, Set<string>>();
    /** tag → the props whose value names an icon (`iconName` in the manifest). */
    private iconProps = new Map<string, Set<string>>();
    /** tag → the props declared `boolean` in the manifest. */
    private booleanProps = new Map<string, Set<string>>();
    private slotless = new Set<string>();
    /** tag → the methods the component exposes (manifest members of kind `method`). */
    private methods = new Map<string, Set<string>>();
    /** tag → the attributes a manifest component reads (#1957): see `attributesOf`. */
    private attributes = new Map<string, Set<string>>();
    /** tag → the models a library component's manifest lists (#124); only components that list some. */
    private libraryModels = new Map<string, Set<string>>();
    /** tag → the alpha events a library component's manifest records (#478); only components that record some. */
    private libraryAlpha = new Map<string, { events: string[]; detail: Record<string, string>; commit?: string; renamed?: Record<string, string> }>();
    /** tag → a library component's typed snippets and their parameters' names (#492); only components that declare some. */
    private librarySnippets = new Map<string, Map<string, string[]>>();
    /** A project file's `@model`s, with the modification time they were read at. */
    private projectModels = new Map<string, { mtimeMs: number; models: Set<string> }>();
    private projectReactiveExposed = new Map<string, { mtimeMs: number; names: Set<string> }>();
    /** tag → the props a library component's manifest marks required (#130); only components that mark some. */
    private libraryRequired = new Map<string, Set<string>>();
    /** A project file's required `@prop`s, with the modification time they were read at. */
    private projectRequired = new Map<string, { mtimeMs: number; props: Set<string>; slots: Set<string> }>();
    /** The project templates' listeners, for `eventHeardAbove` (#138). */
    private listeners = new ProjectListeners();
    private projectIndex = new Map<string, { stamp: string; tag: string | null; internal: boolean }>();
    /** The icons a component package publishes one module each (`./icons/*`): name → import path. */
    private icons = new Map<string, string>();
    /** `icons`' names, as `iconNames` hands them out. Icons are only ever added, so a size that matches is current. */
    private iconNameSet: Set<string> | null = null;
    /** The module that owns the icon map and exports `defineIcons` (`./icon/icon-map`), from the package that publishes the icons. */
    private iconDefinerPath: string | null = null;
    private uiLocalesPath: string | null = null;
    /** The design package's class → stylesheet map (#1564), or null when the project has none. */
    private _classSheets: ClassSheets | null = null;
    /** Each tag with parts the markup can make certain, from its package's `parts.json` (part-imports.ts). */
    private _markupParts = new Map<string, readonly MarkupPart[]>();
    /** Where the packages' components write a class built from the bare prefix (class-producers.json). */
    private _classProducers: ClassProducer[] = [];
    /** The components each form field type is drawn with, from the packages' parts.json (form-imports.ts). */
    private _formControls = new Map<string, readonly string[]>();
    /** The components each inline edit type's editor is drawn with, from the same files. */
    private _inlineEditors = new Map<string, readonly string[]>();
    private _collisions: ValidationWarning[] = [];
    /** The component packages that registered something, in order. */
    private _packages: string[] = [];
    /** The project folders the last scan covered, relative to its root. */
    private _projectDirs: string[] = [];
    /** The app's component tag prefix the project was registered with (#136). */
    private _prefix: string = DEFAULT_TAG_PREFIX;
    /** The project root the last scan was given; undefined before any scan. */
    private _root: string | undefined;

    /** Each project file's `@tag`, null when it declares none — what `projectComponents` reports. */
    private declaredTags = new Map<string, string | null>();

    /** The app's component tag prefix, `pdx({ prefix })`: what a project file's tag starts with. */
    get prefix(): string {
        return this._prefix;
    }

    /** The project root the components were registered from: what tells a library file from the app's (#1009). */
    get root(): string | undefined {
        return this._root;
    }

    /** The project's components: each one's tag, its file, and the `@tag` it declares (null for none). */
    projectComponents(): { tag: string; file: string; declaredTag: string | null }[] {
        return [...this.map.values()].filter(e => e.source === 'project')
            .map(e => ({ tag: e.tag, file: e.importPath, declaredTag: this.declaredTags.get(e.importPath) ?? null }));
    }

    /**
     * Whether a component package registers `tag`. That is what took a tag from a project file in
     * alpha, which auto-imported the package's module; an element style or a `define` found elsewhere
     * did not, and the project file's tag pointed at the project file.
     */
    isLibraryTag(tag: string): boolean {
        return this.map.get(tag)?.source === 'ui';
    }

    /**
     * Tag collisions found while scanning the project, as structured diagnostics.
     *
     * PDX_TAG_COLLISION_RESOLVER is NOT the same diagnostic as the PDX_TAG_COLLISION that
     * `plugin.ts` throws during transform, and one does not cover the other. The thrown one sees
     * only the files the build COMPILES; this one scans the disk at plugin start, so it also sees
     * the losing file — which is unreachable by auto-import precisely BECAUSE it lost, and
     * therefore may never be compiled at all. A collision between a page nobody imports and a
     * component everybody does would otherwise leave no trace anywhere.
     */
    get collisions(): readonly ValidationWarning[] {
        return this._collisions;
    }

    /** Resolve a tag to its import path, or null if unknown */
    resolve(tag: string): ComponentEntry | null {
        return this.map.get(tag) ?? null;
    }

    /** All registered tags */
    get tags(): string[] {
        return Array.from(this.map.keys());
    }

    /** Number of registered components */
    /** True when the resolver knows the tag (a ui export or a project component). */
    has(tag: string): boolean {
        return this.map.has(tag.toLowerCase());
    }

    /**
     * True when the tag is legitimate even though nothing can be auto-imported for it.
     *
     * `has()` answers "can I write an import for this?", which is this class's job. The
     * PDX_UNRESOLVED_COMPONENT diagnostic asks something else — "will this element work?" — and
     * there are two ways for the answer to be yes with no import at all:
     *
     *   · the design system STYLES it. `@pdxui/design` declares pdx-stack, pdx-row, pdx-grid,
     *     pdx-center, pdx-cluster, pdx-split and pdx-container as element selectors with an
     *     attribute API. They are CSS, exactly like `.pdx-btn`, and importing anything for them
     *     would be wrong — there is no module;
     *   · another @pdxui package DEFINES it. `pdx-router-outlet` comes from @pdxui/router,
     *     which the app imports itself.
     *
     * Without it, most of the warnings a build emits are wrong, which leaves the real ones
     * indistinguishable from noise.
     *
     * Kept SEPARATE from `has()` on purpose. Folding these into the import map would make the
     * compiler emit an import for a tag that has no module behind it.
     */
    /** The file that declares an `@internal` project component's tag (#1102), or null. */
    internalFileOf(tag: string): string | null {
        const entry = this.map.get(tag.toLowerCase());
        return entry?.internal ? entry.importPath : null;
    }

    knownWithoutImport(tag: string): boolean {
        const t = tag.toLowerCase();
        if (this.map.has(t)) return true;
        return noImportTags.has(t);
    }

    get size(): number {
        return this.map.size;
    }

    /** Allowed values for an enum prop on a known component, or null if not an enum / unknown. */
    enumValues(tag: string, prop: string): string[] | null {
        return this.enums.get(tag)?.get(prop) ?? null;
    }

    /** All enum-typed props for a tag (prop → values), or undefined if none. */
    enumsFor(tag: string): Map<string, string[]> | undefined {
        return this.enums.get(tag);
    }

    /**
     * The props a binding can set on a manifest component, by their declared (camelCase) name, or
     * null when the tag has no manifest entry. The compiler uses it to emit a bound name the way the
     * component declares it — `:withborder` on pdx-app-layout would otherwise land on an expando,
     * because the lowercase form has no hyphen for core to camelCase back.
     */
    propsOf(tag: string): ReadonlySet<string> | null {
        return this.props.get(tag) ?? null;
    }

    /**
     * The attribute names a manifest component reads besides its props' — the manifest's `attributes`,
     * `name` and `form` on a form-associated element, the attributes its stylesheet selects — or null
     * when the tag has no manifest entry. A static attribute neither these nor a prop name is
     * PDX_UNKNOWN_PROP (#1957).
     */
    attributesOf(tag: string): ReadonlySet<string> | null {
        return this.attributes.get(tag) ?? null;
    }

    /**
     * The methods a manifest component exposes — what `ctx.expose` puts on the element, and what a
     * `command="--name"` can call (#140) — or null when the tag has no manifest entry.
     */
    methodsOf(tag: string): ReadonlySet<string> | null {
        return this.methods.get(tag) ?? null;
    }

    /**
     * The models a component declares (#124) — what `::x` may bind — or null when they are not known.
     * A project `.pdx` is read for its `@model`s, again whenever the file changes, and a component that
     * declares none answers an empty set. A library component answers what its manifest lists, and an
     * empty set when it lists none: the alpha two-way listening those had is gone (#125).
     */
    modelsOf(tag: string): ReadonlySet<string> | null {
        const entry = this.map.get(tag);
        if (!entry) return null;
        if (entry.source === 'ui') return this.libraryModels.get(tag) ?? NO_MODELS;
        try {
            const { mtimeMs } = statSync(entry.importPath);
            const cached = this.projectModels.get(entry.importPath);
            if (cached && cached.mtimeMs === mtimeMs) return cached.models;
            // Match: a `@model name` line of the script. Groups: [1]=the name
            const models = new Set([...readFileSync(entry.importPath, 'utf-8').matchAll(/^[ \t]*@model\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
            this.projectModels.set(entry.importPath, { mtimeMs, models });
            return models;
        } catch { return null; } // unreadable: its models are not known
    }

    /**
     * The `@expose`d names of a project `.pdx` declared `$signal` or `$derived` (#752) — on the element
     * each is its value, not a function — or null when the tag is not a project `.pdx`. A library
     * component is TypeScript and exposes what its `ctx.expose` writes: it is not asked.
     */
    reactiveExposedOf(tag: string): ReadonlySet<string> | null {
        const entry = this.map.get(tag);
        if (!entry || entry.source === 'ui') return null;
        try {
            const { mtimeMs } = statSync(entry.importPath);
            const cached = this.projectReactiveExposed.get(entry.importPath);
            if (cached && cached.mtimeMs === mtimeMs) return cached.names;
            const text = readFileSync(entry.importPath, 'utf-8');
            // Match: an `@expose a, b;` line of the script. Groups: [1]=the list of names
            const exposed = [...text.matchAll(/^[ \t]*@expose\s+([^;\n]+)/gm)].flatMap(m => m[1].split(',').map(n => n.trim()));
            // Match: `let|const|var name[: T] = $signal` / `$derived`. Groups: [1]=the name
            const reactive = new Set([...text.matchAll(/\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*\$(?:signal|derived)\b/g)].map(m => m[1]));
            const names = new Set(exposed.filter(n => reactive.has(n)));
            this.projectReactiveExposed.set(entry.importPath, { mtimeMs, names });
            return names;
        } catch { return null; } // unreadable: what it exposes is not known
    }

    /**
     * A component's first model and the event it dispatches when written (#478), or null when it lists
     * none: the event an alpha change listener is rewritten to (`alphaOf`).
     */
    modelEventOf(tag: string): { model: string; event: string } | null {
        const first = this.modelsOf(tag)?.values().next();
        if (!first || first.done) return null;
        return { model: first.value, event: modelEventName(first.value) };
    }

    /**
     * The alpha events a library component no longer emits, how each alpha `detail.<field>` reads now,
     * and its model's event (#478) — or null when its manifest records none, or it has nothing to
     * name instead. A component with no model names one when every alpha event it recorded was
     * renamed (#289: pdx-scroll-spy's `pdx-change` is the read-only `section-change`); the first of
     * those names stands where the model's event would.
     */
    alphaOf(tag: string): AlphaEvents | null {
        const alpha = this.libraryAlpha.get(tag);
        if (!alpha) return null;
        const model = this.modelEventOf(tag);
        if (model) return { ...alpha, modelEvent: model.event };
        const renamed = alpha.renamed ?? {};
        const allRenamed = alpha.events.length > 0 && alpha.events.every((e) => e in renamed);
        return allRenamed ? { ...alpha, modelEvent: renamed[alpha.events[0]] } : null;
    }

    /**
     * The props a component requires (#130), or null when they are not known. A project `.pdx` is read
     * for its `@prop`s with no default and no `?`, again whenever the file changes; a library component
     * answers the fields its manifest marks `required` (`prop.required<T>()`).
     */
    requiredPropsOf(tag: string): ReadonlySet<string> | null {
        const entry = this.map.get(tag);
        if (!entry) return null;
        if (entry.source === 'ui') return this.libraryRequired.get(tag) ?? null;
        return this.projectDeclarations(entry.importPath)?.props ?? null;
    }

    /**
     * The typed snippets a component requires (#489), or null when they are not known: a project
     * `.pdx`'s `@slot name: (…)` without `?`, read again whenever the file changes. A library
     * component declares none yet.
     */
    requiredSlotsOf(tag: string): ReadonlySet<string> | null {
        const entry = this.map.get(tag);
        if (!entry || entry.source === 'ui') return null;
        return this.projectDeclarations(entry.importPath)?.slots ?? null;
    }

    /**
     * A component's typed snippets, each with its parameters' names in order (#492), or null when it
     * declares none or is not known: a library component's from its manifest, a project `.pdx`'s from
     * its `@slot name: (…)` lines and, for a slot without one, from the alpha `<slot name :x>` outlet
     * `pdx migrate` will rewrite — so a parent migrates in the same run whichever file comes first.
     */
    snippetParamsOf(tag: string): ReadonlyMap<string, readonly string[]> | null {
        const entry = this.map.get(tag);
        if (!entry) return null;
        if (entry.source === 'ui') return this.librarySnippets.get(tag) ?? null;
        try {
            const text = readFileSync(entry.importPath, 'utf-8');
            const analysis = analyzeScript(parseSFC(text).script?.content ?? '', entry.importPath);
            const params = new Map<string, readonly string[]>(outletSnippetParams(text) ?? []);
            for (const s of analysis.slots) if (s.signature) params.set(s.name, signatureParamNames(s.signature));
            return params.size ? params : null;
        } catch { return null; } // unreadable: its snippets are not known
    }

    /** A project .pdx's required props and snippets, from one reading of its script per change. */
    private projectDeclarations(file: string): { props: Set<string>; slots: Set<string> } | null {
        try {
            const { mtimeMs } = statSync(file);
            const cached = this.projectRequired.get(file);
            if (cached && cached.mtimeMs === mtimeMs) return cached;
            const analysis = analyzeScript(parseSFC(readFileSync(file, 'utf-8')).script?.content ?? '', file);
            // A parent sets the public name, `for` of `@prop for as htmlFor` (#1239).
            const props = new Set(analysis.props.filter(p => p.required).map(p => p.publicName ?? p.name));
            const slots = new Set(analysis.slots.filter(s => s.required).map(s => s.name));
            const declared = { mtimeMs, props, slots };
            this.projectRequired.set(file, declared);
            return declared;
        } catch { return null; } // unreadable: what it requires is not known
    }

    /**
     * Whether a project template listens to `event` on an element other than `tag` (#138): what an
     * `@event(bubbles)` of `tag` is for. Each project file is read again whenever it changes.
     */
    eventHeardAbove(event: string, tag: string): boolean {
        return this.listeners.heardAbove(event, tag, this.projectComponents().map(c => c.file));
    }

    /**
     * The props of a manifest component declared `boolean`, by declared (camelCase) name: what
     * PDX_BOOLEAN_PROP_LITERAL checks a bound literal against (#1996). Null for a tag with none.
     */
    booleanPropsOf(tag: string): ReadonlySet<string> | null {
        return this.booleanProps.get(tag) ?? null;
    }

    /**
     * The manifest components written in `.pdx` with no slot at all: content written inside one is not
     * rendered in it (PDX_CONTENT_NOT_RENDERED, #1996). A `.pdx` component's slots are read from its
     * template, so none means none; a hand-written element's manifest may leave them out, and is not here.
     */
    slotlessTags(): ReadonlySet<string> {
        return this.slotless;
    }

    /** The props of a manifest component whose value names an icon, by declared (camelCase) name. */
    iconPropsOf(tag: string): ReadonlySet<string> | null {
        return this.iconProps.get(tag) ?? null;
    }

    /**
     * The import that puts an icon on the page (`@pdxui/ui/icons/check`), or null when no component
     * package publishes an icon by that name — a name outside the set, or one of another set.
     */
    iconImport(name: string): string | null {
        return this.icons.get(name) ?? null;
    }

    /** The names of the icons the component packages publish, what PDX_UNKNOWN_ICON checks a literal name against (#1996). */
    iconNames(): ReadonlySet<string> {
        // Asked once per compiled file: built once, and again only after a package adds icons.
        if (this.iconNameSet?.size !== this.icons.size) this.iconNameSet = new Set(this.icons.keys());
        return this.iconNameSet;
    }

    /**
     * The module whose `defineIcons` puts an imported icon on the page (`@pdxui/ui/icon/icon-map`),
     * published by the package that publishes the icons, or null when none does. The map's module, not
     * pdx-icon's (#1264): registering the icons a page imports needs no component.
     */
    iconDefiner(): string | null {
        return this.iconDefinerPath;
    }

    /**
     * The module whose `installUiLocales` loads the library's strings in the app's language
     * (`@pdxui/ui/locales`, #1684): the first package that exports `./locales`, or null when none does.
     */
    uiLocales(): string | null {
        return this.uiLocalesPath;
    }

    /**
     * Reads the design package's class → stylesheet map from the project at `root` (#1564): what
     * `classSheets` answers. A project without the package has none, and nothing is imported from it.
     */
    registerClassSheets(root?: string): void {
        this._classSheets = loadClassSheets(root);
    }

    /** Every place a package's component writes a class built from the bare `pdx-` prefix, as the packages say. */
    classProducers(): readonly ClassProducer[] {
        return this._classProducers;
    }

    /** The parts `tag` draws for certain when the markup writes an attribute (part-imports.ts), if it declares any. */
    partsOf(tag: string): readonly MarkupPart[] | undefined {
        return this._markupParts.get(tag);
    }

    /** The tags a form draws a field of `type` with, when a package says and every one resolves. */
    formControlsOf(type: string): readonly string[] | undefined {
        const tags = this._formControls.get(type);
        return tags && tags.every((tag) => this.map.has(tag)) ? tags : undefined;
    }

    /** The tags an inline edit of `type` draws its editor with (none for a native input), when a package says. */
    inlineEditorsOf(type: string): readonly string[] | undefined {
        const tags = this._inlineEditors.get(type);
        return tags && tags.every((tag) => this.map.has(tag)) ? tags : undefined;
    }

    /** The class → stylesheet map `registerClassSheets` read, or null before it, or when there is none. */
    get classSheets(): ClassSheets | null {
        return this._classSheets;
    }

    /**
     * The component packages the project depends on (see `componentPackages`): each one's manifest
     * → tag→import map, plus each component's settable props and prop enums. Returns how many
     * components it registered.
     */
    registerComponentPackages(root?: string): number {
        let count = 0;
        for (const pkg of componentPackages(root)) {
            const added = this._registerManifestPackage(pkg);
            if (added > 0 && !this._packages.includes(pkg.name)) this._packages.push(pkg.name);
            count += added;
        }
        return count;
    }

    /**
     * The component packages, then @pdxui/ui's exports when none has a manifest (an older ui build).
     * Returns true if a manifest registered at least one component. The name says "the library's
     * components", and the library is every component package.
     */
    registerUiManifest(root?: string): boolean {
        return this.registerComponentPackages(root) > 0;
    }

    /**
     * Where an unresolved tag was looked for: the component packages, then the project folders —
     * what PDX_UNRESOLVED_COMPONENT's hint names, so a package that was not found is visible.
     */
    get searched(): string[] {
        return [...this._packages, ...this._projectDirs.map(d => `${d}/`)];
    }

    /**
     * One component package's manifest → tag→import map PLUS each component's prop enums (so the
     * compiler can validate enum attributes and offer dropdowns/IntelliSense). The public subpath is
     * resolved from package.json `exports` by matching each module's source file, so it stays correct
     * for nested/renamed exports. The manifest's real `tagName` is authoritative — more accurate than
     * deriving `pdx-<exportName>`. A tag another package registered first keeps its first owner.
     */
    private _registerManifestPackage(pkg: ComponentPackage): number {
        let manifest: { modules?: ManifestModule[] };
        try {
            manifest = JSON.parse(readFileSync(pkg.manifest, 'utf-8'));
        } catch { return 0; } // unreadable manifest → this package contributes nothing
        // The parts its components draw for certain when the markup says so (part-imports.ts). A tag
        // another package declared first keeps its first owner, as its registration does.
        for (const [type, tags] of loadInlineEditors(pkg.manifest) ?? []) {
            if (!this._inlineEditors.has(type)) this._inlineEditors.set(type, tags);
        }
        for (const [type, tags] of loadFormControls(pkg.manifest) ?? []) {
            if (!this._formControls.has(type)) this._formControls.set(type, tags);
        }
        for (const [tag, parts] of loadMarkupParts(pkg.manifest) ?? []) {
            if (!this._markupParts.has(tag)) this._markupParts.set(tag, parts);
        }
        for (const producer of loadClassProducers(pkg.manifest)) {
            if (!this._classProducers.some((known) => known.tag === producer.tag && known.sink === producer.sink)) this._classProducers.push(producer);
        }

        // Index every export TARGET file → its subpath name (condition-independent: src|dist + ext
        // are normalised away), so a manifest module's `src/x/pdx-x.ts` path maps to "@pdxui/ui/x".
        const targetToName = new Map<string, string>();
        const exportsMap = typeof pkg.pkg.exports === 'object' && pkg.pkg.exports ? pkg.pkg.exports : {};
        for (const [subpath, def] of Object.entries(exportsMap)) {
            if (subpath === '.' || subpath === './package.json' || subpath === './manifest') continue;
            const name = subpath.replace(/^\.\//, '');
            if (pkg.name === '@pdxui/ui' && name.endsWith('/basic')) continue;
            for (const target of exportTargets(def)) {
                targetToName.set(normalizeModulePath(target), name);
            }
        }
        this._registerIconModules(pkg, exportsMap as Record<string, unknown>);
        // The library's languages (#1684): the first package that publishes them owns the call.
        if (!this.uiLocalesPath && Object.hasOwn(exportsMap, './locales')) this.uiLocalesPath = `${pkg.name}/locales`;

        let count = 0;
        for (const mod of manifest.modules || []) {
            const decl = (mod.declarations || [])[0];
            if (!decl || !decl.tagName || !mod.path) continue;
            if (this.map.has(decl.tagName)) continue;
            const name = targetToName.get(normalizeModulePath(mod.path));
            if (!name) continue; // module has no public export → not auto-importable
            this.map.set(decl.tagName, {
                tag: decl.tagName,
                importPath: `${pkg.name}/${name}`,
                ...(pkg.name === '@pdxui/ui' && exportsMap['./' + name + '/basic']
                    ? { basicFormPath: pkg.name + '/' + name + '/basic' } : {}),
                source: 'ui',
            });
            const propEnums = new Map<string, string[]>();
            const settable = new Set<string>();
            const iconProps = new Set<string>();
            const booleans = new Set<string>();
            const methods = new Set<string>();
            const required = new Set<string>();
            for (const member of decl.members || []) {
                // What the component exposes to be called (#140): its invoker commands.
                if (member.kind === 'method') methods.add(member.name);
                if (member.kind !== 'field') continue;
                if (!member.readonly) settable.add(member.name);
                if (member.required) required.add(member.name);
                if (member.iconName) iconProps.add(member.name);
                if (member.type?.text === 'boolean') booleans.add(member.name);
                const vals = parseEnumUnion(member.type?.text);
                if (vals) propEnums.set(member.name, vals);
            }
            if (propEnums.size) this.enums.set(decl.tagName, propEnums);
            if (iconProps.size) this.iconProps.set(decl.tagName, iconProps);
            if (booleans.size) this.booleanProps.set(decl.tagName, booleans);
            if (mod.path.endsWith('.pdx') && !(decl.slots ?? []).length) this.slotless.add(decl.tagName);
            if (required.size) this.libraryRequired.set(decl.tagName, required);
            // The models the component declares (#124), as the manifest generator lists them.
            if (decl.models && decl.models.length > 0) this.libraryModels.set(decl.tagName, new Set(decl.models));
            // The alpha events it no longer emits, and how their detail reads now (#478).
            if (decl.alphaEvents && decl.alphaEvents.length > 0) {
                this.libraryAlpha.set(decl.tagName, {
                    events: [...decl.alphaEvents], detail: { ...(decl.alphaDetail ?? {}) },
                    ...(decl.alphaCommit ? { commit: decl.alphaCommit } : {}),
                    ...(decl.alphaRename ? { renamed: { ...decl.alphaRename } } : {}),
                });
            }
            // Its typed snippets, by their parameters' names (#492: what `pdx migrate` maps `let:` to).
            const snippets = new Map((decl.slots ?? []).filter((s) => s.signature).map((s) => [s.name, signatureParamNames(s.signature!)] as const));
            if (snippets.size) this.librarySnippets.set(decl.tagName, snippets);
            this.props.set(decl.tagName, settable);
            this.methods.set(decl.tagName, methods);
            // The attributes it reads (#1957): those the manifest lists, which name a hand-written
            // element's observed ones (`pdx-link`'s `active-class`); a form-associated element's `name`
            // and `form`, which the form reads; and those its stylesheet selects (`pdx-row[gap]`).
            const attributes = new Set<string>((decl.attributes ?? []).map((a) => a.name.toLowerCase()));
            if (decl.formAssociated) { attributes.add('name'); attributes.add('form'); }
            for (const name of STYLED_ATTRIBUTES[decl.tagName] ?? []) attributes.add(name);
            this.attributes.set(decl.tagName, attributes);
            count++;
        }
        return count;
    }

    /**
     * The icons a package publishes one module each, under `./icons/*` (#47): the files its pattern
     * matches on disk, from the first target whose folder is there — dist in an installed package,
     * the sources in the workspace. A name another package registered first keeps its first owner.
     */
    private _registerIconModules(pkg: ComponentPackage, exportsMap: Record<string, unknown>): void {
        const def = exportsMap['./icons/*'];
        if (!def) return;
        // The map the icons are handed to travels with them: the first package that publishes both owns it.
        if (!this.iconDefinerPath && exportsMap['./icon/icon-map']) this.iconDefinerPath = `${pkg.name}/icon/icon-map`;
        for (const target of exportTargets(def)) {
            // Match: a target pattern `dir/*.ext`. Groups: [1]=dir [2]=extension. `.d.ts` is types, not code.
            const m = target.match(/^(.*)\/\*(\.(?:js|mjs|ts))$/);
            if (!m || target.endsWith('.d.ts')) continue;
            const dir = join(pkg.dir, m[1]);
            if (!existsSync(dir)) continue;
            for (const file of readdirSync(dir)) {
                if (!file.endsWith(m[2]) || file.endsWith('.d.ts')) continue;
                const name = file.slice(0, -m[2].length);
                if (!this.icons.has(name)) this.icons.set(name, `${pkg.name}/icons/${name}`);
            }
            return;
        }
    }

    /**
     * Scan @pdxui/ui package.json exports to build tag→import map.
     * Convention: export "./button" → tag "pdx-button" → import "@pdxui/ui/button"
     */
    registerUiPackage(root?: string): void {
        const uiPkg = this._locateUiPackageJson(root);
        if (uiPkg) {
            try {
                const pkg = JSON.parse(readFileSync(uiPkg, 'utf-8'));
                if (pkg.exports && typeof pkg.exports === 'object') {
                    for (const subpath of Object.keys(pkg.exports)) {
                        if (subpath === '.') continue;
                        // "./button" → "button", "./input-group" → "input-group"
                        const name = subpath.replace(/^\.\//, '');

                        // Determine tag from export path
                        let tag: string;
                        if (name.includes('/')) {
                            // Nested export: "./icon/pdx-icon" → check if last segment is a pdx-* component
                            const lastSegment = name.split('/').pop()!;
                            if (!lastSegment.startsWith('pdx-')) continue; // skip non-component nested exports
                            tag = lastSegment;
                        } else {
                            tag = `pdx-${name}`;
                        }
                        this.map.set(tag, {
                            tag,
                            importPath: `@pdxui/ui/${name}`,
                            source: 'ui',
                        });
                    }
                }
            } catch { /* skip malformed package.json */ }
        }
    }

    /**
     * Find @pdxui/ui's package.json in BOTH layouts:
     *  • external consumer — installed in node_modules (resolved from the project root, pnpm-safe);
     *  • monorepo — the packages/ui sibling, found by walking up from the compiler.
     */
    private _locateUiPackageJson(root?: string): string | undefined {
        if (root) {
            // 1. Node resolution of the manifest (works once @pdxui/ui exports "./package.json").
            try {
                const require = createRequire(join(root, 'package.json'));
                return require.resolve('@pdxui/ui/package.json');
            } catch { /* older ui without the export — try the direct path next */ }
            // 2. Direct node_modules path. With pnpm this is a symlink into the store, so a plain
            //    existsSync on the manifest resolves it without needing it to be in "exports".
            const direct = join(root, 'node_modules', '@pdxui', 'ui', 'package.json');
            if (existsSync(direct)) return direct;
        }
        // 3. Monorepo: walk up from the compiler to find the packages/ui sibling.
        let dir = moduleDir();
        for (let i = 0; i < 6; i++) {
            const uiPkg = join(dir, 'packages', 'ui', 'package.json');
            if (existsSync(uiPkg)) return uiPkg;
            dir = dirname(dir);
        }
        return undefined;
    }

    /**
     * Scan project directories for .pdx files and register as components.
     * Convention: user-card.pdx → tag "pdx-user-card" → import relative path
     *
     * The one scan rule, for the build, `pdx check` and the editor alike (`projectComponents` says which
     * directories, #1746): `src/` and `pages/`, PLUS the directories passed in (`pdx({ components })`), relative to
     * the root or absolute. One rule, so a component cannot resolve in one and not the other.
     */
    registerProjectComponents(rootDir: string, scanDirs: string[] = [], prefix: string = DEFAULT_TAG_PREFIX, previous?: ComponentResolver): void {
        this._prefix = prefix;
        this._root = rootDir;
        const dirs =[...new Set([join(rootDir, 'src'), join(rootDir, 'pages'), ...scanDirs.map(d => resolve(rootDir, d))])];
        this._projectDirs = dirs.map(d => normalizePath(relative(rootDir, d)) || '.');

        // A rescan REPLACES this scan's findings. The dev server calls this again whenever a `.pdx`
        // appears, and without the reset every repeat would add another copy of the same
        // collision: two files claiming one tag would report it three times after two scans.
        this._collisions = [];

        for (const dir of dirs) {
            if (!existsSync(dir)) continue;
            this._scanDir(dir, rootDir, previous);
        }
    }

    /**
     * Forget a project file the dev server saw deleted (#1877): its tag and what was read from it.
     * Whether it was a component here. A rescan after it lets a file that lost a collision to this one
     * take the tag.
     */
    forgetProjectFile(file: string): boolean {
        const path = normalizePath(file);
        let found = false;
        for (const [tag, entry] of this.map) {
            if (entry.source === 'project' && entry.importPath === path) { this.map.delete(tag); found = true; }
        }
        this.declaredTags.delete(path);
        this.projectModels.delete(path);
        this.projectReactiveExposed.delete(path);
        this.projectRequired.delete(path);
        return found;
    }

    /**
     * Generate import statements for a list of tags used in a template.
     * Only returns imports for tags that are in the registry AND not already imported.
     */
    resolveImports(usedTags: string[], existingImports: string, currentFile: string, basicForms?: ReadonlySet<string>): string[] {
        const imports: string[] = [];

        for (const tag of usedTags) {
            const entry = this.map.get(tag);
            if (!entry) continue;
            // The component that renders an internal one imports it (#1102): explicit, and only from its folder.
            if (entry.internal) continue;

            // Skip if already explicitly imported. Use an exact, quote-delimited match
            // so '@pdxui/ui/button-group' does NOT suppress '@pdxui/ui/button'.
            if (isAlreadyImported(existingImports, entry.importPath)) continue;

            // For project components: don't self-import
            if (entry.source === 'project') {
                const normalCurrent = normalizePath(currentFile);
                const normalEntry = normalizePath(entry.importPath);
                if (normalCurrent === normalEntry) continue;

                // Generate relative import from current file
                const fromDir = dirname(currentFile);
                let rel = relative(fromDir, entry.importPath).replace(/\\/g, '/');
                if (!rel.startsWith('.')) rel = './' + rel;
                imports.push(`import ${jsQuote(rel)};`);
            } else {
                const path = entry.basicFormPath && basicForms?.has(tag) ? entry.basicFormPath : entry.importPath;
                imports.push(`import ${jsQuote(path)};`);
            }
        }

        return imports;
    }

    /**
     * PDX_TAG_COLLISION_RESOLVER — two project files derive the same custom-element tag, so the
     * second one is unreachable by auto-import. Structured AND printed: the console line is what a
     * `pdx build` in a terminal shows, and the object is what a tool can read.
     */
    private _reportCollision(tag: string, winner: string, loser: string): void {
        const message = `PDX_TAG_COLLISION_RESOLVER: "${tag}" is taken by ${winner}, `
            + `so ${loser} is not auto-importable.`;
        console.warn(`[pdx] ${message}`);
        this._collisions.push({
            code: 'PDX_TAG_COLLISION_RESOLVER',
            severity: 'warn',
            message,
            hint: `Add @tag '${this._prefix}-unique-name'; to one of the two files. Until then, <${tag}> `
                + `anywhere in the project resolves to ${winner}.`,
        });
    }

    /** Quick scan of a .pdx file without full parsing: its `@tag 'name'`, and whether it is `@internal`. */
    private _detectTag(filePath: string): { tag: string | null; internal: boolean } {
        try {
            const content = readFileSync(filePath, 'utf-8');
            const match = content.match(/@tag\s+['"]([^'"]+)['"]/);
            return { tag: match ? match[1] : null, internal: declaresInternal(content) };
        } catch { return { tag: null, internal: false }; }
    }

    private _scanDir(dir: string, rootDir: string, previous?: ComponentResolver, depth = 0): void {
        if (depth > 5) return;
        try {
            const entries = readdirSync(dir);
            for (const entry of entries) {
                if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
                const fullPath = join(dir, entry);
                try {
                    const stat = statSync(fullPath);
                    if (stat.isDirectory()) {
                        this._scanDir(fullPath, rootDir, previous, depth + 1);
                    } else if (entry.endsWith('.pdx') && !entry.endsWith('.pdx.ts')) {
                        const baseName = entry.replace(/\.pdx$/, '');
                        // Skip special files (_layout, _error)
                        if (baseName.startsWith('_')) continue;
                        // Check for @tag override in script
                        // Rebuild tag ownership and collisions from the current directories/config.
                        // Carry across only facts local to an unchanged file, never the old resolver.
                        const path = normalizePath(fullPath);
                        const stamp = `${stat.ino}:${stat.size}:${stat.ctimeMs}:${stat.mtimeMs}`;
                        const prior = previous?.projectIndex.get(path);
                        const entryInfo = prior?.stamp === stamp ? prior : { ...this._detectTag(fullPath), stamp };
                        this.projectIndex.set(path, entryInfo);
                        if (previous && entryInfo === prior) {
                            const models = previous.projectModels.get(path);
                            const exposed = previous.projectReactiveExposed.get(path);
                            const required = previous.projectRequired.get(path);
                            if (models) this.projectModels.set(path, models);
                            if (exposed) this.projectReactiveExposed.set(path, exposed);
                            if (required) this.projectRequired.set(path, required);
                            this.listeners.reuse(previous.listeners, path);
                        }
                        const { tag: declaredTag, internal } = entryInfo;
                        const tag = declaredTag ?? deriveTag(normalizePath(fullPath), tagPrefixFor(fullPath, this._prefix, rootDir));
                        this.declaredTags.set(normalizePath(fullPath), declaredTag);
                        // Don't overwrite @pdxui/ui entries — library takes precedence
                        if (this.map.has(tag)) {
                            const existing = this.map.get(tag)!;
                            if (existing.source === 'ui') continue;
                            // The SAME file, seen again: a rescan, not a collision. Without this the
                            // second scan would announce `"pdx-x" is taken by src/x.pdx, so src/x.pdx is
                            // not auto-importable` — nonsense, and one such line per component every
                            // time a new file appears.
                            if (existing.importPath === normalizePath(fullPath)) continue;
                            // Project collision: report but don't overwrite (first wins)
                            this._reportCollision(tag, existing.importPath, normalizePath(fullPath));
                            continue;
                        }
                        this.map.set(tag, {
                            tag,
                            importPath: normalizePath(fullPath),
                            source: 'project',
                            ...(internal ? { internal: true as const } : {}),
                        });
                    }
                } catch { /* skip unreadable */ }
            }
        } catch { /* skip unreadable dir */ }
    }
}

function normalizePath(p: string): string {
    return p.replace(/\\/g, '/');
}

/**
 * Whether `importPath` already appears as an exact quoted module specifier in the
 * existing import block. Exact (quote-delimited) so a longer path that merely
 * contains a shorter one (e.g. '@pdxui/ui/button-group' vs '.../button')
 * does NOT count as a match.
 */
function isAlreadyImported(existingImports: string, importPath: string): boolean {
    const esc = importPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const quoted = new RegExp(`['"\`]${esc}['"\`]`);
    // A STATIC import DECLARATION only. A dynamic `import('@pdxui/ui/chart')` — which a
    // `@defer` block emits for what it renders — names the same path and is not the same
    // thing: counting it would suppress the static import a component rendered OUTSIDE the defer
    // still needs, and that component would never be registered.
    return existingImports.split('\n').some((line) => {
        const trimmed = line.trimStart();
        if (!trimmed.startsWith('import')) return false;
        // `import x`, `import '…'`, `import{…}` — but not `import(`.
        if (trimmed.startsWith('import(')) return false;
        return quoted.test(line);
    });
}

// ─── Manifest-driven resolution helpers ──────────────────────────────────────

interface ManifestMember { kind?: string; name: string; readonly?: boolean; iconName?: boolean; required?: boolean; type?: { text?: string } }
interface ManifestDeclaration {
    tagName?: string; members?: ManifestMember[]; models?: string[]; slots?: { name: string; signature?: string }[];
    attributes?: { name: string }[]; formAssociated?: boolean;
    alphaEvents?: string[]; alphaDetail?: Record<string, string>; alphaCommit?: string; alphaRename?: Record<string, string>;
}
interface ManifestModule { path?: string; declarations?: ManifestDeclaration[] }

/** Collect every string leaf (file target) of a package.json `exports` entry. */
function exportTargets(def: unknown): string[] {
    if (typeof def === 'string') return [def];
    if (def && typeof def === 'object') {
        return Object.values(def as Record<string, unknown>).flatMap(exportTargets);
    }
    return [];
}

/**
 * Normalise an export target / manifest module path → `dir/file` (drop ./, leading src|dist, ext).
 * A `.pdx` source and the `.js` the library build makes of it are one module (#1004).
 */
function normalizeModulePath(p: string): string {
    return p
        .replace(/^\.?\//, '')
        .replace(/^(src|dist)\//, '')
        .replace(/\.(d\.ts|ts|pdx|js|mjs|cjs)$/, '');
}

/**
 * Parse a string-literal union type (`'a' | 'b' | 'c'`) into its values, or null when the text is
 * not a closed union of string literals (e.g. `String`, `string | number`, `'a' | string`).
 */
function parseEnumUnion(typeText?: string): string[] | null {
    if (!typeText || !typeText.includes('|')) return null;
    const parts = typeText.split('|').map(s => s.trim());
    if (parts.length < 2) return null;
    const vals: string[] = [];
    for (const part of parts) {
        const m = part.match(/^['"]([^'"]*)['"]$/);
        if (!m) return null;
        vals.push(m[1]);
    }
    return vals;
}
