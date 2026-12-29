declare module '@pdxui/ui/all';
// Every component package's manifest, read at build time by lib/component-manifests-plugin.ts.
declare module 'virtual:pdx-component-manifests' {
    export const details: Record<string, () => Promise<{ default: import('./lib/manifest').CemDecl }>>;
    const declarations: import('./lib/manifest').CemSummary[];
    export default declarations;
}
declare module 'virtual:pdx-ui-count' {
    const count: number;
    export default count;
}
declare module 'virtual:pdx-component-index' {
    const groups: { category: string; items: { tagName: string; summary: string }[] }[];
    export default groups;
}

declare module 'virtual:pdx-index-icons' {
    const icons: Record<string, string>;
    export default icons;
}
declare module 'virtual:pdx-frame-loaders' {
    export { default } from 'virtual:pdx-playground-loaders';
}
declare module 'virtual:pdx-playground-loaders' {
    const loaders: Record<string, () => Promise<unknown>>;
    export default loaders;
}
