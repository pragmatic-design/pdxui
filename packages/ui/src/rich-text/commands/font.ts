// ── Font size, family and line height ─────────────────────────────
// Text's size and family are marks, a block's line height an attribute of paragraphs and headings
// (#1863). Each holds a value of its closed list (model/font-format.ts), or nothing.

import type { CommandFn } from '../state/plugin.js';
import type { DocNode } from '../model/types.js';
import { createTransaction, type EditorState } from '../state/state.js';
import { createNode } from '../model/node.js';
import { selFrom, selTo, marksAtSelection } from '../model/selection.js';
import { storedFontFamily, storedFontSize, storedLineHeight, type FontFamily, type FontSize, type LineHeight } from '../model/font-format.js';
import { visit } from './align.js';

/** The value of the mark `type`'s attribute `attr` on the selection: on all of it, else undefined. */
function markValueAt(state: EditorState, type: string, attr: string): unknown {
  const marks = state.storedMarks ?? marksAtSelection(state.doc, state.selection);
  return marks.find((m) => m.type === type)?.attrs[attr];
}

/** The size of the selected text, when all of it has the same one. */
export function fontSizeAt(state: EditorState): FontSize | undefined {
  return storedFontSize(markValueAt(state, 'fontSize', 'size'));
}

/** The family of the selected text, when all of it has the same one. */
export function fontFamilyAt(state: EditorState): FontFamily | undefined {
  return storedFontFamily(markValueAt(state, 'fontFamily', 'family'));
}

/** `attrs` with `lineHeight` set to `value`, or without it for none. */
function withLineHeight(attrs: DocNode['attrs'], value: LineHeight | undefined): DocNode['attrs'] {
  const { lineHeight: _previous, ...rest } = attrs as Record<string, unknown>;
  return value ? { ...rest, lineHeight: value } : rest;
}

/** The line height of the first paragraph or heading the selection touches; undefined for none. */
export function lineHeightAt(state: EditorState): LineHeight | undefined {
  let found: LineHeight | null | undefined;
  visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), (node) => {
    if (found === undefined) found = storedLineHeight(node.attrs.lineHeight) ?? null;
    return node;
  });
  return found ?? undefined;
}

/** Give every paragraph and heading the selection touches `value`, or none. Refused when it touches none. */
export function setLineHeight(value: LineHeight | undefined): CommandFn {
  return (state, dispatch) => {
    let touched = false;
    const content = visit(state.doc.content, 0, selFrom(state.selection), selTo(state.selection), (node) => {
      touched = true;
      return createNode(node.type, withLineHeight(node.attrs, value), node.content, node.marks);
    });
    if (!touched) return false;
    if (dispatch) {
      const tr = createTransaction(state);
      tr.setMeta('replaceDoc', createNode(state.doc.type, state.doc.attrs, content, state.doc.marks));
      dispatch(tr);
    }
    return true;
  };
}
