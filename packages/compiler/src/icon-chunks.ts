import type { Rollup } from 'vite';

// Each generated icon is also reachable by name from the lazy loader. Rollup
// therefore emits a separate chunk even for icons always drawn together.
// By default group only data-only leaves with the exact same static consumers.
// A name seen solely at runtime still costs one icon.
// The loader may also receive just one dynamic name from this group.
// Keep large galleries individually addressable.
const MAX_GROUP = 8;
const icon = /\/(?:@pdxui|packages)\/ui\/(?:src|dist)\/icon\/pragmatic\/[\w-]+\.(?:ts|js)$/;

// A catalogue can also name icons it draws together from data. This is
// opt-in: the normal compiler policy never guesses at dynamic consumers.
export function iconChunks(together: readonly (readonly string[])[] = []): Rollup.GetManualChunk {
    const packs = new Map<string, number>();
    for (const names of together) {
        const first = packs.size;
        for (const name of names) {
            if (packs.has(name)) continue;
            const offset = packs.size - first;
            packs.set(name, first + Math.floor(offset / MAX_GROUP));
        }
    }
    let chunks: Map<string, string> | undefined;
    return (id, graph) => {
        if (!icon.test(id)) return;
        if (!chunks) {
            chunks = new Map();
            const groups = new Map<string, string[]>();
            const explicit = new Map<number, string[]>();
            for (const file of graph.getModuleIds()) {
                if (!icon.test(file)) continue;
                const info = graph.getModuleInfo(file);
                if (!info || info.isEntry || !info.dynamicImporters.length
                    || info.importedIds.length || info.dynamicallyImportedIds.length) continue;
                const pack = packs.size ? packs.get(file.slice(file.lastIndexOf('/') + 1, -3)) : undefined;
                if (pack !== undefined) {
                    const members = explicit.get(pack);
                    if (members) members.push(file);
                    else explicit.set(pack, [file]);
                    continue;
                }
                if (!info.importers.length) continue;
                const key = JSON.stringify([...info.importers].sort());
                const group = groups.get(key);
                if (group) group.push(file);
                else groups.set(key, [file]);
            }
            if (!groups.size && !explicit.size) return;
            // Rollup can already inline an entry's own icons. A manual chunk
            // there would add an extra request before first paint.
            const initial = new Set<string>();
            for (const file of graph.getModuleIds()) {
                if (graph.getModuleInfo(file)?.isEntry) initial.add(file);
            }
            for (const file of initial) {
                for (const dep of graph.getModuleInfo(file)?.importedIds ?? []) initial.add(dep);
            }
            for (const [index, members] of explicit) {
                const files = members.filter(file => !initial.has(file));
                if (files.length < 2 || files.length > MAX_GROUP) continue;
                for (const file of files) chunks.set(file, 'pdx-nav-icons-' + index);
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
