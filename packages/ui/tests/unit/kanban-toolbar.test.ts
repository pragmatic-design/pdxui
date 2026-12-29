import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/kanban/pdx-kanban.pdx';

afterEach(cleanup);

it('enables only the requested column commands and never mutates app columns', async () => {
    const columns = [{ key: 'todo', label: 'New' }, { key: 'done', label: 'Done' }];
    const board = Object.assign(document.createElement('pdx-kanban'), {
        columns, toolbar: false, columnActions: ['move'], readonly: false, disabled: false,
    });
    document.body.appendChild(board);
    await tick();
    expect(board.querySelector('pdx-toolbar')).toBeNull();
    board.toolbar = true;
    await vi.waitFor(() => expect(board.querySelector('pdx-toolbar')).not.toBeNull(), { timeout: 2000 });
    const commands: unknown[] = [];
    board.addEventListener('column-command', e => commands.push((e as CustomEvent).detail));
    const find = (label: string) => Array.from(board.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === label);
    await vi.waitFor(() => expect(find('Columns')).toBeDefined());
    find('Columns')!.click();
    await vi.waitFor(() => expect(find('Later')).toBeDefined());
    expect(find('Add column')).toBeUndefined();
    expect(find('Rename')).toBeUndefined();
    expect(find('Close column')).toBeUndefined();
    expect(find('Earlier')!.disabled).toBe(true);
    find('Later')!.click();
    expect(commands).toMatchObject([{ type: 'move', key: 'todo', index: 1 }]);
    expect(board.columns).toBe(columns);
    board.readonly = true;
    await tick();
    expect(find('Columns')!.disabled).toBe(true);
    board.readonly = false;
    board.disabled = true;
    await tick();
    expect(find('Columns')!.disabled).toBe(true);
    board.toolbar = false;
    await tick();
    expect(board.querySelector('pdx-toolbar')).toBeNull();
});

it('supports a custom-only toolbar and adding the very first lane', async () => {
    const board = Object.assign(document.createElement('pdx-kanban'), {
        columns: [], toolbar: true, columnActions: [] as string[],
        toolbarStart: () => document.createTextNode('My actions'),
    });
    document.body.appendChild(board);
    await vi.waitFor(() => expect(board.querySelector('pdx-toolbar')?.textContent).toContain('My actions'), { timeout: 2000 });
    expect(board.querySelector('pdx-button')).toBeNull();
    board.columnActions = ['add'];
    await tick();
    const commands: unknown[] = [];
    board.addEventListener('column-command', e => commands.push((e as CustomEvent).detail));
    board.querySelector('button')!.click();
    await vi.waitFor(() => expect(board.querySelector('input')).not.toBeNull());
    expect(board.querySelector('pdx-select')).toBeNull();
    const input = board.querySelector('input')!;
    input.value = '  First  ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
    board.querySelector<HTMLButtonElement>('pdx-popover button')!.click();
    expect(commands).toEqual([{ type: 'add', label: 'First', key: '', index: 0 }]);
    expect(board.columns).toEqual([]);
});
