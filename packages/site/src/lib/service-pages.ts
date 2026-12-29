// Same lazy boundary for direct SSG visits and client-side navigation.
const modules = import.meta.glob('../demos/infra-*.pdx');

export async function loadService(slug?: string): Promise<{ slug: string | null }> {
    if (!slug) return { slug: null };
    const load = modules['../demos/infra-' + slug + '.pdx'];
    if (!load) return { slug: null };
    await load();
    return { slug };
}
