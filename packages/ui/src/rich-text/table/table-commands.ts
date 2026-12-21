// ── Table Commands ────────────────────────────────────────────────
// Insert a table, and edit the one at the caret (#1696, #1862): rows and columns before or after the
// caret's, delete its row, its column or the whole table, headers on its first row or column, merge
// the selected cells and split a merged one, a background on the cells, the widths of the columns.
// Tab moves between cells, and past the last one adds a row.
//
// A cell selection is the text selection when its two ends are in different cells of one table: the
// rectangle from one cell to the other, grown until it cuts no merged cell (table-map.ts). Each command
// edits the table on its grid and puts it back in place of the old one; the caret goes into the cell
// the edit leaves it in.

import type { DocNode, Pos, Selection } from '../model/types.js';
import { createNode, nodeSize, isText, isInlineNode } from '../model/node.js';
import { selFrom, createSelection } from '../model/selection.js';
import { shortcut, type CommandFn, type Extension, type ExtensionContext, type EditorStateRef, type TransactionRef } from '../state/plugin.js';
import { createTransaction } from '../state/state.js';
import { isColorValue } from '../../shared/sanitize.js';
import {
  tableMap, cellRect, cellsIn, buildTable, mergeRect, splitAt, toggleHeaders, insertRow, insertColumn,
  deleteRowAt, deleteColumnAt, withColumnWidths, emptyParagraph,
  type TableMap, type PlacedCell, type Rect, type GridEdit, type CellSpec,
} from './table-map.js';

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
  /** A list item holds the position inside the cell: Tab belongs to the list. */
  inList: boolean;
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
      inList: chain.slice(k + 1).some((c) => c.node.type === 'listItem'),
    };
  }
  return null;
}

function placedAt(map: TableMap, at: CellAt): PlacedCell {
  return map.cells.find((c) => c.row === at.row && c.index === at.col)!;
}

/** The selected rectangle of cells, when the selection's ends are in two cells of one table. */
export interface CellSelection {
  readonly at: CellAt;
  readonly table: DocNode;
  readonly map: TableMap;
  readonly rect: Rect;
  readonly cells: readonly PlacedCell[];
}

export function cellSelection(state: EditorStateRef): CellSelection | null {
  const { anchor, head } = state.selection;
  if (anchor === head) return null;
  const a = cellAt(state.doc, anchor);
  const b = a && cellAt(state.doc, head);
  if (!a || !b || a.tableStart !== b.tableStart || (a.row === b.row && a.col === b.col)) return null;
  const map = tableMap(a.table);
  const rect = cellRect(map, placedAt(map, a), placedAt(map, b));
  return { at: a, table: a.table, map, rect, cells: cellsIn(map, rect) };
}

/** True when the caret is in a table cell. */
export function inTable(state: EditorStateRef): boolean {
  return !!cellAt(state.doc, selFrom(state.selection));
}

/** `root` with the node at `path` replaced by `replacement` (none, one or several nodes). */
function replaceAt(root: DocNode, path: number[], replacement: DocNode[]): DocNode {
  const [i, ...rest] = path;
  const children = [...root.content];
  if (rest.length === 0) children.splice(i, 1, ...replacement);
  else children[i] = replaceAt(children[i], rest, replacement);
  return createNode(root.type, root.attrs, children, root.marks);
}

/** The first text position of the cell at `row`, `index` of a table whose open tag is at `tableStart`. */
function cellTextStart(table: DocNode, tableStart: Pos, row: number, index: number): Pos {
  let pos = tableStart + 1; // inside the table
  for (let r = 0; r < row; r++) pos += nodeSize(table.content[r]);
  pos += 1; // inside the row
  const cells = table.content[row].content;
  for (let c = 0; c < index; c++) pos += nodeSize(cells[c]);
  return pos + 2; // inside the cell, inside its first block
}

function dispatchDoc(state: EditorStateRef, dispatch: (tr: TransactionRef) => void, doc: DocNode, selection: Selection): void {
  const tr = createTransaction(state);
  tr.setMeta('replaceDoc', doc);
  tr.setMeta('historySel', selection);
  // An undo step of its own: one undo gives back this edit, never the typing just before it.
  tr.setMeta('historyStep', true);
  dispatch(tr);
}

/** Put the table an edit made in place of the old one, the caret in the cell at the edit's slot. */
function applyEdit(state: EditorStateRef, dispatch: (tr: TransactionRef) => void, at: CellAt, edit: GridEdit): void {
  const table = buildTable(edit.attrs, edit.specs, edit.height, edit.width);
  const map = tableMap(table);
  const target = map.at(edit.caret.row, edit.caret.col) ?? map.cells[0];
  const caret = cellTextStart(table, at.tableStart, target.row, target.index);
  dispatchDoc(state, dispatch, replaceAt(state.doc, at.tablePath, [table]), createSelection(caret));
}

/**
 * A command that edits the table at the caret: `edit` returns the edit, or null when it does not apply
 * (the last row or column is never deleted, a cell spanning nothing is not split).
 */
function tableEdit(edit: (table: DocNode, map: TableMap, cell: PlacedCell) => GridEdit | null): CommandFn {
  return (state, dispatch) => {
    const at = cellAt(state.doc, state.selection.head);
    if (!at) return false;
    const map = tableMap(at.table);
    const result = edit(at.table, map, placedAt(map, at));
    if (!result) return false;
    if (dispatch) applyEdit(state, dispatch, at, result);
    return true;
  };
}

export const addRowBefore = tableEdit((t, m, c) => insertRow(t, m, c.top, c.left));
export const addRowAfter = tableEdit((t, m, c) => insertRow(t, m, c.top + c.rowspan, c.left));
export const addColumnBefore = tableEdit((t, m, c) => insertColumn(t, m, c.left, c.top));
export const addColumnAfter = tableEdit((t, m, c) => insertColumn(t, m, c.left + c.colspan, c.top));
export const deleteRow = tableEdit((t, m, c) => deleteRowAt(t, m, c.top, c.left));
export const deleteColumn = tableEdit((t, m, c) => deleteColumnAt(t, m, c.left, c.top));

/** The first row's cells become headers, or plain cells when they all are headers already. */
export const toggleHeaderRow = tableEdit((t, m, c) => toggleHeaders(t, m, 'row', { row: c.top, col: c.left }));
/** The first cell of every row becomes a row header, or a plain cell when they all are already. */
export const toggleHeaderColumn = tableEdit((t, m, c) => toggleHeaders(t, m, 'column', { row: c.top, col: c.left }));

/** The selected cells become one, spanning the rectangle; their content is joined in reading order. */
export const mergeCells: CommandFn = (state, dispatch) => {
  const sel = cellSelection(state);
  const edit = sel && mergeRect(sel.table, sel.map, sel.rect);
  if (!sel || !edit) return false;
  if (dispatch) applyEdit(state, dispatch, sel.at, edit);
  return true;
};

/** The merged cell at the caret goes back to the cells it covers; its content stays in the first. */
export const splitCell = tableEdit((t, m, c) => splitAt(t, m, c));

/** The selected cells, or the caret's, emptied: Backspace and Delete over a cell selection. */
export const clearCells: CommandFn = (state, dispatch) => {
  const sel = cellSelection(state);
  if (!sel) return false;
  if (dispatch) {
    const specs: CellSpec[] = sel.map.cells.map((c) => ({
      attrs: c.node.attrs, content: sel.cells.includes(c) ? [emptyParagraph()] : c.node.content,
      top: c.top, left: c.left, rowspan: c.rowspan, colspan: c.colspan,
    }));
    applyEdit(state, dispatch, sel.at, {
      specs, height: sel.map.height, width: sel.map.width, attrs: sel.table.attrs, caret: { row: sel.rect.top, col: sel.rect.left },
    });
  }
  return true;
};

/**
 * The selected cells', or the caret's cell's, background: a CSS colour, or null to take it off. A
 * value that is not a colour is refused.
 */
export function setCellBackground(color: string | null): CommandFn {
  return (state, dispatch) => {
    if (color !== null && !isColorValue(color)) return false;
    const sel = cellSelection(state);
    const at = sel?.at ?? cellAt(state.doc, selFrom(state.selection));
    if (!at) return false;
    if (!dispatch) return true;
    const map = sel?.map ?? tableMap(at.table);
    const chosen = sel ? sel.cells : [placedAt(map, at)];
    const specs: CellSpec[] = map.cells.map((c) => {
      const { background: _old, ...rest } = c.node.attrs;
      const attrs = chosen.includes(c) ? (color ? { ...rest, background: color } : rest) : c.node.attrs;
      return { attrs, content: c.node.content, top: c.top, left: c.left, rowspan: c.rowspan, colspan: c.colspan };
    });
    const table = buildTable(at.table.attrs, specs, map.height, map.width);
    dispatchDoc(state, dispatch, replaceAt(state.doc, at.tablePath, [table]), state.selection);
    return true;
  };
}

/**
 * The widths of the columns of the table containing `pos`, as percentages (scaled to add up to 100), or
 * null for equal columns. One per column, each above 0; anything else is refused. One transaction: one
 * undo step, however long the drag that chose them.
 */
export function setColumnWidths(pos: Pos, widths: readonly number[] | null): CommandFn {
  return (state, dispatch) => {
    const at = cellAt(state.doc, pos);
    if (!at) return false;
    if (widths && (widths.length !== tableMap(at.table).width || !widths.every((w) => Number.isFinite(w) && w > 0))) return false;
    if (dispatch) dispatchDoc(state, dispatch, replaceAt(state.doc, at.tablePath, [withColumnWidths(at.table, widths)]), state.selection);
    return true;
  };
}

/**
 * Tab and Shift+Tab: the next or the previous cell, in reading order. Tab in the last cell adds a row
 * and goes into its first cell; Shift+Tab in the first cell is not handled, so the focus can leave the
 * editor. In a list inside a cell, the keys belong to the list.
 */
function goToCell(dir: 1 | -1): CommandFn {
  return (state, dispatch) => {
    const at = cellAt(state.doc, state.selection.head);
    if (!at || at.inList) return false;
    const map = tableMap(at.table);
    const next = map.cells[map.cells.indexOf(placedAt(map, at)) + dir];
    if (!next) {
      if (dir < 0) return false;
      if (dispatch) applyEdit(state, dispatch, at, insertRow(at.table, map, map.height, 0));
      return true;
    }
    if (dispatch) {
      const tr = createTransaction(state);
      tr.setSelection(createSelection(cellTextStart(at.table, at.tableStart, next.row, next.index)));
      dispatch(tr);
    }
    return true;
  };
}

const TEXTBLOCKS = new Set(['paragraph', 'heading']);

/**
 * ArrowDown and ArrowUp on the last or first line of a cell: into the cell below or above, in the
 * caret's column, and out of the table past its last or first row — into the paragraph after it (the
 * editor keeps one there) or the text block before it. With Shift, the selection's head goes there and
 * the cells between are selected; once cells are, Shift and an arrow moves by whole cells. Anywhere
 * else the key is the browser's: a line inside a cell, or a selection of text.
 */
function vertical(dir: 1 | -1, extend: boolean, onEdge: () => boolean): CommandFn {
  return (state, dispatch) => {
    const { anchor, head } = state.selection;
    const at = cellAt(state.doc, head);
    if (!at || (!extend && anchor !== head)) return false;
    const cells = extend && cellSelection(state);
    if (!cells && !onEdge()) return false;
    const map = tableMap(at.table);
    const from = placedAt(map, at);
    const target = map.at(dir > 0 ? from.top + from.rowspan : from.top - 1, from.left);
    let pos: Pos;
    if (target) pos = cellTextStart(at.table, at.tableStart, target.row, target.index);
    else {
      if (extend) return false;
      // Out of the table, into the text block beside it.
      const parent = at.tablePath.slice(0, -1).reduce((node, i) => node.content[i], state.doc);
      const sibling = parent.content[at.tablePath[at.tablePath.length - 1] + dir];
      if (!sibling || !TEXTBLOCKS.has(sibling.type)) return false;
      pos = dir > 0 ? at.tableStart + nodeSize(at.table) + 1 : at.tableStart - 1;
    }
    if (dispatch) dispatch(createTransaction(state).setSelection(createSelection(extend ? anchor : pos, pos)).scrollIntoView());
    return true;
  };
}

/** Shift+ArrowLeft and Shift+ArrowRight once cells are selected: the head moves a whole cell. */
function horizontal(dir: 1 | -1): CommandFn {
  return (state, dispatch) => {
    const cells = cellSelection(state);
    const at = cells && cellAt(state.doc, state.selection.head);
    if (!cells || !at) return false;
    const map = tableMap(at.table);
    const from = placedAt(map, at);
    const target = map.at(from.top, dir > 0 ? from.left + from.colspan : from.left - 1);
    if (!target) return true; // the table's edge: the selection stays
    if (dispatch) {
      const pos = cellTextStart(at.table, at.tableStart, target.row, target.index);
      dispatch(createTransaction(state).setSelection(createSelection(state.selection.anchor, pos)));
    }
    return true;
  };
}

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
  dispatchDoc(state, dispatch, doc, createSelection(caret));
  return true;
};

/** A `rows` × `cols` table of empty cells, its first row a header row. */
function newTable(rows: number, cols: number): DocNode {
  const specs: CellSpec[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      specs.push({ attrs: { header: r === 0, colspan: 1, rowspan: 1 }, content: [emptyParagraph()], top: r, left: c, rowspan: 1, colspan: 1 });
    }
  }
  return buildTable({}, specs, rows, cols);
}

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
    const table = newTable(r, c);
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
    dispatchDoc(state, dispatch, createNode(doc.type, doc.attrs, children, doc.marks), createSelection(cellTextStart(table, tableStart, 0, 0)));
    return true;
  };
}

/** The tables of `doc` in document order, with the position of their open tag. */
export function tablesOf(doc: DocNode): { node: DocNode; start: Pos }[] {
  const found: { node: DocNode; start: Pos }[] = [];
  const walk = (nodes: readonly DocNode[], base: Pos): void => {
    let offset = base;
    for (const node of nodes) {
      if (node.type === 'table') found.push({ node, start: offset });
      // Only blocks hold tables: a textblock's inline content is not walked.
      const first = node.content[0];
      if (first && !isText(first) && !isInlineNode(first)) walk(node.content, offset + 1);
      offset += nodeSize(node);
    }
  };
  walk(doc.content, 0);
  return found;
}

/**
 * The caret is on the last line of its cell (`dir` 1) or its first (-1), as the browser laid the text
 * out: ArrowDown there leaves the cell, anywhere else it moves within it. Without layout (no rect has a
 * height) every line is an edge.
 */
function caretOnEdgeLine(content: Element | null, dir: 1 | -1): boolean {
  const sel = content?.ownerDocument.getSelection();
  const node = sel?.focusNode;
  if (!content || !sel || !node || !content.contains(node)) return false;
  const el = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
  const cell = el?.closest('.pdx-rt-table-cell');
  const block = dir > 0 ? cell?.lastElementChild : cell?.firstElementChild;
  if (!el || !block) return false;
  const range = content.ownerDocument.createRange();
  range.setStart(node, sel.focusOffset);
  const caret = range.getClientRects()[0] ?? el.getBoundingClientRect();
  if (caret.height === 0) return true;
  const edge = block.getBoundingClientRect();
  return dir > 0 ? edge.bottom - caret.bottom < caret.height / 2 : caret.top - edge.top < caret.height / 2;
}

type TableUi = typeof import('./table-dom.js');

/** The table's DOM side, once loaded: shared by every editor. */
let tableUi: TableUi | undefined;
let tableUiLoading: Promise<TableUi> | undefined;

/**
 * Load the table's DOM side: the cell selection drawn and announced, each cell's role and grid place,
 * the column handles. An editor asks for it when it first holds a table; one without never does.
 */
export function loadTableUi(): Promise<TableUi> {
  return (tableUiLoading ??= import('./table-dom.js').then((ui) => (tableUi = ui)));
}

/** Editors not destroyed: a load that resolves after an editor went draws nothing in it. */
const live = new WeakSet<HTMLElement>();
/** Per editor, its column handles. */
const resizers = new WeakMap<HTMLElement, InstanceType<TableUi['ColumnResizer']>>();

/** Draw an editor's tables, loading the table's DOM side first when it is not there yet. */
function drawTables(ctx: ExtensionContext, content: HTMLElement): void {
  if (!tableUi) {
    void loadTableUi().then(() => { if (live.has(content)) drawTables(ctx, content); });
    return;
  }
  const state = ctx.getState();
  tableUi.decorateTables(content, state.doc, cellSelection(state));
  if (resizers.has(content)) return;
  resizers.set(content, new tableUi.ColumnResizer(content, (index, widths) => {
    const table = tablesOf(ctx.getState().doc)[index];
    if (!table) return;
    // Inside the table's first cell: setColumnWidths finds the table from there.
    setColumnWidths(table.start + 3, widths)(ctx.getState(), ctx.dispatch);
  }));
}

/** The table commands, by the names the toolbar and `execCommand` run them with, and Tab between cells. */
export const TableCommands: Extension = {
  name: 'tableCommands',
  commands: () => ({
    addRowBefore, addRowAfter, addColumnBefore, addColumnAfter, deleteRow, deleteColumn, deleteTable,
    toggleHeaderRow, toggleHeaderColumn, mergeCells, splitCell,
  }),
  keymap: (ctx) => {
    const edge = (dir: 1 | -1) => () => caretOnEdgeLine(ctx.getEditorElement(), dir);
    return {
      Tab: shortcut('nextCell', 'editing', goToCell(1)),
      'Shift-Tab': shortcut('previousCell', 'editing', goToCell(-1)),
      Backspace: shortcut('clearCells', 'editing', clearCells),
      Delete: shortcut('clearCells', 'editing', clearCells),
      ArrowDown: shortcut('cellAboveBelow', 'editing', vertical(1, false, edge(1))),
      ArrowUp: shortcut('cellAboveBelow', 'editing', vertical(-1, false, edge(-1))),
      'Shift-ArrowDown': shortcut('selectCells', 'editing', vertical(1, true, edge(1))),
      'Shift-ArrowUp': shortcut('selectCells', 'editing', vertical(-1, true, edge(-1))),
      'Shift-ArrowRight': shortcut('selectCells', 'editing', horizontal(1)),
      'Shift-ArrowLeft': shortcut('selectCells', 'editing', horizontal(-1)),
    };
  },
  onInit(ctx) {
    const content = ctx.getEditorElement();
    if (!content) return;
    live.add(content);
    if (content.querySelector('.pdx-rt-table')) drawTables(ctx, content);
  },
  onUpdate(ctx, prev) {
    const content = ctx.getEditorElement();
    if (!content) return;
    const state = ctx.getState();
    if (!tableUi) {
      // Not loaded yet: only a document that changed can have brought the first table.
      if (state.doc !== prev.doc && content.querySelector('.pdx-rt-table')) drawTables(ctx, content);
      return;
    }
    // A caret that moved inside text, with no table changed and no cell selected before or now: nothing to draw.
    if (state.doc === prev.doc && !cellSelection(state) && !cellSelection(prev)) return;
    drawTables(ctx, content);
  },
  onDestroy(ctx) {
    const content = ctx.getEditorElement();
    if (!content) return;
    live.delete(content);
    resizers.get(content)?.destroy();
    resizers.delete(content);
  },
};
