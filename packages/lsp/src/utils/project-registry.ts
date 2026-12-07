// Project Registry — what a document's PROJECT knows: its component packages' manifests, and its
// own .pdx components, through the compiler's resolver.
//
// Resolved per document, from the project the file belongs to, never from the editor's folder:
// a folder opened on one app of a monorepo, an app in `apps/web/` below the folder, two apps on
// different library versions — each document sees the components its own project resolves, which
// are the ones its build will import. Cached per project root; a rescan clears the cache.

import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { ComponentResolver, type ProjectComponents } from '@pdxui/compiler';
import { loadProjectComponents } from './project-components-source';
import { loadManifest, type ManifestComponent } from './manifest-index';
import type { ComponentEntry } from './project-scanner';
import { describeProjectComponent } from './project-components';

export interface ProjectRegistry {
    /** The project root: the nearest folder with a package.json or a vite.config. */
    root: string;
    /** The compiler's resolver over the project: component packages, then src/, pages/ and the build's folders. */
    resolver: ComponentResolver;
    /** tag → its manifest entry, from every component package. */
    manifest: Map<string, ManifestComponent>;
    /** The project's own .pdx components — the resolver's, so the build and the editor agree. */
    components: ComponentEntry[];
    /**
     * A tag's props, events and slots: its manifest entry for a library component, its analysed
     * .pdx for a project one. Undefined for a tag the project does not know.
     */
    describe(tag: string): ManifestComponent | undefined;
}

/** What marks a project root: where its package.json is, or where Vite runs from. */
const ROOT_MARKERS = ['package.json', 'vite.config.ts', 'vite.config.js', 'vite.config.mjs', 'vite.config.mts'];

/**
 * The project a file belongs to: the nearest folder above it that holds a package.json or a
 * vite.config — the root the build resolves components from. `fallback` (the editor's folder) when
 * no folder above has either.
 */
export function projectRootOf(filePath: string, fallback: string): string {
    let dir = dirname(filePath);
    for (;;) {
        if (ROOT_MARKERS.some(m => existsSync(join(dir, m)))) return dir;
        const parent = dirname(dir);
        if (parent === dir) return fallback;
        dir = parent;
    }
}

/**
 * Build the registry of the project at `root`. `declared` is where its build declares its component
 * folders and its prefix (#1746); without it, src/ and pages/ under the default prefix.
 */
export function buildRegistry(root: string, declared?: ProjectComponents | null): ProjectRegistry {
    const resolver = new ComponentResolver();
    if (!resolver.registerUiManifest(root)) resolver.registerUiPackage(root);
    resolver.registerProjectComponents(root, declared?.dirs ?? [], declared?.prefix);
    const components: ComponentEntry[] = [];
    for (const tag of resolver.tags) {
        const entry = resolver.resolve(tag);
        if (entry?.source === 'project') components.push({ tag, filePath: entry.importPath });
    }
    const manifest = loadManifest(root);
    // Project components are analysed on first use, not at build: most are never hovered.
    const described = new Map<string, ManifestComponent | null>();
    const describe = (tag: string): ManifestComponent | undefined => {
        const fromManifest = manifest.get(tag);
        if (fromManifest) return fromManifest;
        if (!described.has(tag)) {
            const entry = components.find(c => c.tag === tag);
            described.set(tag, entry ? describeProjectComponent(tag, entry.filePath) : null);
        }
        return described.get(tag) ?? undefined;
    };
    return { root, resolver, manifest, components, describe };
}

/** Where a project's build declares its components; null when it cannot be read and the defaults hold. */
export type ComponentsLoader = (root: string) => Promise<ProjectComponents | null>;

/**
 * Registries by project root, built on first use.
 *
 * Where a project declares its components is read from its Vite config or pdx.config.ts, which loading
 * is asynchronous: `ready(root)` resolves once it is read, and a handler that answers about components
 * awaits it. Read once per root, and again after `forgetConfigs()`, when one of those files changed.
 */
export class ProjectRegistries {
    private byRoot = new Map<string, ProjectRegistry>();
    private loading = new Map<string, Promise<ProjectComponents | null>>();
    private loaded = new Map<string, ProjectComponents | null>();

    /** Where a load that failed is told: the project's registry keeps the defaults. */
    onLoadError: (root: string, error: unknown) => void = (root, error) => {
        console.error(`[pdx-lsp] ${root}: cannot read where the project declares its components, src/ and pages/ assumed.`, error);
    };

    constructor(private readonly load: ComponentsLoader = loadProjectComponents) {}

    /** The registry of the project `filePath` belongs to. */
    forFile(filePath: string, fallback: string): ProjectRegistry {
        return this.forRoot(projectRootOf(filePath, fallback));
    }

    /**
     * The registry of the project at `root`: with the defaults until `ready(root)` has resolved, which
     * this does not start — the caller that needs the build's folders awaits it first.
     */
    forRoot(root: string): ProjectRegistry {
        let reg = this.byRoot.get(root);
        if (!reg) {
            reg = buildRegistry(root, this.loaded.get(root));
            this.byRoot.set(root, reg);
        }
        return reg;
    }

    /** Resolves once the project at `root` has read where its build declares its components. */
    ready(root: string): Promise<void> {
        let pending = this.loading.get(root);
        if (!pending) {
            const load = this.load(root).catch((error: unknown) => {
                this.onLoadError(root, error);
                return null;
            });
            pending = load.then((components) => {
                // A config that changed while this one loaded started a newer load: that one counts.
                if (this.loading.get(root) === pending) {
                    this.loaded.set(root, components);
                    this.byRoot.delete(root);
                }
                return components;
            });
            this.loading.set(root, pending);
        }
        return pending.then(() => undefined);
    }

    /**
     * Null when the project at `root` has read where its build declares its components; else the wait
     * until it has, which this starts. A handler answers at once in the first case, as it did before.
     */
    pending(root: string): Promise<void> | null {
        return this.loaded.has(root) ? null : this.ready(root);
    }

    /** Forget every registry: the next request rebuilds from disk, with the folders already read. */
    clear(): void {
        this.byRoot.clear();
    }

    /** A Vite config or a pdx.config changed: read again where every project declares its components. */
    forgetConfigs(): void {
        this.loading.clear();
        this.loaded.clear();
        this.byRoot.clear();
    }
}
