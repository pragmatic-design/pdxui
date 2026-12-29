import { effect, useSortable } from '@pdxui/core';
import { horizontalDragScroll } from '../shared/edge-scroll';
import { uiString } from '../shared/i18n';

// The preview is inert text, never a copy of the user's card components or IDs.
function columnGhost(header: HTMLElement, titles: (key: string) => string[]) {
    const preview = document.createElement('div');
    preview.className = 'pdx-kanban-header pdx-kanban-preview';
    preview.dir = getComputedStyle(header).direction;
    function append(part: string, value: string) {
        const node = document.createElement('span');
        node.className = 'pdx-kanban-preview-' + part;
        node.textContent = value;
        preview.appendChild(node);
    }
    append('title', header.querySelector('h3')?.textContent ?? '');
    append('count', header.querySelector('[data-part=count]')?.textContent ?? '');
    const cards = titles(header.parentElement!.dataset.column!);
    for (const card of cards) append('card', card);
    if (!cards.length) append('empty', uiString('kanban', 'empty'));
    const { left, top, width } = header.getBoundingClientRect();
    preview.style.width = width + 'px';
    return {
        element: preview,
        // Percentages inside translate use the preview's own dimensions. Clamp
        // the drawing only, leaving the pointer free to trigger edge scrolling.
        move(dx: number, dy: number) {
            preview.style.transform = `translate(clamp(8px, ${left + dx}px, 100vw - 100% - 8px), clamp(8px, ${top + dy}px, 100dvh - 100% - 8px))`;
        },
    };
}

// The original lane occupies its prospective slot. Move only the lanes crossed
// by this pointer step. Their positions already include fractional gaps and RTL.
function previewOrder(headers: NodeListOf<HTMLElement>, from: number) {
    const lanes = Array.from(headers, header => header.parentElement!);
    const left = lanes.map(lane => lane.getBoundingClientRect().left);
    const saved = lanes.map(lane => lane.style.translate);
    let previous = from;
    function place(i: number, at: number) {
        lanes[i].style.translate = i === at ? saved[i] : (left[at] - left[i]) + 'px';
    }
    return (at: number) => {
        if (previous === at) return;
        for (let i = Math.min(previous, at); i <= Math.max(previous, at); i++) {
            if (i === from) continue;
            const target = i < from && i >= at ? i + 1 : i > from && i <= at ? i - 1 : i;
            place(i, target);
        }
        place(from, at);
        previous = at;
    };
}

export function reorderHeaders(
    root: HTMLElement, columns: { key: string }[], titles: (key: string) => string[],
    move: (key: string, index: number) => void,
) {
    const selector = ':scope > .pdx-kanban-column > .pdx-kanban-header';
    const sortable = useSortable(() => root, {
        axis: 'horizontal', itemSelector: selector, items: () => columns,
        a11y: false, feedback: false, ghost: header => columnGhost(header, titles),
        onReorder(from, to) {
            if (from !== to && columns[from] && columns[to]) move(columns[from].key, to);
        },
    });
    root.dataset.reorder = '';
    const stop = effect(() => {
        if (!sortable.isDragging()) return;
        const headers = root.querySelectorAll<HTMLElement>(selector);
        const from = sortable.activeIndex();
        const source = headers[from]?.parentElement;
        if (!source) return;
        const place = previewOrder(headers, from);
        source.dataset.dragging = '';
        const stopScroll = scrollAtEdge(root);
        const unmark = effect(() => {
            const at = sortable.overIndex();
            if (at < 0 || at > headers.length) return;
            place(at > from ? at - 1 : at);
            const end = at === headers.length;
            const target = headers[end ? at - 1 : at]?.parentElement;
            if (!target || target === source || at === from + 1) return;
            target.dataset.insert = end ? 'end' : 'start';
            return () => { delete target.dataset.insert; };
        });
        return () => {
            stopScroll?.();
            unmark();
            delete source.dataset.dragging;
            place(from);
        };
    });
    return () => {
        stop();
        sortable.dispose();
        delete root.dataset.reorder;
    };
}

// Keep the adjacent lane reachable on a phone without measuring every card.
function scrollAtEdge(root: HTMLElement) {
    if (root.scrollWidth <= root.clientWidth) return;
    const { track, stop } = horizontalDragScroll(root);
    document.addEventListener('pointermove', track);
    return () => {
        document.removeEventListener('pointermove', track);
        stop();
    };
}
