// Where a project's components are declared: the one rule `pdx check` and the editor follow (#1743,
// #1746), so a tag resolves in both as it does in the build.
//
// A project whose Vite config registers pdx() is built by that plugin, and `pdx build` and `pdx dev`
// add none of their own (#197): its `components` and `prefix` are the ones that count, and
// pdx.config.ts's are not read. A project with no such config is built by the CLI's own pdx(), which
// takes them from pdx.config.ts.
//
// Vite is the caller's: the compiler has it as a peer, the CLI imports its own, and the language server
// has none of its own and loads the project's.

import { existsSync } from 'fs';
import { resolve } from 'path';
import type { ConfigEnv, PluginOption } from 'vite';
import { DEFAULT_TAG_PREFIX } from './compiler/tag-prefix';
import type { PdxPluginApi } from './plugin';

/** The name the compiler's Vite plugin registers under (plugin.ts). */
export const PDX_PLUGIN_NAME = 'pragmatic-pdx';

/** The component folder pdx.config.ts names when it names none. */
export const DEFAULT_COMPONENTS_DIR = 'src/components';

/** The part of Vite this module uses. */
export type ViteConfigLoader = Pick<typeof import('vite'), 'loadConfigFromFile'>;

/** A project's component folders (absolute, besides src/ and pages/) and its tag prefix. */
export interface ProjectComponents {
    dirs: string[];
    prefix: string;
}

/** What pdx.config.ts says about components: its `components` folder and its `prefix`. */
export interface PdxConfigComponents {
    components?: string;
    prefix?: string;
}

/** The environment the rule loads a config in: the build's, since it answers what the build uses. */
const BUILD_ENV: ConfigEnv = { command: 'build', mode: 'production' };

/** Every plugin in a `plugins` option, arrays flattened and promises awaited; falsy entries dropped. */
async function flatten(option: PluginOption | PluginOption[] | undefined): Promise<{ name?: string; api?: unknown }[]> {
    const value = await option;
    if (!value) return [];
    if (Array.isArray(value)) return (await Promise.all(value.map((v) => flatten(v)))).flat();
    return [value as { name?: string; api?: unknown }];
}

/**
 * The plugins the Vite config Vite would load from `root` registers (`configFile` names another file),
 * and that config's Vite root; null when there is no config file.
 */
export async function viteConfigPlugins(
    vite: ViteConfigLoader,
    root: string,
    env: ConfigEnv,
    configFile?: string,
): Promise<{ plugins: { name?: string; api?: unknown }[]; viteRoot: string } | null> {
    const loaded = await vite.loadConfigFromFile(env, configFile, root, 'silent');
    if (!loaded) return null;
    return { plugins: await flatten(loaded.config.plugins), viteRoot: resolve(root, loaded.config.root ?? '.') };
}

/**
 * The component folders and the prefix of the pdx plugin the Vite config at `root` registers, the
 * folders made absolute against that config's Vite root; null when there is no config file or it
 * registers no pdx plugin.
 */
export async function viteConfigComponents(vite: ViteConfigLoader, root: string): Promise<ProjectComponents | null> {
    const config = await viteConfigPlugins(vite, root, BUILD_ENV);
    const plugin = config?.plugins.find((p) => p?.name === PDX_PLUGIN_NAME);
    const api = plugin?.api as PdxPluginApi | undefined;
    if (!config || !api) return null;
    return { dirs: api.components.map((d) => resolve(config.viteRoot, d)), prefix: api.prefix };
}

/** pdx.config.ts's `components` and `prefix` with their defaults, the folder absolute against `root`. */
export function pdxConfigComponents(root: string, config: PdxConfigComponents): ProjectComponents {
    return { dirs: [resolve(root, config.components ?? DEFAULT_COMPONENTS_DIR)], prefix: config.prefix ?? DEFAULT_TAG_PREFIX };
}

/**
 * The `components` and `prefix` of the pdx.config.ts (or .js) at `root`, loaded through Vite; empty when
 * there is none. For a caller that has not loaded the file itself: the CLI has, through its own loader.
 */
export async function readPdxConfigComponents(vite: ViteConfigLoader, root: string): Promise<PdxConfigComponents> {
    const file = ['pdx.config.ts', 'pdx.config.js'].map((f) => resolve(root, f)).find((f) => existsSync(f));
    if (!file) return {};
    const loaded = await vite.loadConfigFromFile(BUILD_ENV, file, root, 'silent');
    const config = loaded?.config as PdxConfigComponents | undefined;
    return { components: config?.components, prefix: config?.prefix };
}

/**
 * The component folders and the prefix the build of the project at `root` uses: the Vite config's
 * pdx() when it registers one, else `pdxConfig`, what that project's pdx.config.ts says.
 */
export async function projectComponents(vite: ViteConfigLoader, root: string, pdxConfig: PdxConfigComponents): Promise<ProjectComponents> {
    return (await viteConfigComponents(vite, root)) ?? pdxConfigComponents(root, pdxConfig);
}
