// ── Table Commands ────────────────────────────────────────────────
// Insert a table, and edit the one at the caret: rows and columns before or after the caret's, delete
// its row, its column or the whole table, and turn its first row into headers or back (#1696).
//
// Each command finds the cell at the caret, edits the table through its model (table-view.ts) and puts
// the table back in place of the old one; the caret goes into the cell the edit leaves it in. A cell is
// addressed by its index in its row: a table with merged cells is edited cell by cell, as it is stored.

import type { DocNode, Pos } from '../model/types.js';
import { createNode, createText, nodeSize, isText } from '../model/node.js';
import { selFrom } from '../model/selection.js';
import type { CommandFn, Extension, EditorStateRef, TransactionRef } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';
import {
  createTableModel, tableNodeToModel, tableModelToNode, addRow, addColumn, removeRow, removeColumn,
  type TableModel,
} from './table-view.js';

/** The largest table the toolbar's size grid offers, and the largest `insertTable` makes. */
export const MAX_TABLE_SIZE = 8;

interface CellAt {
  /** Child indices from the doc down to the table. */
  tablePath: number[];
  table: DocNode;
  /** The position of the table's open tag. */
  tableStart: Pos;
  row: number;
  col: number;
}

/** The nodes containing `pos`, outermost first, with their child index and the position of their open tag. */
function nodesAround(doc: DocNode, pos: Pos): { node: DocNode; index: number; start: Pos }[] {
  const chain: { node: DocNode; index: number; start: Pos }[] = [];
  let node = doc;
  let base = 0; // where `node`'s content starts
  for (;;) {
    let offset = base;
    let found = -1;
    for (let i = 0; i < node.content.length; i++) {
      const size = nodeSize(node.content[i]);
      if (!isText(node.content[i]) && pos > offset && pos < offset + size) { found = i; break; }
      offset += size;
    }
    if (found < 0) return chain;
    node = node.content[found];
    chain.push({ node, index: found, start: offset });
    base = offset + 1;
  }
}

/** The innermost table cell containing `pos`, or null outside a table. */
function cellAt(doc: DocNode, pos: Pos): CellAt | null {
  const chain = nodesAround(doc, pos);
  for (let k = chain.length - 1; k >= 2; k--) {
    if (chain[k].node.type !== 'tableCell' || chain[k - 1].node.type !== 'tableRow' || chain[k - 2].node.type !== 'table') continue;
    return {
      tablePath: chain.slice(0, k - 1).map((c) => c.index),
      table: chain[k - 2].node,
      tableStart: chain[k - 2].start,
      row: chain[k - 1].index,
      col: chain[k].index,
    };
  }
  return null;
}

/** `root` with the node at `path` replaced by `replacement` (none, one or several nodes). */
function replaceAt(root: DocNode, path: number[], replacement: DocNode[]): DocNode {
  const [i, ...rest] = path;
  const children = [...root.content];
  if (rest.length === 0) children.splice(i, 1, ...replacement);
  else children[i] = replaceAt(children[i], rest, replacement);
  return createNode(root.type, root.attrs, children, root.marks);
}

/** The first text position of the cell at (`row`, `col`) of a table whose open tag is at `tableStart`. */
function cellTextStart(table: DocNode, tableStart: Pos, row: number, col: number): Pos {
  let pos = tableStart + 1; // inside the table
  for (let r = 0; r < row; r++) pos += nodeSize(table.content[r]);
  pos += 1; // inside the row
  const cells = table.content[row].content;
  for (let c = 0; c < col; c++) pos += nodeSize(cells[c]);
  return pos + 2; // inside the cell, inside its first block
}

function emptyParagraph(): DocNode {
  return createNode('paragraph', {}, [createText('')]);
}

function dispatchDoc(state: EditorStateRef, dispatch: (tr: TransactionRef) => void, doc: DocNode, caret: Pos): void {
  const tr = createTransaction(state);
  tr.setMeta('replaceDoc', doc);
  tr.setMeta('historySel', { anchor: caret, head: caret, type: 'text' as const });
  dispatch(tr);
}

/**
 * A command that edits the table at the caret: `edit` returns the new model and the cell the caret
 * goes to, or null when it does not apply (the last row or column is never deleted).
 */
function tableEdit(edit: (model: TableModel, row: number, col: number) => { model: TableModel; row: number; col: number } | null): CommandFn {
  return (state, dispatch) => {
    const at = cellAt(state.doc, selFrom(state.selection));
    if (!at) return false;
    const result = edit(tableNodeToModel(at.table), at.row, at.col);
    if (!result) return false;
    if (dispatch) {
      const table = tableModelToNode(result.model);
      const doc = replaceAt(state.doc, at.tablePath, [table]);
      dispatchDoc(state, dispatch, doc, cellTextStart(table, at.tableStart, result.row, result.col));
    }
    return true;
  };
}

export const addRowBefore = tableEdit((m, row, col) => ({ model: addRow(m, row - 1), row, col }));
export const addRowAfter = tableEdit((m, row, col) => ({ model: addRow(m, row), row: row + 1, col }));
export const addColumnBefore = tableEdit((m, row, col) => ({ model: addColumn(m, col - 1), row, col }));
export const addColumnAfter = tableEdit((m, row, col) => ({ model: addColumn(m, col), row, col: col + 1 }));
export const deleteRow = tableEdit((m, row, col) =>
  m.rows <= 1 ? null : { model: removeRow(m, row), row: Math.min(row, m.rows - 2), col });
export const deleteColumn = tableEdit((m, row, col) =>
  m.cols <= 1 ? null : { model: removeColumn(m, col), row, col: Math.min(col, m.cols - 2) });

/** The first row's cells become headers, or plain cells when they all are headers already. */
export const toggleHeaderRow = tableEdit((m, row, col) => {
  const header = !m.cells[0].every((cell) => !cell || cell.header);
  const cells = m.cells.map((r, i) => (i === 0 ? r.map((cell) => cell && { ...cell, header }) : r));
  return { model: { ...m, cells }, row, col };
});

/**
 * The table goes, the caret into the block after it, else the one before. An empty paragraph takes its
 * place only when nothing else would be left where it was.
 */
export const deleteTable: CommandFn = (state, dispatch) => {
  const at = cellAt(state.doc, selFrom(state.selection));
  if (!at) return false;
  if (!dispatch) return true;
  const parent = at.tablePath.slice(0, -1).reduce((node, i) => node.content[i], state.doc);
  const index = at.tablePath[at.tablePath.length - 1];
  const alone = parent.content.length === 1;
  const doc = replaceAt(state.doc, at.tablePath, alone ? [emptyParagraph()] : []);
  const hasNext = index < parent.content.length - 1;
  // Into the next block's content, or to the end of the previous block's.
  const caret = alone || hasNext ? at.tableStart + 1 : at.tableStart - 1;
  dispatchDoc(state, dispatch, doc, caret);
  return true;
};

/**
 * Insert a table of `rows` × `cols` after the top-level block at the caret, in place of it when that
 * block is an empty paragraph, its first row a header row. A paragraph follows it when nothing did, so
 * there is somewhere to type after the table. Not inside a table: false.
 */
export function insertTable(rows: number, cols: number): CommandFn {
  return (state, dispatch) => {
    const r = Math.max(1, Math.min(MAX_TABLE_SIZE, Math.floor(rows)));
    const c = Math.max(1, Math.min(MAX_TABLE_SIZE, Math.floor(cols)));
    const pos = selFrom(state.selection);
    if (cellAt(state.doc, pos)) return false;
    if (!dispatch) return true;

    const doc = state.doc;
    const table = tableModelToNode(createTableModel(r, c));
    let index = doc.content.length - 1;
    let start = 0;
    for (let i = 0, offset = 0; i < doc.content.length; i++) {
      const end = offset + nodeSize(doc.content[i]);
      if (pos >= offset && pos <= end) { index = i; start = offset; break; }
      offset = end;
      start = offset;
    }
    const block = doc.content[index];
    const replaceBlock = !!block && block.type === 'paragraph' && block.content.every((n) => isText(n) && !n.text);
    const before = doc.content.slice(0, replaceBlock ? index : index + 1);
    const after = doc.content.slice(index + 1);
    const children = [...before, table, ...(after.length ? after : [emptyParagraph()])];
    const tableStart = replaceBlock || !block ? start : start + nodeSize(block);
    dispatchDoc(state, dispatch, createNode(doc.type, doc.attrs, children, doc.marks), cellTextStart(table, tableStart, 0, 0));
    return true;
  };
}

/** The table commands, by the names the toolbar and `execCommand` run them with. */
export const TableCommands: Extension = {
  name: 'tableCommands',
  commands: () => ({
    addRowBefore, addRowAfter, addColumnBefore, addColumnAfter, deleteRow, deleteColumn, deleteTable, toggleHeaderRow,
  }),
};
