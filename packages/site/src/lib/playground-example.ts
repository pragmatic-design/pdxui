/** The URL can only select a bundled file, never supply program text or an import path. */
export async function exampleFor(key: string) {
    if (!/^[\w-]+\/demo-[\w-]+$/.test(key)) return;
    const [group, name] = key.split('/');
    const { default: catalog } = await import('virtual:pdx-samples');
    const load = catalog.get(group);
    if (!load) return;
    const example = (await load()).default.get(name);
    if (example) return { ...example, group };
}
