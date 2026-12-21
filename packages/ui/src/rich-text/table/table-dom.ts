// ── Table DOM ─────────────────────────────────────────────────────
// What a table's cells are depends on the table, not on the cell alone (#1862): a header in the first
// column is a row header, a cell starts in the grid column the cells before it leave, and a cell is
// selected when it lies in the selected rectangle. The view draws each node by itself, so this pass
// sets them after it, on the tables that changed: roles, grid placement, the columns' widths, and
// aria-selected with the class the stylesheet draws the selection with.
//
// The editable table is an ARIA grid: its cells are edited, Tab moves between them and they can be
// selected — and aria-selected is allowed on a gridcell, not on a table's cell.
//
// This module and the column handles are loaded when an editor first holds a table (TableCommands):
// an editor without one never needs them, and until they arrive the view's own drawing stands.

import type { DocNode } from '../model/types.js';
import { isText, isInlineNode } from '../model/node.js';
import { tableMap, cellRole, hasHeaderRow, gridTemplate, type Rect } from './table-map.js';

export { ColumnResizer } from './table-resize.js';

/** A cell selection, as decorateTables needs it: the table it is in and its rectangle. */
export interface SelectedCells {
  readonly table: DocNode;
  readonly rect: Rect;
}

/** What each table element was last drawn for: its node and the rectangle selected in it. */
const drawn = new WeakMap<Element, { node: DocNode; key: string }>();

/**
 * Draw the tables of `doc` in `root`, the editor's content element, whose children are the doc's
 * children one for one, as the view renders them.
 */
export function decorateTables(root: Element, doc: DocNode, selected: SelectedCells | null): void {
  visit(root, doc.content, selected);
}

function visit(parent: Element, nodes: readonly DocNode[], selected: SelectedCells | null): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const el = parent.children[i];
    if (!el) return;
    if (node.type === 'table') {
      drawTable(el as HTMLElement, node, selected);
      // A table inside a cell.
      node.content.forEach((row, r) => row.content.forEach((cell, c) => {
        const cellEl = el.children[r]?.children[c];
        if (cellEl) visit(cellEl, cell.content, selected);
      }));
      continue;
    }
    // Only blocks hold tables: a textblock's inline content is not walked.
    const first = node.content[0];
    if (first && !isText(first) && !isInlineNode(first)) visit(el, node.content, selected);
  }
}

function drawTable(el: HTMLElement, node: DocNode, selected: SelectedCells | null): void {
  const rect = selected && selected.table === node ? selected.rect : null;
  const key = rect ? `${rect.top},${rect.left},${rect.bottom},${rect.right}` : '';
  const last = drawn.get(el);
  if (last && last.node === node && last.key === key) return;
  drawn.set(el, { node, key });

  const map = tableMap(node);
  const headerRow = hasHeaderRow(map);
  el.setAttribute('role', 'grid');
  el.style.gridTemplateColumns = gridTemplate(node, map);
  el.classList.toggle('pdx-rt-cells-selected', !!rect);
  if (rect) el.setAttribute('aria-multiselectable', 'true');
  else el.removeAttribute('aria-multiselectable');

  for (const cell of map.cells) {
    const cellEl = el.children[cell.row]?.children[cell.index] as HTMLElement | undefined;
    if (!cellEl) continue;
    cellEl.setAttribute('role', cellRole(map, cell, headerRow));
    cellEl.style.gridRow = `${cell.top + 1} / span ${cell.rowspan}`;
    cellEl.style.gridColumn = `${cell.left + 1} / span ${cell.colspan}`;
    const isSelected = !!rect && cell.top >= rect.top && cell.top < rect.bottom && cell.left >= rect.left && cell.left < rect.right;
    // Every cell says whether it is selected while some are, none says so otherwise.
    if (rect) cellEl.setAttribute('aria-selected', String(isSelected));
    else cellEl.removeAttribute('aria-selected');
    cellEl.classList.toggle('pdx-rt-cell-selected', isSelected);
  }
}
