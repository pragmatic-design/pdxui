// Where a project's components are declared: the one answer for every command (#1743).
//
// A project whose Vite config registers pdx() is built by that plugin, and `pdx build` and `pdx dev`
// add none of their own (#197): its `components` and `prefix` are the ones that count, and
// pdx.config.ts's are not read. A project with no such config is built by the CLI's own pdx(), which
// takes them from pdx.config.ts. The check resolves tags from the same place the build does.

import type { ResolvedConfig } from './schema';
import { configPdxComponents } from '../utils/vite-config';

/** A project's component folders (absolute, besides src/ and pages/) and its tag prefix. */
export interface ProjectComponents {
    dirs: string[];
    prefix: string;
}

/** The component folders and the prefix the build of the project at `resolved.cwd` uses. */
export async function projectComponents(resolved: ResolvedConfig): Promise<ProjectComponents> {
    const vite = await import('vite');
    const own = await configPdxComponents(vite, resolved.cwd, { command: 'build', mode: 'production' });
    return own ?? { dirs: [resolved.components], prefix: resolved.prefix };
}
