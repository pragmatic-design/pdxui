// pdx-pdf-viewer's outline, as the nodes pdx-tree draws: each entry's id is its path in the outline
// ("1.0" is the first entry under the second), and the page it goes to is kept by that id.
import type { PdfOutlineItem } from '../shared/pdf-engine';

export interface OutlineNode {
    id: string;
    label: string;
    children: OutlineNode[];
}

/** The outline's tree nodes, and the page of each by its id (null for an entry that goes to none). */
export function outlineNodes(items: readonly PdfOutlineItem[]): { nodes: OutlineNode[]; pages: Map<string, number | null> } {
    const pages = new Map<string, number | null>();
    const walk = (list: readonly PdfOutlineItem[], path: string): OutlineNode[] => list.map((item, i) => {
        const id = path ? `${path}.${i}` : String(i);
        pages.set(id, item.page);
        return { id, label: item.title, children: walk(item.children, id) };
    });
    return { nodes: walk(items, ''), pages };
}
