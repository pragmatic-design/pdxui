// ── Block format ──────────────────────────────────────────────────
// What a paragraph or a heading carries beside its text: its alignment (#1698), its indent (#1855) and
// its line height (#1863). The one place that knows them, so a change of type and a split keep them.

import type { DocNode } from './types.js';
import { storedLineHeight, type LineHeight } from './font-format.js';

/** The deepest indent: past it the text would run out of room on a narrow screen. */
export const INDENT_MAX = 8;

/** A stored indent, 1 to 8, or undefined for none: 0 is the default and is not stored. */
export function storedIndent(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= INDENT_MAX ? value : undefined;
}

/** `attrs` with `indent` set to `value`, or without it for 0. */
export function withIndent(attrs: DocNode['attrs'], value: number): DocNode['attrs'] {
  const { indent: _previous, ...rest } = attrs as Record<string, unknown>;
  const kept = storedIndent(value);
  return kept ? { ...rest, indent: kept } : rest;
}

/**
 * The format a block keeps when it becomes another kind of text block (a heading a paragraph, a
 * paragraph a heading), and that Enter carries to the paragraph after a heading: alignment, indent
 * and line height (#1863), each only when it is set.
 */
export function blockFormat(attrs: DocNode['attrs']): { textAlign?: unknown; indent?: number; lineHeight?: LineHeight } {
  const format: { textAlign?: unknown; indent?: number; lineHeight?: LineHeight } = {};
  if (attrs.textAlign) format.textAlign = attrs.textAlign;
  const indent = storedIndent(attrs.indent);
  if (indent) format.indent = indent;
  const lineHeight = storedLineHeight(attrs.lineHeight);
  if (lineHeight) format.lineHeight = lineHeight;
  return format;
}
