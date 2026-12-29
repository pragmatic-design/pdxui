import { expect, vi } from 'vitest';

export const COLUMNS = [{ field: 'name', header: 'Name' }, { field: 'age', header: 'Age', type: 'number' }];
const ROWS = [{ id: 1, name: 'Ada', age: 36 }, { id: 2, name: 'Grace', age: 41 }];

type Grid = HTMLElement & { columns: unknown; data: unknown; editable: boolean; editMode: string; filterable: boolean; startEdit(id: number): void; cancelEdit(): void; whenReady(): Promise<void> };

export async function mount(props: Partial<Grid>): Promise<Grid> {
    const el = document.createElement('pdx-data-grid') as Grid;
    Object.assign(el, { columns: COLUMNS, data: ROWS.map(r => ({ ...r })) }, props);
    document.body.appendChild(el);
    await el.whenReady();
    // The rows land a moment after the build, as in data-grid-lazy-icon.test.ts.
    await vi.waitFor(() => expect(el.textContent).toContain('Grace'));
    return el;
}
