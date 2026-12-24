import { expect, it } from 'vitest';
import { recordRow, retainRow } from '../../src/data-grid/grid-delegate';

function fixture() {
    const row = { id: 1, name: 'before' };
    const element = document.createElement('div');
    element.innerHTML = '<div data-field="name"><span class="pdx-dg-td-text" title="before">before</span></div>';
    const record = { row, index: 0, id: 1, rows: [row] };
    recordRow(element, record);
    const text = element.querySelector('span')!;
    const retain = (name: string | null) => retainRow(element, [{ id: 1, name }], 0, 'id', [{ field: 'name' }]);
    return { element, record, text, retain };
}

it('keeps the node for a remote snapshot, replaces the click record and clears stale titles', () => {
    const { record, text, retain } = fixture();
    const node = text.firstChild;
    expect(retain(null)).toBe(true);
    expect(text.textContent).toBe('');
    expect(text.hasAttribute('title')).toBe(false);
    expect(retain('after')).toBe(true);
    expect(text.firstChild).toBe(node);
    expect(record.row.name).toBe('after');
    expect(record.rows[0]).toBe(record.row);
});

it.each(['sibling', 'renderer', 'field'])('rebuilds when the cell no longer represents plain text: %s', change => {
    const { element, record, text, retain } = fixture();
    if (change === 'sibling') text.append(document.createElement('em'));
    if (change === 'renderer') text.className = 'custom';
    if (change === 'field') element.firstElementChild!.setAttribute('data-field', 'price');
    expect(retain('after')).toBe(false);
    expect(text.firstChild!.nodeValue).toBe('before');
    expect(record.row.name).toBe('before');
});
