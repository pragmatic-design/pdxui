import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { companionFiles, sectionParts, sectionSource } from '../../../compiler/demo/showcase-new/demo-source.mjs';

const catalog = 'virtual:pdx-samples';
const dependencies = 'virtual:pdx-sample-imports';
const prefix = catalog + '/';

// The address identifies a checked-in example. Only this build step reads files.
// No user-supplied path, DOM text or URL fragment becomes executable source.
function sample(file: string) {
    const text = readFileSync(file, 'utf8');
    const script = sectionParts(text).script?.body ?? '';
    const companions = companionFiles(text, file);
    const imports = new Map<string, string>();
    const group = file.split('/').at(-2)!;
    const name = file.split('/').at(-1)!.slice(0, -4);
    // Workers, app routing, nested demos and server assets need a project.
    if (/<app-[\w-]+|new Worker\(|\bimport\s*\(/.test(text)) return;
    for (const [, path] of script.matchAll(/^\s*import\s+(?:[^;'"]*?\s+from\s+)?['"]([^'"]+)['"]/gm)) {
        if (path === '@pdxui/core') continue;
        if (/^@pdxui\/(?:ui|core|design|pdf)\/[\w/-]+$/.test(path)) {
            imports.set(path, path);
        } else {
            const local = companions.get(path.replace(/^\.\//, '') + '.ts');
            if (!local) return;
            imports.set(group + '/' + path, local.path.replaceAll('\\', '/'));
        }
    }
    const snippet = sectionSource(text);
    const source = snippet.startsWith('<template>') ? snippet : '<template>\n' + snippet + '\n</template>';
    const files = Array.from(companions, ([name, item]) => ({ name, value: item.content, language: 'typescript' }));
    return { group, name, imports, example: { source, files } };
}

export function playgroundExamples(): Plugin {
    const groups = new Map<string, string>();
    return {
        name: 'pdx-playground-examples',
        enforce: 'pre',
        configResolved(config) {
            for (const folder of ['demos', 'demos-authored']) {
                const sections = join(config.root, 'src', folder, 'sections');
                if (!existsSync(sections)) continue;
                for (const dir of readdirSync(sections, { withFileTypes: true })) {
                    if (dir.isDirectory()) groups.set(dir.name, join(sections, dir.name).replaceAll('\\', '/'));
                }
            }
        },
        transform(code, id) {
            if (!id.endsWith('.pdx') || !code.includes('<details class="source-block">')) return;
            const folder = id.slice(0, id.lastIndexOf('/'));
            if (groups.get(folder.split('/').at(-1)!) !== folder) return;
            const entry = sample(id);
            if (!entry) return;
            return { code: code.replace('<details class="source-block">', '<details class="source-block" data-sample="' +
                entry.group + '/' + entry.name + '">'), map: null };
        },
        resolveId(id) {
            if (id === catalog || id === dependencies || id.startsWith(prefix)) return '\0' + id;
        },
        load(id) {
            if (id === '\0' + catalog) {
                return 'export default new Map([' + [...groups.keys()].map(group =>
                    '[' + JSON.stringify(group) + ',()=>import(' + JSON.stringify(prefix + group) + ')]'
                ).join(',') + ']);';
            }
            const frame = id === '\0' + dependencies;
            if (!frame && !id.startsWith('\0' + prefix)) return;
            const examples = new Map<string, { source: string; files: { name: string; value: string; language: string }[] }>();
            const modules = new Map<string, string>();
            for (const [group, dir] of groups) {
                if (!frame && id !== '\0' + prefix + group) continue;
                for (const name of readdirSync(dir)) {
                    if (!/^demo-[\w-]+\.pdx$/.test(name)) continue;
                    const path = dir + '/' + name;
                    this.addWatchFile(path);
                    const item = sample(path);
                    if (!item) continue;
                    examples.set(item.name, item.example);
                    for (const [key, file] of item.imports) modules.set(key, file);
                }
            }
            if (!frame) return 'export default new Map(' + JSON.stringify([...examples]) + ');';
            return 'export default new Map([' + [...modules].map(([key, specifier]) =>
                '[' + JSON.stringify(key) + ',()=>import(' + JSON.stringify(specifier) + ')]'
            ).join(',') + ']);';
        },
    };
}
