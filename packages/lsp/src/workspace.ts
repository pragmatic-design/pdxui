// The workspace the language server answers about: its projects, their TypeScript services, the
// projection of each open document, and the files a cross-file request reads. The handlers in
// `capabilities/` take it as a parameter; `server.ts` owns the one instance.

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import type { TextDocument } from 'vscode-languageserver-textdocument';

import { getAnalysis, setAnalyzeOptions } from './document-manager';
import { PdxTsService } from './utils/ts-service';
import { buildVirtualFile, type VirtualFile } from './utils/virtual-file';
import type { SnippetType } from './utils/template-projection';
import { scanWorkspace, scanTagHostFiles, type TranslationKeys } from './utils/project-scanner';
import { analyzeDocument } from './utils/compiler-bridge';
import { ProjectRegistries, projectRootOf, type ProjectRegistry } from './utils/project-registry';
import { pathToUri } from './utils/uri';
import { isSelfContainedType } from './utils/payload-type';
import type { WorkspaceFile } from './capabilities/references';

// The prop types that are "safe" to type-check in literal bindings: primitives and unions
// of string literals. Complex types (objects, functions, generics) → null: they cannot be
// parsed as an annotation, and they are a source of false positives.
const SAFE_PROP_TYPE = /^(string|number|boolean|(?:'[^']*'(?:\s*\|\s*'[^']*')*))$/;

// A field type the host type takes as written: primitives, `null`, `undefined`, string and number
// literals, and unions of them. Anything else is `any` there: a type that cannot be parsed alone, or a
// false error no cast in a template could answer.
// Groups: none
const HOST_FIELD_TYPE = /^(?:string|number|boolean|null|undefined|'[^']*'|-?\d+(?:\.\d+)?)(?:\s*\|\s*(?:string|number|boolean|null|undefined|'[^']*'|-?\d+(?:\.\d+)?))*$/;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * The type of a component's element, as a handler reads it on `$event.currentTarget` (#479):
 * `HTMLElement` with each field (a prop, a model) and each method the manifest lists — a text field's
 * commit is a native `change` on the host, read as `$event.currentTarget.value`. Null when the
 * manifest lists no member.
 */
function hostTypeOf(comp: NonNullable<ReturnType<ProjectRegistry['describe']>>): string | null {
    const members = comp.members ?? [];
    if (members.length === 0) return null;
    const parts = members.filter(m => IDENTIFIER.test(m.name)).map(m => (m.kind === 'method'
        ? `${m.name}(...args: any[]): any`
        : `${m.name}: ${HOST_FIELD_TYPE.test(m.type?.trim() ?? '') ? m.type!.trim() : 'any'}`));
    return `HTMLElement & { ${parts.join('; ')} }`;
}

/**
 * The safe TS type of an attribute-prop of a component, or null. For `@name`, the type of that
 * event's `$event`: `CustomEvent<Payload>` when the component declares a self-contained payload,
 * null otherwise — the handler keeps `$event: any`. For `$host`, the type of the component's
 * element, which a handler's `$event.currentTarget` is.
 */
export function resolvePropType(registry: Pick<ProjectRegistry, 'describe'>, tag: string, attr: string): string | null {
    const comp = registry.describe(tag);
    if (!comp) return null;
    if (attr === '$host') return hostTypeOf(comp);
    // A .pdx of the project declares its events itself, so what it leaves out is `unknown`. A library
    // component is described by its manifest, which does not type an event's detail: what it cannot
    // say stays unchecked (null) rather than wrong (#122).
    const declaresItself = comp.filePath?.endsWith('.pdx') === true;
    if (attr.startsWith('@')) {
        const ev = comp.events.find(e => e.name === attr.slice(1));
        const payload = ev?.type?.trim();
        if (declaresItself && ev && !payload) return 'CustomEvent<unknown>';
        if (!payload || payload === 'void' || payload === 'CustomEvent') return null;
        const inner = /^CustomEvent<([\s\S]*)>$/.exec(payload)?.[1] ?? payload;
        return isSelfContainedType(inner) ? `CustomEvent<${inner}>` : null;
    }
    // Attributes in the template are kebab-case; in the manifest they may be
    // camelCase or kebab — compare both forms.
    const camel = attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const m = comp.attributes.find(a => a.name === attr || a.name === camel);
    const t = m?.type?.trim();
    return t && SAFE_PROP_TYPE.test(t) ? t : null;
}

/**
 * The type a `::name` binding is checked against (#124): the prop's type, when the component declares
 * it `@model`; null otherwise — a plain prop, or a component whose models are not known, is not
 * checked here (PDX_TWO_WAY_NOT_MODEL is the compiler's).
 */
export function resolveModelType(
    registry: Pick<ProjectRegistry, 'describe'> & { resolver: Pick<ProjectRegistry['resolver'], 'modelsOf'> },
    tag: string, name: string,
): string | null {
    const models = registry.resolver.modelsOf(tag);
    const flat = (s: string) => s.replace(/-/g, '').toLowerCase();
    const model = models && [...models].find(m => flat(m) === flat(name));
    return model ? resolvePropType(registry, tag, model) : null;
}

/**
 * What types a `@snippet name(…)` written in `tag` (#490): the slot's signature, the component's type
 * parameters, and the props whose type uses one of them — what TypeScript infers a parameter from.
 * Null for a slot with no signature, or a tag the project does not know: its parameters stay unchecked.
 */
export function resolveSnippetType(registry: Pick<ProjectRegistry, 'describe'>, tag: string, name: string): SnippetType | null {
    const comp = registry.describe(tag);
    const signature = comp?.slots.find(s => s.name === name)?.signature;
    if (!comp || !signature) return null;
    const generics = comp.generics ?? [];
    // Match: the name a type parameter declares, `T` in `T extends { id: string }`. Groups: [1]=the name
    const names = generics.map(g => /^\s*([A-Za-z_$][\w$]*)/.exec(g)?.[1]).filter((n): n is string => !!n);
    const uses = (type: string) => names.some(n => new RegExp(`(?<![\\w$])${n}(?![\\w$])`).test(type));
    // A library component's array prop is a field of its manifest and no attribute (#651), the very
    // prop `T` is inferred from: the fields first, by their own name, then the attributes they lack.
    const fields = (comp.members ?? []).filter(m => m.kind === 'field');
    const candidates = [...fields, ...comp.attributes.filter(a => !fields.some(f => f.name.toLowerCase() === a.name.toLowerCase()))];
    const props = candidates.filter(a => a.type && uses(a.type)).map(a => ({ name: a.name, type: a.type }));
    return { generics, props, signature };
}

/** A project's `ResolveType`: a `::name` asks for its model's type, anything else for the prop's. */
export function projectResolveType(registry: ProjectRegistry): (tag: string, attr: string) => string | null {
    return (tag, attr) => attr.startsWith('::') ? resolveModelType(registry, tag, attr.slice(2)) : resolvePropType(registry, tag, attr);
}

/** What the workspace needs of the editor's document store: the open text of a URI, if any. */
export interface OpenDocuments {
    get(uri: string): TextDocument | undefined;
}

/** The workspace's state and the questions every handler asks of it. */
export class Workspace {
    root = '';
    translations: TranslationKeys[] = [];
    pdxFiles: string[] = [];
    // TS type diagnostics (the script). ON by default; turned off by the `pdx.typeCheck` setting, sent
    // as initializationOptions `{ typeCheck: false }` and on workspace/didChangeConfiguration.
    typeCheckEnabled = true;
    // A typescript lib folder the client knows of — VS Code's own TypeScript — for a project that has none.
    tsLibHint: string | undefined;
    // The components a document can use come from ITS project, not from the editor's folder.
    readonly registries = new ProjectRegistries();
    // One TypeScript service per project, so each reads its own tsconfig.json.
    private readonly tsServices = new Map<string, PdxTsService | null>();
    // A cache of the virtual TS file per (uri → version) — it avoids reprojecting on every request.
    private readonly vfCache = new Map<string, { version: number; vf: VirtualFile }>();

    constructor(private readonly documents: OpenDocuments) {}

    /** Forget every project's TypeScript service: the next request builds it with the current hint. */
    resetTsServices(): void {
        this.tsServices.clear();
    }

    /** Forget the projection of a document the editor closed. */
    forget(uri: string): void {
        this.vfCache.delete(uri);
    }

    /**
     * The registry of the project a document belongs to: the nearest folder above it with a
     * package.json or a vite.config, the editor's folder when there is none or the URI is not a file.
     */
    registryOf(uri: string): ProjectRegistry {
        return this.registries.forRoot(this.projectRootOfUri(uri));
    }

    /**
     * Null when the project a document belongs to has read where its build declares its components
     * (#1746); else the wait until it has. A handler that answers about components waits on it, so its
     * first answer is not the defaults', and answers at once afterwards.
     */
    componentsPending(uri: string): Promise<void> | null {
        return this.registries.pending(this.projectRootOfUri(uri));
    }

    /** The root of the project a document belongs to; the editor's folder for a URI that is not a file. */
    private projectRootOfUri(uri: string): string {
        let filePath: string | null = null;
        try { filePath = fileURLToPath(uri); } catch { /* not a file: URI (untitled:, …) — the workspace's */ }
        return filePath ? projectRootOf(filePath, this.root) : this.root;
    }

    /** The TypeScript service of the project `uri` belongs to, or null when it cannot be built. */
    tsServiceOf(uri: string): PdxTsService | null {
        if (!this.root) return null;
        const root = this.registryOf(uri).root;
        if (!this.tsServices.has(root)) {
            let svc: PdxTsService | null = null;
            try { svc = new PdxTsService(root, this.tsLibHint); } catch { /* no TypeScript to load: features without types */ }
            this.tsServices.set(root, svc);
        }
        return this.tsServices.get(root) ?? null;
    }

    /** The virtual file (projected script + template) for the document, or null. */
    getVirtual(document: TextDocument): VirtualFile | null {
        const cached = this.vfCache.get(document.uri);
        if (cached && cached.version === document.version) return cached.vf;
        const { descriptor, ast } = getAnalysis(document);
        if (!descriptor?.script) return null;
        const source = document.getText();
        const tmpl = descriptor.template?.content ?? null;
        const tmplStart = tmpl ? source.indexOf(tmpl) : -1;
        const registry = this.registryOf(document.uri);
        const vf = buildVirtualFile(descriptor.script.content, descriptor.script.start, ast ?? null, tmpl, tmplStart,
            projectResolveType(registry), (tag) => this.exposedOf(registry, tag), (tag, name) => resolveSnippetType(registry, tag, name));
        this.vfCache.set(document.uri, { version: document.version, vf });
        return vf;
    }

    /** The projection of a .pdx from its text — not cached: a file read from disk has no version. */
    virtualOfText(uri: string, text: string): VirtualFile | null {
        const { descriptor, ast } = analyzeDocument(text, uri.split('/').pop() ?? 'x.pdx');
        if (!descriptor?.script) return null;
        const tmpl = descriptor.template?.content ?? null;
        const registry = this.registryOf(uri);
        return buildVirtualFile(descriptor.script.content, descriptor.script.start, ast ?? null, tmpl, tmpl ? text.indexOf(tmpl) : -1,
            projectResolveType(registry), (tag) => this.exposedOf(registry, tag), (tag, name) => resolveSnippetType(registry, tag, name));
    }

    /**
     * What a component tag exposes, for a `:ref` on it (#140): a library component's methods from its
     * manifest, a project component's `@expose` names from its .pdx — the open text if it is open.
     * Null for a tag that exposes nothing the editor can know.
     */
    private exposedOf(registry: ProjectRegistry, tag: string): readonly string[] | null {
        const methods = registry.resolver.methodsOf(tag);
        if (methods) return [...methods];
        const entry = registry.resolver.resolve(tag);
        if (entry?.source !== 'project' || !entry.importPath.endsWith('.pdx')) return null;
        try {
            const uri = pathToUri(entry.importPath);
            const text = this.documents.get(uri)?.getText() ?? readFileSync(entry.importPath, 'utf-8');
            const exposes = analyzeDocument(text, entry.importPath).analysis?.exposes;
            return exposes && exposes.length > 0 ? exposes : null;
        } catch {
            return null; // a file that cannot be read: the ref stays untyped
        }
    }

    /**
     * The workspace files for cross-file references and rename: every .pdx, and the .ts/.js/.html that
     * may name a component tag — listed here, since the client does not watch .html.
     * Open-document text is preferred over disk.
     */
    buildWorkspaceFiles(): WorkspaceFile[] {
        const files: WorkspaceFile[] = [];
        for (const filePath of [...this.pdxFiles, ...(this.root ? scanTagHostFiles(this.root) : [])]) {
            const uri = pathToUri(filePath);
            const open = this.documents.get(uri);
            try {
                files.push({ uri, content: open ? open.getText() : readFileSync(filePath, 'utf-8') });
            } catch { /* unreadable file — skip */ }
        }
        return files;
    }

    /** Rebuild the disk-derived index (translations, .pdx files) and forget every project registry. */
    rescan(): void {
        if (!this.root) return;
        const idx = scanWorkspace(this.root);
        this.translations = idx.translations;
        this.pdxFiles = idx.pdxFiles;
        this.registries.clear();
        // The components' declared props, for the bound names compile() checks: PDX_UNKNOWN_PROP and
        // PDX_PROP_NAME_CASE reach the editor as they reach `vite dev`, and their enum
        // values, for PDX_INVALID_ENUM_VALUE. The compiler's own resolver, over the
        // document's project, so a prop means here what it means to that project's build.
        setAnalyzeOptions((uri) => {
            try {
                const { resolver } = this.registryOf(uri);
                return {
                    propsOf: (tag) => resolver.propsOf(tag),
                    // The attributes it reads besides its props', for a static one (#1957).
                    attributesOf: (tag) => resolver.attributesOf(tag),
                    // The icons the packages publish, for PDX_UNKNOWN_ICON (#1996).
                    iconNames: resolver.iconNames(),
                    iconPropsOf: (tag) => resolver.iconPropsOf(tag),
                    enumValues: (tag, prop) => resolver.enumValues(tag, prop),
                    booleanPropsOf: (tag) => resolver.booleanPropsOf(tag),
                    // The components with no slot, for PDX_CONTENT_NOT_RENDERED (#1996).
                    slotlessTags: resolver.slotlessTags(),
                    // The methods a library component exposes, for PDX_COMMAND_UNKNOWN (#140).
                    methodsOf: (tag) => resolver.methodsOf(tag),
                    // The models a component declares, for PDX_TWO_WAY_NOT_MODEL (#124).
                    modelsOf: (tag) => resolver.modelsOf(tag),
                    // The alpha events a library component no longer emits, for PDX_REMOVED_FORM (#478).
                    alphaOf: (tag) => resolver.alphaOf(tag),
                    requiredPropsOf: (tag) => resolver.requiredPropsOf(tag),
                    // The typed snippets a project component requires, for PDX_SLOT_REQUIRED (#489).
                    requiredSlotsOf: (tag) => resolver.requiredSlotsOf(tag),
                    // Whether the project listens to an event above a component (#138).
                    eventHeardAbove: (event, tag) => resolver.eventHeardAbove(event, tag),
                };
            } catch {
                return {}; // a project whose packages cannot be read: the checks that need them stay off
            }
        });
    }

    /** The component package that defines `tag` in the document's project, or null for a project tag. */
    tagPackageOf(uri: string): (tag: string) => string | null {
        const { resolver, manifest } = this.registryOf(uri);
        return (tag) => {
            const entry = resolver.resolve(tag);
            if (entry?.source === 'ui') {
                const parts = entry.importPath.split('/');
                return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
            }
            return !entry && manifest.has(tag) ? 'a component package' : null;
        };
    }
}
