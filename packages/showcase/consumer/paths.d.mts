// The types of paths.mjs, for the Playwright config and spec that import it without `allowJs`. The
// module is the source; keep the two in step.

/** This folder: the apps' sources. */
export const here: string;
/** The repository. */
export const repo: string;
/** The folder the apps are installed in: outside the workspace, so nothing resolves through it. */
export function consumerRoot(): string;
/** Each app, and the port its dev server takes. */
export const APPS: readonly { name: string; port: number }[];
/** Each app served from its production build (`vite preview` of its `dist/`), and its port. */
export const BUILT_APPS: readonly { name: string; port: number }[];
