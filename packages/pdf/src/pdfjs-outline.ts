import type { PdfOutlineItem } from '@pdxui/ui/pdf-engine';
// Types only: erased from the emitted module.
import type { PDFDocumentProxy } from 'pdfjs-dist';

/** An entry of pdf.js's `getOutline()`, as far as the contract reads it. */
interface PdfjsOutlineNode {
    title: string;
    /** A named destination, an explicit one (its first element the page), or null (an action, a link). */
    dest: string | unknown[] | null;
    items: PdfjsOutlineNode[];
}

/** pdf.js's outline as the contract's: each entry's destination resolved to a page number, or null. */
export async function pdfjsOutline(doc: PDFDocumentProxy): Promise<PdfOutlineItem[]> {
    const nodes = ((await doc.getOutline()) ?? []) as PdfjsOutlineNode[];
    return Promise.all(nodes.map((n) => item(doc, n)));
}

async function item(doc: PDFDocumentProxy, node: PdfjsOutlineNode): Promise<PdfOutlineItem> {
    const [page, children] = await Promise.all([pageOf(doc, node.dest), Promise.all(node.items.map((n) => item(doc, n)))]);
    return { title: node.title, page, children };
}

/**
 * The page a destination goes to. A named destination is looked up first; an explicit one names its
 * page by reference to the page object, or (in a destination meant for another file) by its index.
 * A destination that resolves to nothing is null, not an error: the entry still shows.
 */
async function pageOf(doc: PDFDocumentProxy, dest: PdfjsOutlineNode['dest']): Promise<number | null> {
    const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
    if (!Array.isArray(explicit) || explicit.length === 0) return null;
    const target = explicit[0];
    if (Number.isInteger(target)) return (target as number) + 1;
    if (target && typeof target === 'object' && 'num' in target && 'gen' in target) {
        return doc.getPageIndex(target as { num: number; gen: number }).then((i) => i + 1, () => null);
    }
    return null;
}
