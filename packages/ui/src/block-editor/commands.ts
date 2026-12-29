import { usePopover } from '@pdxui/core';
import type { BlockRow, BlockStyle } from './document';
import paragraph from '../icon/pragmatic/pilcrow';
import heading from '../icon/pragmatic/heading';
import bullet from '../icon/pragmatic/list';
import task from '../icon/pragmatic/list-checks';
import quote from '../icon/pragmatic/quote';
import code from '../icon/pragmatic/code';
import up from '../icon/pragmatic/arrow-up';
import down from '../icon/pragmatic/arrow-down';
import duplicate from '../icon/pragmatic/copy';
import remove from '../icon/pragmatic/trash';
import { text } from './block-editor-strings';

export type BlockCommand = BlockStyle | 'up' | 'down' | 'duplicate' | 'remove';
const icons = { text: paragraph, heading, bullet, task, quote, code, up, down, duplicate, remove };

interface BlockMenu {
    index: number;
    row: BlockRow;
    insert: boolean;
}

export function commands(filter: string, { row, index, insert }: BlockMenu, total: number) {
    const type = row.content().type;
    const term = filter.trim().toLocaleLowerCase();
    return (Object.keys(icons) as BlockCommand[]).flatMap(key => {
        const action = key === 'up' || key === 'down' || key === 'duplicate' || key === 'remove';
        if (action ? insert : !insert && type === 'image') return [];
        const label = text(key);
        if (!label.toLocaleLowerCase().includes(term)) return [];
        return [{ key, label, icon: icons[key], pressed: action || insert ? null : String(type === key), action,
            disabled: (key === 'up' && index === 0) || (key === 'down' && index === total - 1) }];
    });
}

export function popup(trigger: HTMLElement, panel: HTMLElement, dismiss: () => void) {
    const pop = usePopover({ trigger: 'manual', dismissOnEscape: false,
        onOpenChange(open) { if (!open) dismiss(); },
    });
    panel.showPopover?.();
    pop.setTrigger(trigger);
    pop.setContent(panel);
    pop.open();
    panel.querySelector('input')?.focus({ preventScroll: true });
    return () => {
        pop.dispose();
        if (panel.isConnected) panel.hidePopover?.();
    };
}
