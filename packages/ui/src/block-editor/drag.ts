import { useSortable } from '@pdxui/core';
import { uiString } from '../shared/i18n';
import type { BlockRow } from './document';

export function sortBlocks(list: HTMLElement, rows: () => BlockRow[], move: (from: number, to: number) => void) {
    const message = (key: string) => uiString('sortable-list', key);
    const sortable = useSortable(() => list, {
        items: rows,
        handle: '[data-part=handle]',
        feedback: { gap: 'preview' },
        a11y: {
            roleDescription: false, instructions: false, preview: 'reorder', liftedClass: 'pdx-be-lifted',
            label: i => rows()[i]?.content().text.slice(0, 60) || String(i + 1),
            messages: {
                lifted: message('lifted') + ' ' + message('position'),
                moved: message('position'),
                dropped: message('dropped') + ' ' + message('position'),
                cancelled: message('cancelled'),
            },
        },
        onReorder: move,
    });
    return () => sortable.dispose();
}
