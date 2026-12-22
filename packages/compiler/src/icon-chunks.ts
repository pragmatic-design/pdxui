import type { Rollup } from 'vite';

// Each generated icon is also reachable by name from the lazy loader. Rollup
// therefore emits a separate chunk even for icons always drawn together.
// Group only data-only leaves that have the exact same static consumers.
// A name seen solely at runtime still costs one icon.
// The loader may also receive just one dynamic name from this group.
// Keep large galleries individually addressable.
const MAX_GROUP = 8;
const icon = /\/(?:@pdxui|packages)\/ui\/(?:src|dist)\/icon\/pragmatic\/[\w-]+\.(?:ts|js)$/;

export function iconChunks(): Rollup.GetManualChunk {
    let chunks: Map<string, string> | undefined;
    return (id, graph) => {
        if (!icon.test(id)) return;
        if (!chunks) {
            chunks = new Map();
            const groups = new Map<string, string[]>();
            for (const file of graph.getModuleIds()) {
                if (!icon.test(file)) continue;
                const info = graph.getModuleInfo(file);
                if (!info || info.isEntry || !info.importers.length || !info.dynamicImporters.length
                    || info.importedIds.length || info.dynamicallyImportedIds.length) continue;
                const key = JSON.stringify([...info.importers].sort());
                const group = groups.get(key);
                if (group) group.push(file);
                else groups.set(key, [file]);
            }
            if (!groups.size) return;
            // Rollup can already inline an entry's own icons. A manual chunk
            // there would add an extra request before first paint.
            const initial = new Set<string>();
            for (const file of graph.getModuleIds()) {
                if (graph.getModuleInfo(file)?.isEntry) initial.add(file);
            }
            for (const file of initial) {
                for (const dep of graph.getModuleInfo(file)?.importedIds ?? []) initial.add(dep);
            }
            for (const files of groups.values()) {
                if (files.length < 2 || files.length > MAX_GROUP || initial.has(files[0])) continue;
                const name = 'pdx-icons-' + chunks.size;
                for (const file of files) chunks.set(file, name);
            }
        }
        return chunks.get(id);
    };
}
