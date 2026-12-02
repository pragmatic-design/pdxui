// A design topic's page, loaded by its route's @loader (routes/design.pdx).
//
// Each topic is a ported pure-CSS page, `<app-design-NAME>`, in a chunk of its own. The loader imports
// it before the page shows, so the route renders it in its template: `pdx build --ssg` writes it into
// the topic's page, and a navigation shows the topic once its chunk is in.

const modules = import.meta.glob('../demos/design-*.pdx');

/** What a design page renders: the topic whose component is now defined, or null for the index. */
export interface DesignPage {
    topic: string | null;
}

/** Import the topic's page, so its tag is defined when the route renders; null for none or an unknown one. */
export async function loadDesignPage(topic: string | undefined): Promise<DesignPage> {
    const load = topic ? modules[`../demos/design-${topic}.pdx`] : undefined;
    if (!load) return { topic: null };
    await load();
    return { topic: topic! };
}
