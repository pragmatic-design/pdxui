declare module '@pdxui/ui/all';
declare module 'virtual:pdx-samples' {
    type Example = { source: string; files: { name: string; value: string; language: string }[] };
    const catalog: Map<string, () => Promise<{ default: Map<string, Example> }>>;
    export default catalog;
}
declare module 'virtual:pdx-sample-imports' {
    const imports: Map<string, () => Promise<unknown>>;
    export default imports;
}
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
declare module 'virtual:pdx-search-symbols' {
    const symbols: [string, string[], string[]][];
    export default symbols;
}
declare module 'virtual:pdx-component-index' {
    const groups: { category: string; items: { tagName: string; icon: string; summary: string }[] }[];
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
