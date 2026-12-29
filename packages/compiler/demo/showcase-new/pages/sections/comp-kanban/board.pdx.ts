import type { KanbanColumn } from '@pdxui/ui/kanban/columns';

interface Board {
    columns: KanbanColumn[];
    tickets: { ref: string; subject: string; stage: string; priority: string }[];
    chosen: string;
}

/** Never render a damaged device copy or silently drop a ticket from a missing lane. */
export function isBoard(value: unknown): value is Board {
    if (!value || typeof value !== 'object' ||
        !('columns' in value) || !Array.isArray(value.columns) ||
        !('tickets' in value) || !Array.isArray(value.tickets) ||
        !('chosen' in value) || typeof value.chosen !== 'string') return false;
    const keys = new Set<string>();
    for (const column of value.columns) {
        if (!column || typeof column.key !== 'string' || !/^(?:new|open|solved|lane-\d+)$/.test(column.key) ||
            keys.has(column.key) || typeof column.label !== 'string' || !column.label.trim() ||
            (column.limit !== undefined && (!Number.isSafeInteger(column.limit) || column.limit < 0))) return false;
        keys.add(column.key);
    }
    const refs = new Set<string>();
    for (const ticket of value.tickets) {
        if (!ticket || typeof ticket.ref !== 'string' || !/^SUP-\d+$/.test(ticket.ref) ||
            refs.has(ticket.ref) || !keys.has(ticket.stage) || typeof ticket.subject !== 'string' ||
            !ticket.subject.trim() || typeof ticket.priority !== 'string') return false;
        refs.add(ticket.ref);
    }
    return keys.has(value.chosen);
}
