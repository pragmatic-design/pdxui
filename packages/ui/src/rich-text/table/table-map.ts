// ── Table map ─────────────────────────────────────────────────────
// A table node as the grid it draws (#1862): each cell placed at the row and column it starts in, with
// the rows and columns it spans. A table is stored row by row, each row holding the cells that START in
// it, so a cell's index in its row says nothing of its column once a cell above spans down: merge,
// split and the row and column operations work on the grid, and the table is rebuilt from it.

import type { Attrs, DocNode } from '../model/types.js';
import { createNode, createText, isText } from '../model/node.js';

/** A cell where the grid puts it. */
export interface PlacedCell {
  readonly node: DocNode;
  /** The index of its row in the table node, and its own index in that row. */
  readonly row: number;
  readonly index: number;
  readonly top: number;
  readonly left: number;
  readonly rowspan: number;
  readonly colspan: number;
}

export interface TableMap {
  readonly width: number;
  readonly height: number;
  /** In the order the table stores them: row by row, left to right. */
  readonly cells: readonly PlacedCell[];
  /** The cell covering row `r`, column `c`: undefined for a hole a short row leaves. */
  at(r: number, c: number): PlacedCell | undefined;
}

/** Rows `top` to `bottom` and columns `left` to `right`, the ends excluded. */
export interface Rect {
  readonly top: number;
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
}

/** A cell to build a table from: its attributes and content, and where it goes. */
export interface CellSpec {
  readonly attrs: Attrs;
  readonly content: readonly DocNode[];
  readonly top: number;
  readonly left: number;
  readonly rowspan: number;
  readonly colspan: number;
}

const spanOf = (v: unknown): number => Math.max(1, Math.floor(Number(v)) || 1);

/** The grid of `table`. A rowspan past the last row stops at it, as a browser draws it. */
export function tableMap(table: DocNode): TableMap {
  const height = table.content.length;
  const grid: (PlacedCell | undefined)[][] = Array.from({ length: height }, () => []);
  const cells: PlacedCell[] = [];
  let width = 0;
  table.content.forEach((rowNode, r) => {
    let c = 0;
    rowNode.content.forEach((node, index) => {
      while (grid[r][c]) c++;
      const rowspan = Math.min(spanOf(node.attrs.rowspan), height - r);
      const colspan = spanOf(node.attrs.colspan);
      const cell: PlacedCell = { node, row: r, index, top: r, left: c, rowspan, colspan };
      cells.push(cell);
      for (let y = r; y < r + rowspan; y++) for (let x = c; x < c + colspan; x++) grid[y][x] = cell;
      c += colspan;
      width = Math.max(width, c);
    });
  });
  return { width, height, cells, at: (r, c) => grid[r]?.[c] };
}

function overlaps(cell: PlacedCell, rect: Rect): boolean {
  return cell.top < rect.bottom && cell.top + cell.rowspan > rect.top && cell.left < rect.right && cell.left + cell.colspan > rect.left;
}

function inside(cell: PlacedCell, rect: Rect): boolean {
  return cell.top >= rect.top && cell.top + cell.rowspan <= rect.bottom && cell.left >= rect.left && cell.left + cell.colspan <= rect.right;
}

/** The rectangle from cell `a` to cell `b`, grown until no merged cell is cut by its edge. */
export function cellRect(map: TableMap, a: PlacedCell, b: PlacedCell): Rect {
  let rect: Rect = {
    top: Math.min(a.top, b.top), left: Math.min(a.left, b.left),
    bottom: Math.max(a.top + a.rowspan, b.top + b.rowspan), right: Math.max(a.left + a.colspan, b.left + b.colspan),
  };
  for (let grown = true; grown;) {
    grown = false;
    for (const cell of map.cells) {
      if (!overlaps(cell, rect) || inside(cell, rect)) continue;
      rect = {
        top: Math.min(rect.top, cell.top), left: Math.min(rect.left, cell.left),
        bottom: Math.max(rect.bottom, cell.top + cell.rowspan), right: Math.max(rect.right, cell.left + cell.colspan),
      };
      grown = true;
    }
  }
  return rect;
}

/** The cells inside `rect`, a rectangle cellRect made: none is cut by it. */
export function cellsIn(map: TableMap, rect: Rect): PlacedCell[] {
  return map.cells.filter((cell) => overlaps(cell, rect));
}

export function emptyParagraph(): DocNode {
  return createNode('paragraph', {}, [createText('')]);
}

/** A cell holding nothing but an empty paragraph. */
function isEmptyCell(node: DocNode): boolean {
  return node.content.length === 1 && node.content[0].type === 'paragraph'
    && node.content[0].content.every((n) => isText(n) && !n.text);
}

function specOf(cell: PlacedCell): CellSpec {
  return { attrs: cell.node.attrs, content: cell.node.content, top: cell.top, left: cell.left, rowspan: cell.rowspan, colspan: cell.colspan };
}

function newCell(top: number, left: number, header: boolean): CellSpec {
  return { attrs: { header, colspan: 1, rowspan: 1 }, content: [emptyParagraph()], top, left, rowspan: 1, colspan: 1 };
}

/**
 * The table `specs` describe, `height` rows by `width` columns. A slot no cell covers gets an empty
 * cell; a row no cell starts in is dropped, and the cells spanning it lose that row.
 */
export function buildTable(attrs: Attrs, specs: readonly CellSpec[], height: number, width: number): DocNode {
  const covered: boolean[][] = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  for (const s of specs) {
    for (let y = s.top; y < s.top + s.rowspan && y < height; y++) for (let x = s.left; x < s.left + s.colspan && x < width; x++) covered[y][x] = true;
  }
  const all = [...specs];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!covered[y][x]) all.push(newCell(y, x, false));

  const starts = new Set(all.map((s) => s.top));
  const kept = Array.from({ length: height }, (_, y) => y).filter((y) => starts.has(y));
  const rows = kept.map((y) => createNode('tableRow', {}, all
    .filter((s) => s.top === y)
    .sort((a, b) => a.left - b.left)
    .map((s) => createNode('tableCell', {
      ...s.attrs,
      colspan: s.colspan,
      rowspan: kept.filter((k) => k >= s.top && k < s.top + s.rowspan).length,
    }, s.content))));
  return createNode('table', attrs, rows);
}

/** A table edited on its grid: the cells, the size, the table's attributes and the slot the caret goes to. */
export interface GridEdit {
  readonly specs: CellSpec[];
  readonly height: number;
  readonly width: number;
  readonly attrs: Attrs;
  readonly caret: { readonly row: number; readonly col: number };
}

/** The cells of `rect` become one, their content joined in reading order; empty ones add nothing. */
export function mergeRect(table: DocNode, map: TableMap, rect: Rect): GridEdit | null {
  const inRect = cellsIn(map, rect);
  if (inRect.length < 2) return null;
  const ordered = [...inRect].sort((a, b) => a.top - b.top || a.left - b.left);
  const blocks = ordered.filter((c) => !isEmptyCell(c.node)).flatMap((c) => c.node.content);
  const merged: CellSpec = {
    attrs: ordered[0].node.attrs, content: blocks.length ? blocks : [emptyParagraph()],
    top: rect.top, left: rect.left, rowspan: rect.bottom - rect.top, colspan: rect.right - rect.left,
  };
  const specs = map.cells.filter((c) => !inRect.includes(c)).map(specOf);
  specs.push(merged);
  return { specs, height: map.height, width: map.width, attrs: table.attrs, caret: { row: rect.top, col: rect.left } };
}

/** A merged cell back to the slots it covers: its content stays in the first, the others are empty. */
export function splitAt(table: DocNode, map: TableMap, cell: PlacedCell): GridEdit | null {
  if (cell.rowspan === 1 && cell.colspan === 1) return null;
  const specs = map.cells.filter((c) => c !== cell).map(specOf);
  for (let y = cell.top; y < cell.top + cell.rowspan; y++) {
    for (let x = cell.left; x < cell.left + cell.colspan; x++) {
      const first = y === cell.top && x === cell.left;
      specs.push({ attrs: cell.node.attrs, content: first ? cell.node.content : [emptyParagraph()], top: y, left: x, rowspan: 1, colspan: 1 });
    }
  }
  return { specs, height: map.height, width: map.width, attrs: table.attrs, caret: { row: cell.top, col: cell.left } };
}

/** Every cell of the first row is a header. */
export function hasHeaderRow(map: TableMap): boolean {
  const first = map.cells.filter((c) => c.top === 0);
  return first.length > 0 && first.every((c) => !!c.node.attrs.header);
}

/** Every cell of the first column is a header. */
export function hasHeaderColumn(map: TableMap): boolean {
  const first = map.cells.filter((c) => c.left === 0);
  return first.length > 0 && first.every((c) => !!c.node.attrs.header);
}

/** What a cell is to assistive technology: a row header in the first column, a column header elsewhere. */
export function cellRole(map: TableMap, cell: PlacedCell, headerRow = hasHeaderRow(map)): 'columnheader' | 'rowheader' | 'gridcell' {
  if (!cell.node.attrs.header) return 'gridcell';
  if (cell.top === 0 && headerRow) return 'columnheader';
  return cell.left === 0 ? 'rowheader' : 'columnheader';
}

/** The first row, or the first column, made headers, or plain cells when it is already all headers. */
export function toggleHeaders(table: DocNode, map: TableMap, which: 'row' | 'column', caret: { row: number; col: number }): GridEdit {
  const headerRow = hasHeaderRow(map);
  const headerColumn = hasHeaderColumn(map);
  const on = which === 'row' ? !headerRow : !headerColumn;
  const specs = map.cells.map((c) => {
    const inLine = which === 'row' ? c.top === 0 : c.left === 0;
    if (!inLine) return specOf(c);
    // Turning one line off leaves the corner a header when the other line still is.
    const header = on || (which === 'row' ? headerColumn && c.left === 0 : headerRow && c.top === 0);
    return { ...specOf(c), attrs: { ...c.node.attrs, header } };
  });
  return { specs, height: map.height, width: map.width, attrs: table.attrs, caret };
}

/** The widths `table` stores, when there is one per column of `width`. */
export function columnWidths(table: DocNode, width: number): number[] | undefined {
  const w = table.attrs.colWidths;
  return Array.isArray(w) && w.length === width && w.every((n) => typeof n === 'number' && n > 0) ? w as number[] : undefined;
}

/** Widths scaled to add up to 100, to two decimals. */
export function normalizeWidths(widths: readonly number[]): number[] {
  const sum = widths.reduce((a, b) => a + b, 0);
  return widths.map((w) => Math.round((w / sum) * 10000) / 100);
}

function withWidths(attrs: Attrs, widths: number[] | undefined): Attrs {
  const { colWidths: _old, ...rest } = attrs;
  return widths ? { ...rest, colWidths: widths } : rest;
}

/** A row added at grid row `at`: a cell spanning across that line grows by it, the other columns get a new cell. */
export function insertRow(table: DocNode, map: TableMap, at: number, caretCol: number): GridEdit {
  const headerColumn = hasHeaderColumn(map);
  const specs: CellSpec[] = [];
  for (const c of map.cells) {
    const s = specOf(c);
    if (c.top >= at) specs.push({ ...s, top: c.top + 1 });
    else if (c.top + c.rowspan > at) specs.push({ ...s, rowspan: c.rowspan + 1 });
    else specs.push(s);
  }
  for (let x = 0; x < map.width; x++) {
    const above = at > 0 ? map.at(at - 1, x) : undefined;
    if (above && above === map.at(at, x)) { x = above.left + above.colspan - 1; continue; }
    specs.push(newCell(at, x, headerColumn && x === 0));
  }
  return { specs, height: map.height + 1, width: map.width, attrs: table.attrs, caret: { row: at, col: caretCol } };
}

/** A column added at grid column `at`, as insertRow does a row. A table with widths gives it an equal share. */
export function insertColumn(table: DocNode, map: TableMap, at: number, caretRow: number): GridEdit {
  const headerRow = hasHeaderRow(map);
  const specs: CellSpec[] = [];
  for (const c of map.cells) {
    const s = specOf(c);
    if (c.left >= at) specs.push({ ...s, left: c.left + 1 });
    else if (c.left + c.colspan > at) specs.push({ ...s, colspan: c.colspan + 1 });
    else specs.push(s);
  }
  for (let y = 0; y < map.height; y++) {
    const before = at > 0 ? map.at(y, at - 1) : undefined;
    if (before && before === map.at(y, at)) { y = before.top + before.rowspan - 1; continue; }
    specs.push(newCell(y, at, headerRow && y === 0));
  }
  const widths = columnWidths(table, map.width);
  const n = map.width;
  const scaled = widths && normalizeWidths([...widths.slice(0, at).map((w) => w * n), 100, ...widths.slice(at).map((w) => w * n)]);
  return { specs, height: map.height, width: map.width + 1, attrs: withWidths(table.attrs, scaled), caret: { row: caretRow, col: at } };
}

/** Grid row `at` goes: a cell spanning it loses it; one starting there and spanning down moves down. Never the last row. */
export function deleteRowAt(table: DocNode, map: TableMap, at: number, caretCol: number): GridEdit | null {
  if (map.height <= 1) return null;
  const specs: CellSpec[] = [];
  for (const c of map.cells) {
    const s = specOf(c);
    if (c.top > at) specs.push({ ...s, top: c.top - 1 });
    else if (c.top + c.rowspan > at) {
      if (c.rowspan > 1) specs.push({ ...s, rowspan: c.rowspan - 1 });
    } else specs.push(s);
  }
  return { specs, height: map.height - 1, width: map.width, attrs: table.attrs, caret: { row: Math.min(at, map.height - 2), col: caretCol } };
}

/** Grid column `at` goes, as deleteRowAt does a row; its width goes to the others. Never the last column. */
export function deleteColumnAt(table: DocNode, map: TableMap, at: number, caretRow: number): GridEdit | null {
  if (map.width <= 1) return null;
  const specs: CellSpec[] = [];
  for (const c of map.cells) {
    const s = specOf(c);
    if (c.left > at) specs.push({ ...s, left: c.left - 1 });
    else if (c.left + c.colspan > at) {
      if (c.colspan > 1) specs.push({ ...s, colspan: c.colspan - 1 });
    } else specs.push(s);
  }
  const widths = columnWidths(table, map.width);
  const rest = widths && normalizeWidths(widths.filter((_, i) => i !== at));
  return { specs, height: map.height, width: map.width - 1, attrs: withWidths(table.attrs, rest), caret: { row: caretRow, col: Math.min(at, map.width - 2) } };
}

/** The CSS grid's columns: the stored widths as shares, else equal ones. */
export function gridTemplate(table: DocNode, map: TableMap = tableMap(table)): string {
  const widths = columnWidths(table, map.width);
  return widths ? widths.map((w) => `minmax(0, ${w}fr)`).join(' ') : `repeat(${Math.max(1, map.width)}, minmax(0, 1fr))`;
}

/** `table` with `widths`, or with none: the columns share equally. */
export function withColumnWidths(table: DocNode, widths: readonly number[] | null): DocNode {
  return createNode('table', withWidths(table.attrs, widths ? normalizeWidths(widths) : undefined), table.content, table.marks);
}
