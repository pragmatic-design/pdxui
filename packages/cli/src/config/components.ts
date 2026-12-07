// Where a project's components are declared: the compiler's rule (`projectComponents`, #1743), the one
// the editor follows too (#1746). The CLI hands it its own Vite and the pdx.config.ts it has loaded.

import type { ResolvedConfig } from './schema';
import { projectComponents as compilerProjectComponents, type ProjectComponents } from '@pdxui/compiler';

/** The component folders and the prefix the build of the project at `resolved.cwd` uses. */
export async function projectComponents(resolved: ResolvedConfig): Promise<ProjectComponents> {
    const vite = await import('vite');
    return compilerProjectComponents(vite, resolved.cwd, { components: resolved.components, prefix: resolved.prefix });
}
